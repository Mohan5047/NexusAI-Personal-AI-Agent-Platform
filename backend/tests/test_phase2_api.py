"""Comprehensive pytest integration tests for NexusAI Phase 2 backend."""

from collections.abc import Generator
from datetime import timedelta
from pathlib import Path

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, event
from sqlalchemy.orm import Session, sessionmaker

from app import models  # noqa: F401
from app.core.security import create_access_token
from app.database.base import Base
from app.database.connection import get_db
from app.main import app
from app.utils.rate_limit import auth_rate_limiter


@pytest.fixture()
def client(tmp_path: Path) -> Generator[TestClient, None, None]:
    auth_rate_limiter.reset()
    db_path = tmp_path / "phase2_test.db"
    engine = create_engine(
        f"sqlite:///{db_path}",
        connect_args={"check_same_thread": False},
    )

    @event.listens_for(engine, "connect")
    def _fk_on(dbapi_conn, _record) -> None:
        cur = dbapi_conn.cursor()
        cur.execute("PRAGMA foreign_keys=ON")
        cur.close()

    TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
    Base.metadata.create_all(bind=engine)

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


def _register(
    client: TestClient,
    *,
    username: str = "alice",
    full_name: str = "Alice Developer",
    email: str = "alice@example.com",
    password: str = "StrongPass!2026",
) -> dict:
    res = client.post(
        "/api/v1/auth/register",
        json={
            "username": username,
            "full_name": full_name,
            "email": email,
            "password": password,
        },
    )
    assert res.status_code == 201, res.text
    return res.json()


def _auth_header(token: str) -> dict[str, str]:
    return {"Authorization": f"Bearer {token}"}


def test_health_endpoint(client: TestClient) -> None:
    res = client.get("/api/v1/health")
    assert res.status_code == 200
    body = res.json()
    assert body["status"] == "ok"
    assert body["database_status"] == "ok"
    assert body["ai_mode"] in {"live", "unconfigured"}


def test_register_duplicate_and_login(client: TestClient) -> None:
    data = _register(client)
    assert data["token_type"] == "bearer"
    assert data["user"]["email"] == "alice@example.com"
    assert "hashed_password" not in data["user"]

    # Duplicate email rejected
    dup_email = client.post(
        "/api/v1/auth/register",
        json={
            "username": "alice2",
            "full_name": "Alice Two",
            "email": "alice@example.com",
            "password": "AnotherPassword123!",
        },
    )
    assert dup_email.status_code == 409

    # Duplicate username rejected
    dup_user = client.post(
        "/api/v1/auth/register",
        json={
            "username": "alice",
            "full_name": "Alice Three",
            "email": "alice3@example.com",
            "password": "AnotherPassword123!",
        },
    )
    assert dup_user.status_code == 409

    # Invalid credentials rejected
    bad_login = client.post(
        "/api/v1/auth/login",
        json={"email": "alice@example.com", "password": "WrongPassword!"},
    )
    assert bad_login.status_code == 401

    # Valid login succeeds
    good_login = client.post(
        "/api/v1/auth/login",
        json={"email": "alice@example.com", "password": "StrongPass!2026"},
    )
    assert good_login.status_code == 200
    token = good_login.json()["access_token"]

    # Logout endpoint acknowledges valid session
    logout_res = client.post("/api/v1/auth/logout", headers=_auth_header(token))
    assert logout_res.status_code == 200


def test_jwt_validation_and_protected_routes(client: TestClient) -> None:
    for path in (
        "/api/v1/auth/me",
        "/api/v1/users/me",
        "/api/v1/tasks",
        "/api/v1/conversations",
        "/api/v1/memories",
        "/api/v1/activities",
    ):
        assert client.get(path).status_code == 401

    # Malformed token rejected
    assert (
        client.get("/api/v1/users/me", headers=_auth_header("not.a.valid.jwt")).status_code == 401
    )

    # Expired token rejected
    user_data = _register(client)
    expired_token, _ = create_access_token(
        subject=user_data["user"]["id"],
        expires_delta=timedelta(seconds=-10),
    )
    assert (
        client.get("/api/v1/users/me", headers=_auth_header(expired_token)).status_code == 401
    )


