"""Automated Phase 3 tests for LangGraph agent, tools, memory, approvals, and security.

Mocks the LLM cleanly so tests run deterministically offline with zero API cost.
"""

from collections.abc import Generator
from pathlib import Path
from typing import Any

import pytest
from fastapi.testclient import TestClient
from langchain_core.messages import AIMessage
from sqlalchemy import create_engine, event
from sqlalchemy.orm import Session, sessionmaker

from app import models  # noqa: F401
from app.agent.memory_retrieval import retrieve_relevant_memories
from app.agent.safety import agent_rate_limiter
from app.agent.search_provider import UnconfiguredSearchProvider
from app.core.config import get_settings
from app.database.base import Base
from app.database.connection import get_db
from app.main import app
from app.models.memory import Memory
from app.models.task import Task
from app.models.user import User
from app.services.ai_service import run_agent_chat
from app.utils.rate_limit import auth_rate_limiter


class FakeLLM:
    """Deterministic fake chat model returning scripted LangChain AIMessages."""

    def __init__(self, responses: list[Any]) -> None:
        self._responses = list(responses)
        self.invocations: list[list[Any]] = []

    def invoke(self, messages: list[Any]) -> Any:
        self.invocations.append(messages)
        if not self._responses:
            return AIMessage(content="Done.")
        item = self._responses.pop(0)
        if isinstance(item, Exception):
            raise item
        return item


@pytest.fixture()
def db_session_factory(tmp_path: Path):
    auth_rate_limiter.reset()
    agent_rate_limiter.reset()
    db_path = tmp_path / "phase3_test.db"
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


def _register_and_login(
    client: TestClient,
    *,
    username: str = "alice",
    email: str = "alice@example.com",
) -> tuple[dict, dict[str, str]]:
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


def test_agent_endpoints_require_auth(client: TestClient) -> None:
    assert client.post("/api/v1/agent/chat", json={"conversation_id": "x", "message": "hi"}).status_code == 401
    assert client.get("/api/v1/agent/executions").status_code == 401
    assert client.get("/api/v1/agent/approvals").status_code == 401
    assert client.get("/api/v1/agent/agents").status_code == 401


def test_unconfigured_llm_returns_503_not_fake_mock(client: TestClient, monkeypatch) -> None:
    settings = get_settings()
    monkeypatch.setattr(settings, "ai_api_key", "")
    monkeypatch.setattr(settings, "ai_model", "")
    monkeypatch.setattr(settings, "llm_api_key", "")
    monkeypatch.setattr(settings, "llm_model", "")

    _user, headers = _register_and_login(client)
    conv = client.post("/api/v1/conversations", headers=headers, json={"title": "Test"}).json()
    res = client.post(
        "/api/v1/agent/chat",
        headers=headers,
        json={"conversation_id": conv["id"], "message": "Hello AI"},
    )
    assert res.status_code == 503
    assert "AI_API_KEY" in res.json()["detail"]


