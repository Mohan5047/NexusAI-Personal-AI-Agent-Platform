# NexusAI — Personal AI Agent Platform (Phase 1 & Phase 2)

**NexusAI** is a full-stack personal AI agent platform combining a polished React/TypeScript SaaS dashboard (**Phase 1**) with a secure **FastAPI + PostgreSQL (Supabase) + Argon2id + JWT** backend (**Phase 2**).

> **Note:** AI assistant replies and research briefs remain clearly labeled as **simulated/mock** until Phase 3 (live LLM reasoning, streaming, and LangGraph workflows).

---

## Tech Stack

- **Frontend (root `src/`):** React 19, TypeScript 5.7, Vite 6, Tailwind CSS v4, React Router v7, Lucide React, Framer Motion
- **Backend (`backend/`):** Python 3.12+ (tested on 3.14), FastAPI, Uvicorn, SQLAlchemy 2.0, Alembic, Pydantic v2, Argon2id (`argon2-cffi`), JWT (`PyJWT`), `psycopg` v3
- **Database:** Supabase PostgreSQL (with SQLite fallback for quick offline development/testing)

---

## Quick Start (Windows PowerShell)

### 1. Configure Supabase PostgreSQL

1. Create a new project at [supabase.com](https://supabase.com).
2. Click **Connect** → copy the **Session pooler** PostgreSQL URI (recommended for IPv4/Windows).
3. Copy `backend/.env.example` to `backend/.env`, set `DATABASE_URL` to your URI (using `postgresql+psycopg://` and `?sslmode=require`), and generate a strong `JWT_SECRET_KEY`:
   ```powershell
   python -c "import secrets; print(secrets.token_urlsafe(48))"
   ```

### 2. Run the Backend

```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
Copy-Item .env.example .env
# Edit backend/.env with DATABASE_URL and JWT_SECRET_KEY
alembic upgrade head
uvicorn app.main:app --reload --port 8000
```

- Swagger UI: `http://localhost:8000/docs`
- Health check: `http://localhost:8000/api/v1/health`

### 3. Run the Frontend

In a second PowerShell terminal at the repository root:

```powershell
Copy-Item .env.example .env
npm install
npm run dev
```

Open `http://localhost:5173`, click **Create one** to register an account, and sign in.

### 4. Testing

```powershell
# Backend integration tests (9 tests covering auth, JWT, CRUD, and user isolation)
cd backend
.\.venv\Scripts\python.exe -m pytest -v

# Frontend TypeScript check + production build
cd ..
npm run build
```

---

## Key Security Features

- Argon2id password hashing (never stores plaintext passwords)
- Signed JWT access tokens with configurable expiration (`ACCESS_TOKEN_EXPIRE_MINUTES`)
- Strict user data isolation (`user_id` ownership verified on every query/mutation)
- Sliding-window rate limiting on `/api/v1/auth/register` and `/api/v1/auth/login`
- Environment-based secrets and strict CORS allowlist (no DB or JWT secrets in frontend code)
- Debug mode forced off when `ENVIRONMENT=production`

See [`backend/README.md`](backend/README.md) for the complete API endpoint matrix and [`CONTRIBUTING.md`](CONTRIBUTING.md) for contribution guidelines.
