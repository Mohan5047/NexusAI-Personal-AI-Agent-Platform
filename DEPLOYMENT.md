# NexusAI Cloud Deployment Guide (Phase 4)

## Recommended Production Topology

| Layer | Provider | Config File |
| :--- | :--- | :--- |
| **Frontend (React + Vite)** | Vercel | `vercel.json` |
| **Backend (FastAPI)** | Render Web Service (Docker) | `render.yaml`, `backend/Dockerfile` |
| **Background Worker (Celery)** | Render Worker (Docker) | `render.yaml`, `backend/Dockerfile` |
| **Cache / Queue** | Render Redis (or Upstash Redis) | `render.yaml` |
| **Database** | Supabase PostgreSQL (Session pooler) | `backend/alembic/` |

---

## 1. Local Docker Compose Deployment

```powershell
# Ensure backend/.env exists with strong JWT_SECRET_KEY and optional AI_API_KEY
Copy-Item backend\.env.example backend\.env

# Build and start all 5 services (postgres, redis, backend, worker, frontend)
docker compose up --build -d

# Verify health
Invoke-RestMethod http://localhost:8000/health
Invoke-RestMethod http://localhost:8000/api/v1/system/status
```

Frontend: `http://localhost:8080` • API Docs: `http://localhost:8000/docs`

---

## 2. Cloud Deployment Steps

### Database (Supabase PostgreSQL)
1. Create a Supabase project and record the **Session pooler** connection string.
2. Ensure `?sslmode=require` is appended.
3. Run migrations locally or automatically via `backend/Dockerfile` startup command (`alembic upgrade head`).

### Backend, Worker & Redis (Render)
1. Connect this GitHub repository to Render and choose **New → Blueprint** (detects `render.yaml`).
2. Supply required secret environment variables:
   - `DATABASE_URL` (Supabase PostgreSQL URL)
   - `CORS_ORIGINS` (your Vercel URL, e.g. `https://nexusai.vercel.app`)
   - `AI_MODEL` & `AI_API_KEY` (for live LangGraph agents)
   - Optional: `SEARCH_API_KEY`, `SENTRY_DSN`, `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_REDIRECT_URI`
3. Render automatically provisions `nexusai-redis` and generates `JWT_SECRET_KEY`.

### Frontend (Vercel)
1. Import the GitHub repository in Vercel.
2. Vercel auto-detects `vercel.json` (Vite build, SPA rewrites, security headers).
3. Set environment variable:
   - `VITE_API_URL=https://<your-render-api>.onrender.com/api/v1`

### Google Calendar OAuth Setup (Optional)
1. In Google Cloud Console → **APIs & Services → Credentials**, create an OAuth 2.0 Client ID.
2. Enable **Google Calendar API**.
3. Set Authorized Redirect URI to `https://<your-api>/api/v1/integrations/google-calendar/callback`.
4. Add `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, and `GOOGLE_REDIRECT_URI` to `backend/.env` or Render env vars.
5. Never place OAuth client secrets or tokens in frontend code.

---

## 3. CI/CD Pipeline

- **`.github/workflows/ci.yml`** runs on pushes/PRs to `main` & `develop`:
  - Frontend `npm ci` + `npm run build` (TypeScript + Vite)
  - Backend `alembic upgrade head` + `pytest -v` + route check
  - Docker image builds for backend & frontend
- **`.github/workflows/deploy.yml`** triggers deploy hooks only **after** CI succeeds (`workflow_run.conclusion == 'success'`).
  - Configure optional GitHub Secrets: `RENDER_DEPLOY_HOOK_URL`, `RENDER_WORKER_DEPLOY_HOOK_URL`.
