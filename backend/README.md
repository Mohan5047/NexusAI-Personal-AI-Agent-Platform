# NexusAI Backend (Phase 2 — FastAPI, PostgreSQL, Argon2 & JWT)

Production-structured FastAPI backend with SQLAlchemy 2.0, Alembic migrations, **Supabase PostgreSQL** support, **Argon2id** password hashing, **JWT** authentication, rate limiting, and strict per-user data isolation.

---

## Folder Structure

```text
backend/
  alembic/
    versions/0001_initial_phase2_schema.py
    env.py
    script.py.mako
  alembic.ini
  app/
    core/
      config.py              # Environment-based settings (pydantic-settings)
      security.py            # Argon2id hashing & JWT encode/decode
    database/
      base.py                # Declarative Base + UTC helpers
      connection.py          # SQLAlchemy engine & session dependency
    dependencies/
      auth.py                # get_current_user Bearer JWT guard
    models/
      user.py, task.py, conversation.py, message.py, memory.py, activity.py
    schemas/
      auth.py, user.py, task.py, conversation.py, message.py, memory.py, activity.py
    services/
      auth_service.py, task_service.py, conversation_service.py, memory_service.py, activity_service.py
    routers/
      auth.py, users.py, tasks.py, conversations.py, messages.py, memories.py, activities.py, serializers.py
    utils/
      id.py                  # Prefixed unique ID generator
      rate_limit.py          # Sliding-window IP rate limiter for auth endpoints
    main.py                  # FastAPI app, OpenAPI tags, CORS, health checks
  tests/
    test_phase2_api.py       # 9 integration tests including user data isolation
  requirements.txt
  .env.example
```

---

## Supabase PostgreSQL Setup

1. Create a free project at https://supabase.com and set a strong database password.
2. In your project dashboard, click **Connect** (or **Project Settings → Database → Connection string**).
3. Copy the **Session pooler** URI (recommended on Windows/IPv4 networks) and replace `[YOUR-PASSWORD]` with your DB password:
   ```env
   DATABASE_URL=postgresql+psycopg://postgres.<PROJECT_REF>:<PASSWORD>@aws-0-<REGION>.pooler.supabase.com:5432/postgres?sslmode=require
   ```
   *(If you paste `postgresql://...`, `config.py` automatically normalizes it to `postgresql+psycopg://...`.)*

---

## Local Setup (Windows PowerShell)

```powershell
cd backend

# 1. Create and activate virtual environment
python -m venv .venv
.\.venv\Scripts\Activate.ps1

# 2. Install dependencies
pip install -r requirements.txt

# 3. Configure environment variables
Copy-Item .env.example .env
# Generate a strong JWT secret and paste it into backend/.env:
python -c "import secrets; print(secrets.token_urlsafe(48))"
# Set DATABASE_URL to your Supabase PostgreSQL URI (or keep sqlite:///./nexusai.db for offline dev).

# 4. Run Alembic database migrations
alembic upgrade head

# 5. Start FastAPI server
uvicorn app.main:app --reload --port 8000
```

Interactive Swagger docs: `http://localhost:8000/docs`

---

## API Endpoints (`/api/v1`)

| Tag | Method & Path | Auth |
| :--- | :--- | :--- |
| **Health** | `GET /health`, `GET /api/v1/health` | Public |
| **Authentication** | `POST /auth/register`, `POST /auth/login` | Public (rate limited) |
| **Authentication** | `POST /auth/logout`, `GET /auth/me` | Bearer JWT |
| **Users** | `GET /users/me`, `PUT /users/me` | Bearer JWT |
| **Tasks** | `GET /tasks`, `POST /tasks`, `GET /tasks/{id}`, `PUT /tasks/{id}`, `PATCH /tasks/{id}/status`, `DELETE /tasks/{id}` | Bearer JWT |
| **Conversations** | `GET /conversations`, `POST /conversations`, `GET /conversations/{id}`, `PUT /conversations/{id}`, `DELETE /conversations/{id}` | Bearer JWT |
| **Messages** | `GET /conversations/{id}/messages`, `POST /conversations/{id}/messages`, `DELETE /conversations/{id}/messages` | Bearer JWT |
| **Memories** | `GET /memories`, `POST /memories`, `PUT /memories/{id}`, `DELETE /memories/{id}` | Bearer JWT |
| **Activities** | `GET /activities` | Bearer JWT |

---

## Run Tests

```powershell
cd backend
.\.venv\Scripts\python.exe -m pytest -v
```
