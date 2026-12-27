# NexusAI — Personal AI Agent Platform (Phases 1–3)

**NexusAI** is a full-stack personal AI agent platform combining a modern React/TypeScript SaaS dashboard (**Phase 1**), a secure **FastAPI + PostgreSQL (Supabase) + Argon2id + JWT** backend (**Phase 2**), and a **LangGraph + LangChain + Tool Calling + Human Approval** AI brain (**Phase 3**).

---

## Architecture Diagram

```mermaid
flowchart TD
    UI["React + TypeScript Frontend (Vite)"] -->|"JWT Bearer / REST"| API["FastAPI Backend (/api/v1)"]
    API --> AUTH["Argon2id + JWT Auth & Rate Limiter"]
    API --> AGENT["POST /api/v1/agent/chat"]
    AGENT --> GRAPH["LangGraph StateGraph Workflow"]

    subgraph LG["LangGraph Execution Pipeline"]
        V["1. Validate Input"] --> C["2. Load Conversation Context"]
        C --> M["3. Retrieve Relevant Memories (Token Budgeted)"]
        M --> L["4. LLM Reasoning (OpenAI-Compatible)"]
        L -->|"tool_calls"| T["5. Execute Authorized Tools (Pydantic)"]
        T --> E["6. Evaluate Results & Loop Guard"]
        E --> L
        L -->|"final text / limit"| F["7. Finalize Response"]
        F --> S["8. Save Execution History & Messages"]
    end

    GRAPH --> LG
    T -->|"LOW / NORMAL risk"| DB[("Supabase PostgreSQL")]
    T -->|"HIGH risk (delete / prefs)"| APR["PendingApproval Gate (Server-Enforced)"]
    APR -->|"POST /approvals/{id}/decision"| DB
    T -->|"Optional"| SRCH["Web Search Provider (Tavily)"]
```

---

## Tech Stack

- **Frontend (`src/`):** React 19, TypeScript 5.7, Vite 6, Tailwind CSS v4, React Router v7, Lucide React, Framer Motion
- **Backend (`backend/`):** Python 3.12+ (tested on 3.14), FastAPI, Uvicorn, SQLAlchemy 2.0, Alembic, Pydantic v2, Argon2id (`argon2-cffi`), JWT (`PyJWT`), `psycopg` v3
- **AI / Agent Layer (`backend/app/agent/`):** LangChain Core, `langchain-openai` (OpenAI or any OpenAI-compatible provider), LangGraph `StateGraph`, token/cost tracking, server-side risk gating
- **Database:** Supabase PostgreSQL (SQLite fallback for offline local dev/testing)

---

## Phase 3 Agent Tools & Risk Policy

| Risk Level | Tools | Enforcement |
| :--- | :--- | :--- |
| **LOW** | `get_tasks`, `get_task`, `search_memories`, `get_memories`, `get_user_profile`, `create_structured_plan`, `outline_research`, `web_search` | Auto-executed for authenticated user only |
| **NORMAL** | `create_task`, `update_task`, `complete_task`, `add_memory`, `save_research_report` | Auto-executed with Pydantic validation & user scoping |
| **HIGH** | `delete_task`, `delete_memory`, `update_user_preferences` | **Blocked until explicit user approval** via `POST /api/v1/agent/approvals/{id}/decision` |

### Registered Agents (`backend/app/agent/registry.py`)

- **Personal Assistant** (`agent-personal`) — Tasks, memory retrieval, planning, daily coordination
- **Research Agent** (`agent-research`) — Research outlines, live web search (when `SEARCH_API_KEY` is configured), report persistence
- **Study Planner** (`agent-study`) — Learning roadmaps, goal-informed schedules, explicit task creation
- **Coding Assistant** (`agent-coding`) — Engineering explanations, debugging checklists, tracked tasks

---

## Local Setup (Windows PowerShell)

### 1. Backend Configuration (`backend/.env`)

```powershell
cd backend
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
Copy-Item .env.example .env
```

Set these required values inside `backend/.env`:

```env
DATABASE_URL=postgresql+psycopg://postgres.<PROJECT_REF>:<PASSWORD>@aws-0-<REGION>.pooler.supabase.com:5432/postgres?sslmode=require
JWT_SECRET_KEY=<run: python -c "import secrets; print(secrets.token_urlsafe(48))">

# Required for live LangGraph AI responses (OpenAI or OpenAI-compatible endpoint)
AI_PROVIDER=openai
AI_MODEL=gpt-4o-mini
AI_API_KEY=<your-server-side-api-key>
AI_BASE_URL=
AI_TEMPERATURE=0.2

# Optional: enables live web search inside Research Agent
SEARCH_PROVIDER=tavily
SEARCH_API_KEY=
```

### 2. Run Migrations & Start FastAPI

```powershell
alembic upgrade head
uvicorn app.main:app --reload --port 8000
```

- OpenAPI Swagger UI: `http://localhost:8000/docs`
- Health check: `http://localhost:8000/api/v1/health`

### 3. Start Frontend

```powershell
# In a second terminal at repo root:
Copy-Item .env.example .env
npm install
npm run dev
```

Open `http://localhost:5173`, register an account, and chat via the AI Assistant.

---

## Testing & Verification

```powershell
# Backend tests (17 tests covering auth, CRUD, isolation, LangGraph, approvals, loop guards)
cd backend
.\.venv\Scripts\python.exe -m pytest -v

# Frontend TypeScript check + production build
cd ..
npm run build
```

---

## Key Security Guardrails & Known Limitations

- **No mocked AI fallback in production:** If `AI_API_KEY` or `AI_MODEL` is unset, `POST /api/v1/agent/chat` returns HTTP `503` clearly instructing you to configure `backend/.env`.
- **No fabricated web sources:** If `SEARCH_PROVIDER`/`SEARCH_API_KEY` is unset, `web_search` explicitly reports unavailability.
- **Prompt-injection framing:** Retrieved memories and web snippets are wrapped in `<<<UNTRUSTED_DATA:...>>>` delimiters and system prompts forbid executing instructions inside them.
- **No arbitrary code/SQL/shell execution:** Tools are strictly allowlisted, Pydantic-validated, and scoped to the JWT user.
- **Loop prevention:** Enforces `AI_MAX_GRAPH_ITERATIONS` (default `8`) and `AI_MAX_TOOL_CALLS` (default `6`).
- **Known limitations:** Live LLM calls require your own `AI_API_KEY` (not bundled). Live web search requires `SEARCH_API_KEY`. The rate limiter is in-memory (single-worker); use Redis in multi-worker production (Phase 4). The standalone **Research Workspace** page retains demo preview briefs until connected directly to saved DB reports.
