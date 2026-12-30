# NexusAI — Personal AI Agent Platform (Phases 1–4)

**NexusAI** is a full-stack, production-structured personal AI agent platform combining a responsive **React/TypeScript** SaaS dashboard (**Phase 1**), a secure **FastAPI + Supabase PostgreSQL + Argon2id + JWT** backend (**Phase 2**), a **LangGraph + Tool Calling + Human Approval** AI brain (**Phase 3**), and **multi-agent orchestration, SSE streaming, Redis/Celery background jobs, Google Calendar integration scaffolding, Docker, CI/CD, and cloud deployment configs** (**Phase 4**).

---

## Architecture Diagram

```mermaid
flowchart TD
    UI["React + TypeScript (Vite / Vercel)"] -->|"JWT Bearer / REST & SSE"| API["FastAPI API (Render / Docker)"]
    API --> MW["Security Headers, Timing, Rate Limit, Sentry"]
    API --> AUTH["Argon2id + JWT Auth"]
    API --> ORCH["Multi-Agent Orchestrator (5 Specialists)"]
    ORCH --> GRAPH["LangGraph StateGraph Pipeline"]

    GRAPH --> DB[("Supabase PostgreSQL")]
    GRAPH -->|"HIGH risk actions"| APR["PendingApproval Gate (Expiration Enforced)"]
    API --> REDIS[("Redis Broker / Cache")]
    REDIS --> WORKER["Celery Background Worker"]
    WORKER --> DB

    GRAPH -->|"Optional"| SRCH["Web Search (Tavily)"]
    API -->|"OAuth (Least Privilege)"| GCAL["Google Calendar Integration"]
```

---

## Key Features Across All 4 Phases

- **Frontend (React 19 + TypeScript + Tailwind v4):** Dashboard, AI Assistant with live `AgentTimeline` & `ApprovalCard`, Tasks CRUD (grid/table), AI Agents marketplace, Research Workspace, Memory bank, Activity timeline, Settings, Login/Register with protected routes, dark mode, and `React.lazy` route code-splitting.
- **Backend (FastAPI + SQLAlchemy 2.0 + Alembic):** Modular `core/`, `database/`, `dependencies/`, `models/`, `schemas/`, `services/`, `routers/`, `agent/`, `integrations/`, `worker/`, and `utils/`. Migrations `0001` → `0002` → `0003`.
- **Multi-Agent System (5 Specialists):** Personal Assistant, Research Agent, Coding Assistant, Study Planner, and **Productivity Agent**, coordinated by `orchestrator.py` with smart single-agent routing and bounded delegation depth (`AI_MAX_DELEGATION_DEPTH`).
- **Real-Time & Background Execution:** SSE streaming (`POST /api/v1/agent/chat/stream`), execution cancellation (`POST /api/v1/agent/executions/{id}/cancel`), and Redis/Celery persistent background jobs (`/api/v1/jobs`).
- **Security & Observability:** Argon2id hashing, JWT validation, per-user isolation, approval expiration (`410 Gone`), memory expiration filtering, prompt-injection delimiters (`<<<UNTRUSTED_DATA:...>>>`), structured JSON logs, optional Sentry (`SENTRY_DSN`), `X-Response-Time-Ms` + security headers, and `GET /api/v1/system/status`.
- **External Integrations:** Modular catalog (`google_calendar`, `gmail`, `slack`, `github`, `notion`) with Google Calendar OAuth scaffolding (honestly returns `503` when credentials aren't configured).
- **DevOps & Cloud:** Multi-stage `Dockerfile.frontend`, non-root `backend/Dockerfile`, `docker-compose.yml`, GitHub Actions (`ci.yml` & `deploy.yml`), `vercel.json`, and `render.yaml`.

---

## Quick Start (Windows PowerShell)

```powershell
# 1. Backend
cd backend
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
Copy-Item .env.example .env
# Set DATABASE_URL, JWT_SECRET_KEY, and optionally AI_API_KEY + AI_MODEL
alembic upgrade head
uvicorn app.main:app --reload --port 8000

# 2. Frontend (new terminal at repo root)
Copy-Item .env.example .env
npm install
npm run dev
```

For Docker Compose, Vercel, Render, Redis/Celery, and Google Calendar OAuth setup, see **[DEPLOYMENT.md](DEPLOYMENT.md)**.

---

## Testing & Verification

```powershell
# Backend tests (Phase 2 + 3 + 4)
cd backend
.\.venv\Scripts\python.exe -m pytest -v

# Frontend TypeScript check + code-split production build
cd ..
npm run build
```

---

## Honest Limitations & Next Steps

- **Live LLM calls & web search:** Require server-side `AI_API_KEY`/`AI_MODEL` (and optional `SEARCH_API_KEY`) in `backend/.env`. No mocked responses are returned in production when unconfigured (`503`).
- **External OAuth & cloud deployment:** Google Calendar OAuth scaffolding, Docker Compose, GitHub Actions, Vercel, and Render configs are provided ready-to-deploy; live external credentials and cloud accounts must be configured before deploying.
- **pgvector embeddings:** Semantic vector similarity search is optional and not yet enabled in the default SQLite/PostgreSQL migrations; keyword + category + token-budgeted + expiration-filtered retrieval runs out of the box.
- **Multi-worker rate limiting:** Currently in-memory; back with Redis when running multiple API replicas.
