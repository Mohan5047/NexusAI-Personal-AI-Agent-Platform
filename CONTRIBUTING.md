# Contributing to NexusAI

Thank you for contributing to **NexusAI — Personal AI Agent Platform**!

## Repository Layout

- `/` — **Phase 1 Frontend** (React 19, TypeScript, Vite, Tailwind CSS v4)
- `/backend` — **Phase 2 Backend** (FastAPI, SQLAlchemy 2.0, Pydantic v2, pytest)

## Local Development

### Frontend

```bash
npm install
npm run dev
npm run build   # Runs tsc -b && vite build
```

### Backend

```bash
cd backend
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
pytest -v
```

## Contribution Guidelines

1. **Keep contracts aligned:** When changing response fields in `backend/app/schemas.py`, update the matching TypeScript interface in `src/types/index.ts`.
2. **Never commit secrets:** Keep API keys and database credentials out of git and strictly on the backend (`.env` files are gitignored).
3. **Small, focused commits:** Use Conventional Commits (`feat:`, `fix:`, `docs:`, `test:`, `chore:`).
4. **Verify before pushing:**
   - Frontend: `npm run build` passes with zero TypeScript errors.
   - Backend: `pytest -v` passes with all tests green.
