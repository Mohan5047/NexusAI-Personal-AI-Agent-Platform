# NexusAI — Personal AI Agent Platform (Phase 1)

**NexusAI** is a modern, responsive SaaS frontend for a personal AI agent platform. Phase 1 focuses on a polished UI/UX, clean TypeScript architecture, realistic mock data, and interactive frontend state ready to connect to a future Python FastAPI + PostgreSQL + LangGraph backend.

> **Important:** Phase 1 runs entirely on local mock data and simulated AI responses (`localStorage`). No live LLM APIs, authentication services, backend servers, or external databases are connected yet.

---

## Features Implemented

- **Persistent App Shell** — Collapsible desktop sidebar, responsive mobile drawer, top header with Demo Mode badge, light/dark theme toggle, and global quick search modal (`Ctrl/Cmd + K`).
- **Dashboard (`/`)** — Time-based greeting, prominent quick AI prompt bar, live statistics cards, quick actions, upcoming tasks with one-click completion, and recent activity feed.
- **AI Assistant (`/assistant`)** — Conversation history panel, new/delete/clear conversation flows, simulated typing indicator, user/AI message differentiation, safe markdown formatting, timestamps, copy response, regenerate response, suggested prompts, auto-resizing input (`Enter` to send, `Shift+Enter` for newline), and agent selector.
- **My Tasks (`/tasks`)** — Full CRUD task manager (create, edit, delete with confirmation dialog, toggle completion), status filter tabs, priority filter, sorting, search, card/table view switcher, and empty states.
- **AI Agents (`/agents`)** — Marketplace grid of 5 specialized demo agents (*Personal Assistant*, *Research Agent*, *Coding Assistant*, *Study Planner*, *Productivity Agent*) clearly labeled as Demo Agents, with a detail modal and prompt launcher.
- **Research Workspace (`/research`)** — Topic input with simulated brief generation, starter topic cards, history list with saved filter, structured executive summary, key findings, recommendations, placeholder sources, and save/delete controls.
- **Memory (`/memory`)** — Full CRUD memory bank categorized into *Personal Preferences*, *Learning Goals*, *Projects*, and *Work Habits*, with category filter pills, tags, and search.
- **Activity History (`/activity`)** — Chronological timeline grouped by date showing conversations, created/completed tasks, agent activity, and research sessions, with date/type filters and search.
- **Settings (`/settings`)** — Profile editor (reflected live across sidebar & dashboard), light/dark theme switcher, notification toggles, AI preferences (default agent, response style, memory context, timestamps), and reset mock data action.

---

## Tech Stack

- **React 19** + **TypeScript 5.7**
- **Vite 6**
- **Tailwind CSS v4**
- **React Router DOM v7**
- **Lucide React** (icons)
- **Framer Motion** (subtle transitions & reduced-motion support)

---

## Folder Structure

```text
src/
  components/
    agents/       # AgentCard, AgentDetailModal
    chat/         # ChatMessageBubble, TypingIndicator
    common/       # Badge, Button, Modal, ConfirmDialog, EmptyState, MockModeBanner, AgentIcon, ToastContainer
    dashboard/    # StatCard
    layout/       # AppLayout, Sidebar, Header, GlobalSearchModal
    memory/       # MemoryFormModal
    research/     # ResearchReportPreview
    tasks/        # TaskCard, TaskFormModal
  context/        # NexusContext (centralized frontend state + localStorage persistence)
  data/           # Realistic Phase 1 mock data
  hooks/          # useNexus hook
  pages/          # Dashboard, Assistant, Tasks, Agents, Research, Memory, Activity, Settings
  services/       # Abstracted service layer (config, storageService, aiService, researchService)
  types/          # Shared TypeScript interfaces matching future backend contracts
  utils/          # Class name, date, and ID helpers
  App.tsx         # Routing & provider setup
  main.tsx        # Entry point with MotionConfig
  index.css       # Tailwind v4 setup and light/dark CSS tokens
```

---

## Getting Started

```bash
# Install dependencies
npm install

# Run local development server
npm run dev

# Build for production (runs TypeScript check + Vite build)
npm run build

# Preview production build
npm run preview
```

Optional environment variables (see `.env.example`):

```env
VITE_API_BASE_URL=http://localhost:8000/api/v1
VITE_USE_MOCK_SERVICES=true
```

> Never store private LLM or database API keys in frontend `.env` files.

---

## Phase 2 Backend (`backend/`)

A modular **Python FastAPI + SQLAlchemy 2.0 + Pydantic v2** backend is now available under [`backend/`](backend/README.md):

- REST endpoints under `/api/v1` mirroring `src/types/index.ts` (tasks, conversations, agents, research, memories, activities, settings, state snapshot, and reset).
- Uses SQLite by default for zero-setup local development and supports PostgreSQL via `DATABASE_URL`.
- Includes simulated server-side AI & research services and an automated `pytest` integration suite (`backend/tests/test_api.py`).

```bash
cd backend
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```

Interactive OpenAPI docs are served at `http://localhost:8000/docs`.

### Connecting Frontend to the Live Backend

1. Start the FastAPI server (`uvicorn app.main:app --reload --port 8000` inside `backend/`).
2. Create a root `.env` file from `.env.example` and set:
   ```env
   VITE_API_BASE_URL=http://localhost:8000/api/v1
   VITE_USE_MOCK_SERVICES=false
   ```
3. Restart `npm run dev`. The header badge switches to **API Live** (or **API Offline** with automatic local fallback if the server is stopped). You can also test/sync the connection anytime under **Settings → Data Source & Backend API**.

See [CONTRIBUTING.md](CONTRIBUTING.md) for contribution guidelines.