def test_auth_rate_limiting(client: TestClient) -> None:
    hit_429 = False
    for _ in range(15):
        res = client.post(
            "/api/v1/auth/login",
            json={"email": "nobody@example.com", "password": "bad"},
        )
        if res.status_code == 429:
            hit_429 = True
            break
    assert hit_429 is True


def test_user_profile_read_and_update(client: TestClient) -> None:
    auth = _register(client)
    headers = _auth_header(auth["access_token"])

    me = client.get("/api/v1/users/me", headers=headers)
    assert me.status_code == 200
    assert me.json()["username"] == "alice"

    updated = client.put(
        "/api/v1/users/me",
        headers=headers,
        json={
            "username": "alice_dev",
            "full_name": "Alice Engineer",
            "preferences": {"theme": "dark", "role": "AI Engineer"},
        },
    )
    assert updated.status_code == 200
    body = updated.json()
    assert body["username"] == "alice_dev"
    assert body["full_name"] == "Alice Engineer"
    assert body["preferences"]["theme"] == "dark"


def test_tasks_crud_filters_and_status(client: TestClient) -> None:
    auth = _register(client)
    headers = _auth_header(auth["access_token"])

    t1 = client.post(
        "/api/v1/tasks",
        headers=headers,
        json={
            "title": "Configure Supabase Postgres",
            "description": "Set DATABASE_URL and run Alembic upgrade head.",
            "priority": "high",
            "status": "pending",
            "due_date": "2026-12-30",
            "tags": ["database", "supabase"],
        },
    )
    assert t1.status_code == 201
    task_id = t1.json()["id"]

    # Search & filter
    found = client.get(
        "/api/v1/tasks",
        headers=headers,
        params={"priority": "high", "status": "pending", "search": "supabase"},
    )
    assert found.status_code == 200
    assert len(found.json()) == 1

    # Update task
    edited = client.put(
        f"/api/v1/tasks/{task_id}",
        headers=headers,
        json={"title": "Configure Supabase PostgreSQL", "priority": "medium"},
    )
    assert edited.status_code == 200
    assert edited.json()["title"] == "Configure Supabase PostgreSQL"

    # Patch status -> completed
    completed = client.patch(
        f"/api/v1/tasks/{task_id}/status",
        headers=headers,
        json={"status": "completed"},
    )
    assert completed.status_code == 200
    assert completed.json()["status"] == "completed"

    # Delete task
    assert client.delete(f"/api/v1/tasks/{task_id}", headers=headers).status_code == 204
    assert client.get(f"/api/v1/tasks/{task_id}", headers=headers).status_code == 404


def test_conversations_and_messages_persistence(client: TestClient) -> None:
    auth = _register(client)
    headers = _auth_header(auth["access_token"])

    conv = client.post(
        "/api/v1/conversations",
        headers=headers,
        json={"title": "Initial Thread", "agent_id": "agent-coding"},
    )
    assert conv.status_code == 201
    conv_id = conv.json()["id"]

    renamed = client.put(
        f"/api/v1/conversations/{conv_id}",
        headers=headers,
        json={"title": "Backend Design Notes"},
    )
    assert renamed.status_code == 200
    assert renamed.json()["title"] == "Backend Design Notes"

    sent = client.post(
        f"/api/v1/conversations/{conv_id}/messages",
        headers=headers,
        json={"content": "Create a project roadmap for NexusAI"},
    )
    assert sent.status_code == 201
    body = sent.json()
    assert body["user_message"]["role"] == "user"
    assert body["assistant_message"]["role"] == "assistant"
    assert "Simulated response" in body["assistant_message"]["content"]

    msgs = client.get(f"/api/v1/conversations/{conv_id}/messages", headers=headers)
    assert msgs.status_code == 200
    assert len(msgs.json()) == 2
    assert msgs.json()[0]["role"] == "user"
    assert msgs.json()[1]["role"] == "assistant"

    # Cascade delete conversation
    assert client.delete(f"/api/v1/conversations/{conv_id}", headers=headers).status_code == 204
    assert client.get(f"/api/v1/conversations/{conv_id}", headers=headers).status_code == 404


