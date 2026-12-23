"""Integration tests for the NexusAI FastAPI backend."""

from collections.abc import Generator
from pathlib import Path

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import Session, sessionmaker

from app.db.seed import seed_database
from app.db.session import Base, get_db
from app.main import app


@pytest.fixture()
def client(tmp_path: Path) -> Generator[TestClient, None, None]:
    db_file = tmp_path / "test_nexusai.db"
    engine = create_engine(
        f"sqlite:///{db_file}",
        connect_args={"check_same_thread": False},
    )
    TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
    Base.metadata.create_all(bind=engine)

    with TestingSessionLocal() as seed_session:
        seed_database(seed_session)

    def override_get_db() -> Generator[Session, None, None]:
        db = TestingSessionLocal()
        try:
            yield db
        finally:
            db.close()

    app.dependency_overrides[get_db] = override_get_db
    with TestClient(app) as test_client:
        yield test_client
    app.dependency_overrides.clear()
    engine.dispose()


def test_health_endpoints(client: TestClient) -> None:
    root = client.get("/health")
    v1 = client.get("/api/v1/health")
    assert root.status_code == 200
    assert v1.status_code == 200
    body = v1.json()
    assert body["status"] == "ok"
    assert body["llmMode"] == "simulated"


def test_agents_list_and_detail(client: TestClient) -> None:
    res = client.get("/api/v1/agents")
    assert res.status_code == 200
    agents = res.json()
    assert len(agents) == 5
    detail = client.get("/api/v1/agents/coding-assistant")
    assert detail.status_code == 200
    assert detail.json()["name"] == "Coding Assistant"
    missing = client.get("/api/v1/agents/does-not-exist")
    assert missing.status_code == 404


def test_tasks_crud_and_toggle(client: TestClient) -> None:
    created = client.post(
        "/api/v1/tasks",
        json={
            "title": "Write backend API tests",
            "description": "Cover tasks, conversations, research, memory, and settings.",
            "priority": "high",
            "status": "pending",
            "dueDate": "2026-12-30",
            "tags": ["backend", "testing"],
        },
    )
    assert created.status_code == 201
    task = created.json()
    task_id = task["id"]
    assert task["title"] == "Write backend API tests"

    listed = client.get("/api/v1/tasks", params={"priority": "high", "search": "backend"})
    assert listed.status_code == 200
    assert any(item["id"] == task_id for item in listed.json())

    updated = client.patch(f"/api/v1/tasks/{task_id}", json={"status": "in_progress"})
    assert updated.status_code == 200
    assert updated.json()["status"] == "in_progress"

    toggled = client.post(f"/api/v1/tasks/{task_id}/toggle")
    assert toggled.status_code == 200
    assert toggled.json()["status"] == "completed"

    deleted = client.delete(f"/api/v1/tasks/{task_id}")
    assert deleted.status_code == 204
    assert client.get(f"/api/v1/tasks/{task_id}").status_code == 404


def test_conversations_message_and_regenerate(client: TestClient) -> None:
    conv_res = client.post(
        "/api/v1/conversations",
        json={"title": "New conversation", "agentId": "agent-personal"},
    )
    assert conv_res.status_code == 201
    conv_id = conv_res.json()["id"]

    msg_res = client.post(
        f"/api/v1/conversations/{conv_id}/messages",
        json={"prompt": "Plan my day around backend engineering"},
    )
    assert msg_res.status_code == 200
    data = msg_res.json()
    assert len(data["conversation"]["messages"]) == 2
    assert "Plan my day" in data["conversation"]["title"]
    assert "Morning Block" in data["assistantMessage"]["content"]

    regen = client.post(f"/api/v1/conversations/{conv_id}/regenerate")
    assert regen.status_code == 200
    assert len(regen.json()["messages"]) == 2

    cleared = client.delete(f"/api/v1/conversations/{conv_id}/messages")
    assert cleared.status_code == 200
    assert cleared.json()["messages"] == []

    deleted = client.delete(f"/api/v1/conversations/{conv_id}")
    assert deleted.status_code == 204


def test_research_generate_save_and_delete(client: TestClient) -> None:
    created = client.post(
        "/api/v1/research",
        json={"topic": "FastAPI Async Streaming Patterns"},
    )
    assert created.status_code == 201
    report = created.json()
    report_id = report["id"]
    assert report["saved"] is False
    assert report["isSimulated"] is True
    assert len(report["sources"]) >= 2

    saved = client.patch(f"/api/v1/research/{report_id}/save")
    assert saved.status_code == 200
    assert saved.json()["saved"] is True

    saved_list = client.get("/api/v1/research", params={"savedOnly": "true"})
    assert saved_list.status_code == 200
    assert any(r["id"] == report_id for r in saved_list.json())

    assert client.delete(f"/api/v1/research/{report_id}").status_code == 204


def test_memory_crud_and_filter(client: TestClient) -> None:
    created = client.post(
        "/api/v1/memories",
        json={
            "title": "Prefer SQLite locally",
            "content": "Use SQLite in local dev and PostgreSQL in production.",
            "category": "Projects",
            "tags": ["database", "dev"],
        },
    )
    assert created.status_code == 201
    mem_id = created.json()["id"]

    filtered = client.get("/api/v1/memories", params={"category": "Projects", "search": "sqlite"})
    assert filtered.status_code == 200
    assert any(m["id"] == mem_id for m in filtered.json())

    updated = client.patch(f"/api/v1/memories/{mem_id}", json={"title": "Database Strategy"})
    assert updated.status_code == 200
    assert updated.json()["title"] == "Database Strategy"

    assert client.delete(f"/api/v1/memories/{mem_id}").status_code == 204


def test_settings_state_and_reset(client: TestClient) -> None:
    current = client.get("/api/v1/settings").json()
    current["theme"] = "dark"
    current["profile"]["name"] = "Mohan V"
    updated = client.put("/api/v1/settings", json=current)
    assert updated.status_code == 200
    assert updated.json()["theme"] == "dark"
    assert updated.json()["profile"]["name"] == "Mohan V"

    snapshot = client.get("/api/v1/state")
    assert snapshot.status_code == 200
    assert snapshot.json()["settings"]["theme"] == "dark"

    reset = client.post("/api/v1/reset")
    assert reset.status_code == 200
    assert reset.json()["settings"]["theme"] == "light"
    assert len(reset.json()["tasks"]) == 5
