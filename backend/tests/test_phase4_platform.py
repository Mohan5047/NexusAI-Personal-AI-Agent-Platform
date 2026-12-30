"""Phase 4 integration tests: orchestrator, approvals expiration, jobs, system status, integrations."""

from collections.abc import Generator
from datetime import timedelta
from pathlib import Path

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, event
from sqlalchemy.orm import Session, sessionmaker

from app import models  # noqa: F401
from app.agent.memory_retrieval import retrieve_relevant_memories
from app.agent.orchestrator import select_agent_for_request
from app.agent.registry import list_agent_definitions
from app.agent.safety import agent_rate_limiter
from app.database.base import Base, utc_now
from app.database.connection import get_db
from app.main import app
from app.models.agent_execution import AgentExecution
from app.models.approval import PendingApproval
from app.models.memory import Memory
from app.utils.rate_limit import auth_rate_limiter


@pytest.fixture()
def db_session_factory(tmp_path: Path):
    auth_rate_limiter.reset()
    agent_rate_limiter.reset()
    db_path = tmp_path / "phase4_test.db"
    engine = create_engine(
        f"sqlite:///{db_path}",
        connect_args={"check_same_thread": False},
    )

    @event.listens_for(engine, "connect")
    def _fk_on(dbapi_conn, _record) -> None:
        cur = dbapi_conn.cursor()
        cur.execute("PRAGMA foreign_keys=ON")
        cur.close()

    SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
    Base.metadata.create_all(bind=engine)
    yield SessionLocal
    engine.dispose()


@pytest.fixture()
def client(db_session_factory) -> Generator[TestClient, None, None]:
    def override_get_db() -> Generator[Session, None, None]:
        db = db_session_factory()
        try:
            yield db
        finally:
            db.close()

    app.dependency_overrides[get_db] = override_get_db
    with TestClient(app) as test_client:
        yield test_client
    app.dependency_overrides.clear()


def _register(client: TestClient, username: str, email: str) -> tuple[dict, dict[str, str]]:
    res = client.post(
        "/api/v1/auth/register",
        json={
            "username": username,
            "full_name": username.title(),
            "email": email,
            "password": "StrongPassword!2026",
        },
    )
    assert res.status_code == 201, res.text
    data = res.json()
    return data["user"], {"Authorization": f"Bearer {data['access_token']}"}


def test_five_registered_agents_and_orchestrator_routing() -> None:
    agents = list_agent_definitions()
    ids = {a["id"] for a in agents}
    assert {
        "agent-personal",
        "agent-research",
        "agent-coding",
        "agent-study",
        "agent-productivity",
    }.issubset(ids)

    # Simple general prompt -> single Personal Assistant
    general = select_agent_for_request("Remind me what I need to do today")
    assert general.primary_agent.id == "agent-personal"
    assert general.mode == "single"

    # Coding prompt -> Coding Assistant
    coding = select_agent_for_request("Help me debug this FastAPI SQL error trace")
    assert coding.primary_agent.id == "agent-coding"

    # Productivity prompt -> Productivity Agent
    prod = select_agent_for_request("Design my weekly review and focus block routine")
    assert prod.primary_agent.id == "agent-productivity"

    # Cross-domain prompt -> bounded delegation (depth <= 2)
    multi = select_agent_for_request("Research Docker best practices and help me debug my container")
    assert multi.mode == "delegated"
    assert multi.max_depth <= 2


def test_system_status_and_security_headers(client: TestClient) -> None:
    res = client.get("/api/v1/system/status")
    assert res.status_code == 200
    body = res.json()
    assert body["services"]["backend"] == "ok"
    assert body["services"]["database"] == "ok"
    # Ensure no secrets leaked
    raw = str(body).lower()
    assert "secret" not in raw
    assert "api_key" not in raw

    # Security & response-time headers present
    assert "x-response-time-ms" in res.headers
    assert res.headers.get("x-content-type-options") == "nosniff"
    assert res.headers.get("x-frame-options") == "DENY"