def test_task_creation_and_update_via_langgraph_tools(
    client: TestClient, db_session_factory
) -> None:
    user_data, headers = _register_and_login(client)
    conv = client.post("/api/v1/conversations", headers=headers, json={"title": "Plan"}).json()

    fake_llm = FakeLLM(
        [
            AIMessage(
                content="",
                tool_calls=[
                    {
                        "id": "call_1",
                        "name": "create_task",
                        "args": {
                            "title": "Learn Docker",
                            "priority": "high",
                            "due_date": "2026-12-28",
                            "tags": ["devops"],
                        },
                    }
                ],
                usage_metadata={"input_tokens": 120, "output_tokens": 35, "total_tokens": 155},
            ),
            AIMessage(
                content="I created a high-priority task 'Learn Docker' due 2026-12-28.",
                usage_metadata={"input_tokens": 180, "output_tokens": 22, "total_tokens": 202},
            ),
        ]
    )

    with db_session_factory() as db:
        user = db.get(User, user_data["id"])
        result = run_agent_chat(
            db,
            user=user,
            conversation_id=conv["id"],
            message_text="Create a task to learn Docker tomorrow",
            agent_id="agent-personal",
            llm_factory=lambda _tools: fake_llm,
        )

    assert result["execution_status"] == "completed"
    assert result["tool_calls"][0]["name"] == "create_task"
    assert result["tool_calls"][0]["status"] == "ok"
    assert result["token_usage"]["total_tokens"] == 357

    # Task actually exists in database via normal REST API
    tasks = client.get("/api/v1/tasks", headers=headers).json()
    assert len(tasks) == 1
    assert tasks[0]["title"] == "Learn Docker"
    task_id = tasks[0]["id"]

    # Complete task through AI tool
    fake_complete = FakeLLM(
        [
            AIMessage(
                content="",
                tool_calls=[
                    {"id": "call_2", "name": "complete_task", "args": {"task_id": task_id}}
                ],
            ),
            AIMessage(content="Marked 'Learn Docker' as completed."),
        ]
    )
    with db_session_factory() as db:
        user = db.get(User, user_data["id"])
        res2 = run_agent_chat(
            db,
            user=user,
            conversation_id=conv["id"],
            message_text="Mark my Docker task complete",
            llm_factory=lambda _tools: fake_complete,
        )
    assert res2["execution_status"] == "completed"
    updated = client.get(f"/api/v1/tasks/{task_id}", headers=headers).json()
    assert updated["status"] == "completed"


def test_human_approval_enforced_for_delete_task(
    client: TestClient, db_session_factory
) -> None:
    user_data, headers = _register_and_login(client)
    conv = client.post("/api/v1/conversations", headers=headers, json={"title": "Cleanup"}).json()
    created_task = client.post(
        "/api/v1/tasks",
        headers=headers,
        json={"title": "Sensitive Task", "priority": "low"},
    ).json()

    # LLM attempts delete_task — backend MUST block execution and create PendingApproval
    fake_llm = FakeLLM(
        [
            AIMessage(
                content="",
                tool_calls=[
                    {
                        "id": "del_1",
                        "name": "delete_task",
                        "args": {"task_id": created_task["id"], "reason": "User asked to remove it."},
                    }
                ],
            ),
            AIMessage(content="Please confirm deletion of 'Sensitive Task' below."),
        ]
    )
    with db_session_factory() as db:
        user = db.get(User, user_data["id"])
        result = run_agent_chat(
            db,
            user=user,
            conversation_id=conv["id"],
            message_text="Delete Sensitive Task",
            llm_factory=lambda _tools: fake_llm,
        )

    assert result["execution_status"] == "awaiting_approval"
    assert len(result["pending_approvals"]) == 1
    approval_id = result["pending_approvals"][0]["approval_id"]

    # Task MUST still exist before approval!
    assert client.get(f"/api/v1/tasks/{created_task['id']}", headers=headers).status_code == 200

    # Approve via server endpoint -> task is NOW deleted
    approve_res = client.post(
        f"/api/v1/agent/approvals/{approval_id}/decision",
        headers=headers,
        json={"decision": "approve"},
    )
    assert approve_res.status_code == 200
    assert approve_res.json()["status"] == "approved"
    assert client.get(f"/api/v1/tasks/{created_task['id']}", headers=headers).status_code == 404