def test_memory_crud_and_activity_history(client: TestClient) -> None:
    auth = _register(client)
    headers = _auth_header(auth["access_token"])

    mem = client.post(
        "/api/v1/memories",
        headers=headers,
        json={
            "title": "PostgreSQL Preference",
            "content": "Use Supabase PostgreSQL with Alembic migrations.",
            "category": "Projects",
            "tags": ["postgres", "alembic"],
        },
    )
    assert mem.status_code == 201
    mem_id = mem.json()["id"]

    listed = client.get(
        "/api/v1/memories",
        headers=headers,
        params={"category": "Projects", "search": "alembic"},
    )
    assert listed.status_code == 200
    assert len(listed.json()) == 1

    updated = client.put(
        f"/api/v1/memories/{mem_id}",
        headers=headers,
        json={"title": "Supabase Postgres Stack"},
    )
    assert updated.status_code == 200
    assert updated.json()["title"] == "Supabase Postgres Stack"

    # Check activity history records account creation + memory creation
    acts = client.get("/api/v1/activities", headers=headers)
    assert acts.status_code == 200
    types = [a["activity_type"] for a in acts.json()]
    assert "memory_created" in types

    assert client.delete(f"/api/v1/memories/{mem_id}", headers=headers).status_code == 204


def test_user_data_isolation(client: TestClient) -> None:
    alice = _register(
        client,
        username="alice",
        full_name="Alice",
        email="alice@example.com",
    )
    bob = _register(
        client,
        username="bob",
        full_name="Bob",
        email="bob@example.com",
    )
    alice_headers = _auth_header(alice["access_token"])
    bob_headers = _auth_header(bob["access_token"])

    # Alice creates task, conversation, message, and memory
    a_task = client.post(
        "/api/v1/tasks",
        headers=alice_headers,
        json={"title": "Alice private task", "priority": "high"},
    ).json()
    a_conv = client.post(
        "/api/v1/conversations",
        headers=alice_headers,
        json={"title": "Alice private chat"},
    ).json()
    client.post(
        f"/api/v1/conversations/{a_conv['id']}/messages",
        headers=alice_headers,
        json={"content": "Secret note for Alice"},
    )
    a_mem = client.post(
        "/api/v1/memories",
        headers=alice_headers,
        json={"title": "Alice secret", "content": "Confidential", "category": "Projects"},
    ).json()

    # Bob sees empty lists
    assert client.get("/api/v1/tasks", headers=bob_headers).json() == []
    assert client.get("/api/v1/conversations", headers=bob_headers).json() == []
    assert client.get("/api/v1/memories", headers=bob_headers).json() == []

    # Bob cannot access, update, or delete Alice's resources
    assert client.get(f"/api/v1/tasks/{a_task['id']}", headers=bob_headers).status_code == 404
    assert (
        client.put(
            f"/api/v1/tasks/{a_task['id']}", headers=bob_headers, json={"title": "Hacked"}
        ).status_code
        == 404
    )
    assert client.delete(f"/api/v1/tasks/{a_task['id']}", headers=bob_headers).status_code == 404
    assert (
        client.get(f"/api/v1/conversations/{a_conv['id']}", headers=bob_headers).status_code == 404
    )
    assert (
        client.get(
            f"/api/v1/conversations/{a_conv['id']}/messages", headers=bob_headers
        ).status_code
        == 404
    )
    assert client.delete(f"/api/v1/memories/{a_mem['id']}", headers=bob_headers).status_code == 404