def test_background_jobs_lifecycle_and_isolation(client: TestClient) -> None:
    _alice, a_headers = _register(client, "alice", "alice@example.com")
    _bob, b_headers = _register(client, "bob", "bob@example.com")

    created = client.post(
        "/api/v1/jobs/research",
        headers=a_headers,
        json={"topic": "Production FastAPI Observability"},
    )
    assert created.status_code == 202
    job_id = created.json()["id"]
    assert created.json()["status"] in {"pending", "queued"}

    # Bob cannot see or cancel Alice's job
    assert client.get("/api/v1/jobs", headers=b_headers).json() == []
    assert client.get(f"/api/v1/jobs/{job_id}", headers=b_headers).status_code == 404
    assert client.post(f"/api/v1/jobs/{job_id}/cancel", headers=b_headers).status_code == 404

    # Alice cancels her job
    cancelled = client.post(f"/api/v1/jobs/{job_id}/cancel", headers=a_headers)
    assert cancelled.status_code == 200
    assert cancelled.json()["status"] == "cancelled"


def test_expired_approval_returns_410_and_cancellation_works(
    client: TestClient, db_session_factory
) -> None:
    user, headers = _register(client, "alice", "alice@example.com")

    with db_session_factory() as db:
        exec_row = AgentExecution(
            id="exec_exp_1",
            user_id=user["id"],
            agent_type="agent-personal",
            user_request="Delete task",
            status="awaiting_approval",
            started_at=utc_now(),
        )
        expired_apr = PendingApproval(
            id="apr_exp_1",
            execution_id="exec_exp_1",
            user_id=user["id"],
            action_name="delete_task",
            risk_level="high",
            target_resource="Task: Old",
            target_id="task_old",
            details={},
            reason="Expired test",
            status="pending",
            created_at=utc_now() - timedelta(hours=2),
            expires_at=utc_now() - timedelta(minutes=5),
        )
        exec_cancel = AgentExecution(
            id="exec_cancel_1",
            user_id=user["id"],
            agent_type="agent-personal",
            user_request="Long task",
            status="awaiting_approval",
            started_at=utc_now(),
        )
        db.add_all([exec_row, expired_apr, exec_cancel])
        db.commit()

    exp_res = client.post(
        "/api/v1/agent/approvals/apr_exp_1/decision",
        headers=headers,
        json={"decision": "approve"},
    )
    assert exp_res.status_code == 410

    cancel_res = client.post(
        "/api/v1/agent/executions/exec_cancel_1/cancel",
        headers=headers,
    )
    assert cancel_res.status_code == 200
    assert cancel_res.json()["status"] == "cancelled"


def test_expired_memories_excluded_from_retrieval(
    client: TestClient, db_session_factory
) -> None:
    user, _headers = _register(client, "alice", "alice@example.com")

    with db_session_factory() as db:
        db.add_all(
            [
                Memory(
                    id="mem_valid",
                    user_id=user["id"],
                    title="Active Docker Goal",
                    content="Learn Docker multi-stage builds.",
                    category="Learning Goals",
                    tags=["docker"],
                    created_at=utc_now(),
                    updated_at=utc_now(),
                    expires_at=utc_now() + timedelta(days=7),
                ),
                Memory(
                    id="mem_expired",
                    user_id=user["id"],
                    title="Expired Docker Note",
                    content="Outdated Docker note.",
                    category="Learning Goals",
                    tags=["docker"],
                    created_at=utc_now() - timedelta(days=30),
                    updated_at=utc_now() - timedelta(days=30),
                    expires_at=utc_now() - timedelta(days=1),
                ),
            ]
        )
        db.commit()

        results = retrieve_relevant_memories(db, user_id=user["id"], query="Docker builds")
        ids = {m.id for m in results}
        assert "mem_valid" in ids
        assert "mem_expired" not in ids


def test_integrations_catalog_and_google_calendar_honest_503(client: TestClient) -> None:
    _user, headers = _register(client, "alice", "alice@example.com")

    catalog = client.get("/api/v1/integrations", headers=headers)
    assert catalog.status_code == 200
    provider_ids = {item["id"] for item in catalog.json()}
    assert {"google_calendar", "gmail", "slack", "github", "notion"} == provider_ids

    # Honest 503 when OAuth creds are unset
    auth_url = client.get("/api/v1/integrations/google-calendar/auth-url", headers=headers)
    assert auth_url.status_code == 503
    events = client.get("/api/v1/integrations/google-calendar/events", headers=headers)
    assert events.status_code == 503