def test_memory_retrieval_and_user_isolation(
    client: TestClient, db_session_factory
) -> None:
    alice, a_headers = _register_and_login(client, username="alice", email="alice@example.com")
    bob, b_headers = _register_and_login(client, username="bob", email="bob@example.com")

    client.post(
        "/api/v1/memories",
        headers=a_headers,
        json={
            "title": "DevOps Interview Goal",
            "content": "Focus on Docker, Kubernetes, and CI/CD pipelines.",
            "category": "Learning Goals",
            "tags": ["devops", "docker"],
        },
    )
    client.post(
        "/api/v1/memories",
        headers=b_headers,
        json={
            "title": "Bob Secret Memory",
            "content": "Private info about Bob's Docker cluster.",
            "category": "Projects",
            "tags": ["docker"],
        },
    )

    with db_session_factory() as db:
        alice_mems = retrieve_relevant_memories(
            db, user_id=alice["id"], query="Help me study Docker for my interview"
        )
        assert len(alice_mems) == 1
        assert alice_mems[0].title == "DevOps Interview Goal"

    # Execution history isolation
    a_conv = client.post("/api/v1/conversations", headers=a_headers, json={"title": "A"}).json()
    with db_session_factory() as db:
        user_a = db.get(User, alice["id"])
        run_agent_chat(
            db,
            user=user_a,
            conversation_id=a_conv["id"],
            message_text="Hello",
            llm_factory=lambda _tools: FakeLLM([AIMessage(content="Hi Alice!")]),
        )

    alice_execs = client.get("/api/v1/agent/executions", headers=a_headers).json()
    bob_execs = client.get("/api/v1/agent/executions", headers=b_headers).json()
    assert len(alice_execs) == 1
    assert bob_execs == []
    assert (
        client.get(f"/api/v1/agent/executions/{alice_execs[0]['id']}", headers=b_headers).status_code
        == 404
    )


def test_loop_prevention_and_invalid_tool_input(
    client: TestClient, db_session_factory
) -> None:
    user_data, headers = _register_and_login(client)
    conv = client.post("/api/v1/conversations", headers=headers, json={"title": "Loop"}).json()

    # Infinite tool call loop MUST terminate cleanly via max_iterations / max_tool_calls guard
    infinite_calls = [
        AIMessage(
            content="",
            tool_calls=[{"id": f"loop_{i}", "name": "get_tasks", "args": {}}],
        )
        for i in range(25)
    ]
    with db_session_factory() as db:
        user = db.get(User, user_data["id"])
        res = run_agent_chat(
            db,
            user=user,
            conversation_id=conv["id"],
            message_text="Loop test",
            llm_factory=lambda _tools: FakeLLM(infinite_calls),
        )
    assert res["execution_status"] == "failed"
    assert "iteration" in res["message"].lower() or "step" in res["message"].lower()

    # Invalid tool args return structured error without crashing graph
    bad_args_llm = FakeLLM(
        [
            AIMessage(
                content="",
                tool_calls=[{"id": "bad_1", "name": "create_task", "args": {"priority": "invalid"}}],
            ),
            AIMessage(content="Could not create task because title was missing and priority was invalid."),
        ]
    )
    with db_session_factory() as db:
        user = db.get(User, user_data["id"])
        bad_res = run_agent_chat(
            db,
            user=user,
            conversation_id=conv["id"],
            message_text="Create bad task",
            llm_factory=lambda _tools: bad_args_llm,
        )
    assert bad_res["tool_calls"][0]["status"] == "error"
    assert bad_res["execution_status"] == "completed"


def test_provider_timeout_handling(client: TestClient, db_session_factory) -> None:
    user_data, headers = _register_and_login(client)
    conv = client.post("/api/v1/conversations", headers=headers, json={"title": "Timeout"}).json()

    with db_session_factory() as db:
        user = db.get(User, user_data["id"])
        with pytest.raises(Exception) as exc_info:
            run_agent_chat(
                db,
                user=user,
                conversation_id=conv["id"],
                message_text="Slow call",
                llm_factory=lambda _tools: FakeLLM([TimeoutError("LLM request timed out")]),
            )
    assert exc_info.value.status_code == 502  # type: ignore[attr-defined]


def test_unconfigured_search_provider_is_honest() -> None:
    provider = UnconfiguredSearchProvider()
    res = provider.search("LangGraph best practices")
    assert res.available is False
    assert res.results == []
    assert "SEARCH_API_KEY" in res.message
