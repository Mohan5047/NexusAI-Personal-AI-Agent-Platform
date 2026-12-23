# NexusAI Backend (Phase 2 — FastAPI)

FastAPI + SQLAlchemy 2.0 + Pydantic v2 backend matching the NexusAI Phase 1 frontend TypeScript contracts (`src/types/index.ts`).

- **Default local DB:** SQLite (`./nexusai.db`) — zero setup required
- **Production DB ready:** PostgreSQL via `DATABASE_URL`
- **API docs:** Interactive Swagger UI at `http://localhost:8000/docs`
- **LLM mode:** Runs in simulated mode by default (no API keys required or exposed to frontend)

---

## Setup & Run

```bash
cd backend

# Optional: create and activate a virtual environment
python -m venv .venv
# Windows PowerShell:
.venv\Scripts\Activate.ps1
# macOS / Linux:
source .venv/bin/activate

# Install dependencies
pip install -r requirements.txt

# Copy environment template
cp .env.example .env

# Run the API server
uvicorn app.main:app --reload --port 8000
```

## Run Automated Tests

```bash
cd backend
pytest -v
```

---

## API Overview (`/api/v1`)

| Resource | Endpoints |
| :--- | :--- |
| **Health** | `GET /health`, `GET /api/v1/health` |
| **Agents** | `GET /agents`, `GET /agents/{agent_id}` |
| **Tasks** | `GET /tasks`, `POST /tasks`, `GET /tasks/{id}`, `PATCH /tasks/{id}`, `POST /tasks/{id}/toggle`, `DELETE /tasks/{id}` |
| **Conversations** | `GET /conversations`, `POST /conversations`, `GET /conversations/{id}`, `POST /conversations/{id}/messages`, `POST /conversations/{id}/regenerate`, `DELETE /conversations/{id}/messages`, `DELETE /conversations/{id}` |
| **Research** | `GET /research`, `POST /research`, `GET /research/{id}`, `PATCH /research/{id}/save`, `DELETE /research/{id}` |
| **Memories** | `GET /memories`, `POST /memories`, `GET /memories/{id}`, `PATCH /memories/{id}`, `DELETE /memories/{id}` |
| **Activities** | `GET /activities`, `POST /activities` |
| **Settings & State** | `GET /settings`, `PUT /settings`, `GET /state`, `POST /reset` |

---

## Project Structure

```text
backend/
  app/
    core/config.py           # Environment configuration (pydantic-settings)
    db/session.py            # SQLAlchemy engine, session dependency, init_db
    db/seed.py               # Initial demo seed dataset
    models.py                # SQLAlchemy ORM models
    schemas.py               # Pydantic v2 request/response contracts (camelCase)
    routers/                 # Modular REST routers + serializers
    services/                # Activity helper, AI assistant & research services
    main.py                  # FastAPI app, CORS, lifespan seeding
  tests/
    test_api.py              # Integration tests with isolated SQLite DB
  requirements.txt
  .env.example
```
