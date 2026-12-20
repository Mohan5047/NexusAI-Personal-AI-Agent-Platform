import type {
  ActivityEvent,
  AgentProfile,
  AppSettings,
  Conversation,
  MemoryItem,
  NexusStateSnapshot,
  ResearchReport,
  Task,
} from '../types';
import { toInputDateOffset } from '../utils/date';

const hoursAgo = (hours: number) =>
  new Date(Date.now() - hours * 60 * 60 * 1000).toISOString();

const daysAgo = (days: number, hourOffset = 0) =>
  new Date(Date.now() - (days * 24 + hourOffset) * 60 * 60 * 1000).toISOString();

export const DEMO_AGENTS: AgentProfile[] = [
  {
    id: 'agent-personal',
    name: 'Personal Assistant',
    slug: 'personal-assistant',
    role: 'Daily Planning & Coordination',
    description:
      'Helps organize your schedule, draft crisp emails, prioritize competing commitments, and turn loose notes into actionable checklists.',
    status: 'ready',
    iconName: 'sparkles',
    capabilities: [
      'Daily agenda planning',
      'Task prioritization',
      'Meeting summary drafts',
      'Email & memo writing',
    ],
    samplePrompts: [
      'Plan my day around two deep-work blocks and a sprint review',
      'Help me prioritize my pending high-impact tasks',
    ],
    isDemo: true,
    accentColor: 'text-indigo-600 dark:text-indigo-400',
    accentBg: 'bg-indigo-50 dark:bg-indigo-500/15',
  },
  {
    id: 'agent-research',
    name: 'Research Agent',
    slug: 'research-agent',
    role: 'Synthesis & Briefings',
    description:
      'Structures deep-dive literature notes, compares frameworks or market approaches, and organizes key findings with source placeholders.',
    status: 'ready',
    iconName: 'search',
    capabilities: [
      'Topic breakdown & briefs',
      'Comparison matrices',
      'Source organization',
      'Executive summaries',
    ],
    samplePrompts: [
      'Compare LangGraph vs CrewAI for multi-step agent orchestration',
      'Outline a research brief on retrieval-augmented generation evaluation',
    ],
    isDemo: true,
    accentColor: 'text-sky-600 dark:text-sky-400',
    accentBg: 'bg-sky-50 dark:bg-sky-500/15',
  },
  {
    id: 'agent-coding',
    name: 'Coding Assistant',
    slug: 'coding-assistant',
    role: 'Architecture & Debugging',
    description:
      'Assists with TypeScript, Python FastAPI patterns, refactoring checklists, code reviews, and API contract design for full-stack work.',
    status: 'ready',
    iconName: 'code',
    capabilities: [
      'API schema design',
      'Refactoring guidance',
      'TypeScript & React tips',
      'Debugging checklists',
    ],
    samplePrompts: [
      'Design a clean FastAPI router layout for NexusAI Phase 2',
      'Break down a PostgreSQL schema for persistent agent memory',
    ],
    isDemo: true,
    accentColor: 'text-emerald-600 dark:text-emerald-400',
    accentBg: 'bg-emerald-50 dark:bg-emerald-500/15',
  },
  {
    id: 'agent-study',
    name: 'Study Planner',
    slug: 'study-planner',
    role: 'Structured Learning Paths',
    description:
      'Builds progressive learning roadmaps, spaced-repetition schedules, concept explanations, and weekly practice milestones.',
    status: 'preview',
    iconName: 'book',
    capabilities: [
      'Weekly study roadmaps',
      'Concept breakdowns',
      'Practice milestone planning',
      'Revision checklists',
    ],
    samplePrompts: [
      'Help me learn LangGraph and tool calling over 4 weeks',
      'Create a focused weekend review plan for system design fundamentals',
    ],
    isDemo: true,
    accentColor: 'text-amber-600 dark:text-amber-400',
    accentBg: 'bg-amber-50 dark:bg-amber-500/15',
  },
  {
    id: 'agent-productivity',
    name: 'Productivity Agent',
    slug: 'productivity-agent',
    role: 'Workflows & Focus Systems',
    description:
      'Turns ambitious multi-week goals into repeatable routines, identifies bottlenecks, and helps maintain sustainable weekly reviews.',
    status: 'preview',
    iconName: 'zap',
    capabilities: [
      'Project decomposition',
      'Weekly review templates',
      'Habit & routine design',
      'Focus block scheduling',
    ],
    samplePrompts: [
      'Break a complex AI SaaS MVP launch into smaller weekly steps',
      'Design a Friday afternoon weekly review workflow',
    ],
    isDemo: true,
    accentColor: 'text-violet-600 dark:text-violet-400',
    accentBg: 'bg-violet-50 dark:bg-violet-500/15',
  },
];

export const INITIAL_TASKS: Task[] = [
  {
    id: 'task-1',
    title: 'Finalize Phase 1 UI design tokens',
    description:
      'Audit spacing, border contrast, and dark mode color variables across dashboard cards, navigation rail, and modals.',
    priority: 'high',
    status: 'completed',
    dueDate: toInputDateOffset(-1),
    createdAt: daysAgo(4),
    updatedAt: hoursAgo(6),
    tags: ['design', 'ui'],
  },
  {
    id: 'task-2',
    title: 'Draft FastAPI backend contract for Phase 2',
    description:
      'Document REST endpoints for tasks, chat conversations, memory embeddings, and research report persistence before backend setup.',
    priority: 'high',
    status: 'in_progress',
    dueDate: toInputDateOffset(1),
    createdAt: daysAgo(3),
    updatedAt: hoursAgo(3),
    tags: ['backend', 'architecture'],
  },
  {
    id: 'task-3',
    title: 'Review LangGraph state persistence patterns',
    description:
      'Read through checkpointer docs and compare PostgreSQL storage vs Redis for multi-step personal agent workflows.',
    priority: 'medium',
    status: 'pending',
    dueDate: toInputDateOffset(2),
    createdAt: daysAgo(2),
    updatedAt: daysAgo(1),
    tags: ['ai', 'research'],
  },
  {
    id: 'task-4',
    title: 'Organize personal reading list into Memory',
    description:
      'Capture top engineering blogs, RAG evaluation articles, and productivity notes as searchable memory records.',
    priority: 'low',
    status: 'pending',
    dueDate: toInputDateOffset(4),
    createdAt: daysAgo(2),
    updatedAt: daysAgo(2),
    tags: ['memory', 'learning'],
  },
  {
    id: 'task-5',
    title: 'Prepare weekly product sprint demo',
    description:
      'Walk through the responsive NexusAI frontend, task CRUD flows, mock AI assistant, and research preview interface.',
    priority: 'high',
    status: 'in_progress',
    dueDate: toInputDateOffset(3),
    createdAt: daysAgo(1),
    updatedAt: hoursAgo(2),
    tags: ['demo', 'product'],
  },
  {
    id: 'task-6',
    title: 'Write unit test checklist for service layer',
    description:
      'Identify mock service interfaces that need contract tests prior to swapping local storage for live FastAPI calls.',
    priority: 'medium',
    status: 'completed',
    dueDate: toInputDateOffset(-2),
    createdAt: daysAgo(5),
    updatedAt: daysAgo(2),
    tags: ['testing', 'frontend'],
  },
  {
    id: 'task-7',
    title: 'Benchmark vector database options',
    description:
      'Compare pgvector against standalone vector stores for a single-user personal knowledge base with ~50k notes.',
    priority: 'medium',
    status: 'pending',
    dueDate: toInputDateOffset(6),
    createdAt: hoursAgo(18),
    updatedAt: hoursAgo(18),
    tags: ['database', 'rag'],
  },
  {
    id: 'task-8',
    title: 'Refactor reusable modal focus trapping',
    description:
      'Verify Escape key dismissal, keyboard tab order, and ARIA labels across task and memory dialogs.',
    priority: 'low',
    status: 'completed',
    dueDate: toInputDateOffset(0),
    createdAt: daysAgo(3),
    updatedAt: hoursAgo(1),
    tags: ['accessibility'],
  },
];

export const INITIAL_CONVERSATIONS: Conversation[] = [
  {
    id: 'conv-1',
    title: 'NexusAI Phase 2 Architecture Roadmap',
    agentId: 'agent-coding',
    createdAt: hoursAgo(20),
    updatedAt: hoursAgo(2),
    messages: [
      {
        id: 'msg-101',
        role: 'user',
        content:
          'Create a practical project roadmap for moving NexusAI from Phase 1 frontend into Phase 2 with FastAPI and PostgreSQL.',
        timestamp: hoursAgo(20),
      },
      {
        id: 'msg-102',
        role: 'assistant',
        agentId: 'agent-coding',
        content: `Here is a phased roadmap you can execute cleanly once Phase 1 is complete (**Simulated Response**):

1. **API Foundation (Week 1)**
   - Initialize FastAPI with Pydantic v2 schemas matching \`src/types/index.ts\`.
   - Add SQLAlchemy + Alembic migrations for \`tasks\`, \`conversations\`, \`memories\`, and \`research_reports\`.
   - Enable CORS for your Vite dev origin and add JWT auth endpoints.

2. **Service Layer Swap (Week 2)**
   - Implement HTTP clients inside \`src/services/\` behind the existing interface contracts.
   - Toggle \`VITE_USE_MOCK_SERVICES=false\` to switch from local storage to live endpoints without changing page components.

3. **LLM & Tool Integration (Week 3)**
   - Add a backend-only model router (never expose API keys in the frontend).
   - Stream responses over Server-Sent Events (SSE) for real-time token display.

4. **LangGraph Orchestration & Memory (Week 4)**
   - Introduce stateful multi-step workflows with pgvector-backed semantic memory retrieval.
   - Add human-in-the-loop confirmation before autonomous task updates.`,
        timestamp: hoursAgo(19.9),
      },
      {
        id: 'msg-103',
        role: 'user',
        content: 'What should I prioritize first for the database schema?',
        timestamp: hoursAgo(2.2),
      },
      {
        id: 'msg-104',
        role: 'assistant',
        agentId: 'agent-coding',
        content: `Start with the four core entities that map directly to your UI screens (**Simulated Response**):

- \`users\` — Profile, timezone, AI preferences, and notification flags.
- \`tasks\` — Title, description, priority enum, status enum, due date, and optional \`owner_id\`.
- \`conversations\` + \`messages\` — Foreign-keyed thread storage with \`agent_slug\` and JSON metadata for future tool calls.
- \`memories\` — Category, content, tags, and an optional \`vector(1536)\` column via \`pgvector\` ready for semantic search.`,
        timestamp: hoursAgo(2.1),
      },
    ],
  },
  {
    id: 'conv-2',
    title: 'Focused Daily Plan',
    agentId: 'agent-personal',
    createdAt: daysAgo(1, 5),
    updatedAt: daysAgo(1, 4),
    messages: [
      {
        id: 'msg-201',
        role: 'user',
        content: 'Plan my day around finishing API documentation and reviewing pull requests.',
        timestamp: daysAgo(1, 5),
      },
      {
        id: 'msg-202',
        role: 'assistant',
        agentId: 'agent-personal',
        content: `Here is a balanced schedule optimized for deep work (**Simulated Response**):

- **09:00 – 09:20** — Morning triage: review high-priority tasks and pick 2 non-negotiable outcomes.
- **09:20 – 11:30** — Deep work block 1: Draft the FastAPI endpoint contracts while energy is highest.
- **11:30 – 12:00** — Batch review PRs and leave concise architectural feedback.
- **13:30 – 15:00** — Deep work block 2: Refine database schema diagrams and edge-case notes.
- **15:30 – 16:00** — Quick sync & update task statuses inside **My Tasks**.
- **16:00 – 16:30** — Capture lessons learned in **Memory** and set tomorrow's top priority.`,
        timestamp: daysAgo(1, 4.9),
      },
    ],
  },
];

export const INITIAL_RESEARCH_REPORTS: ResearchReport[] = [
  {
    id: 'res-1',
    topic: 'Multi-Agent Workflow Orchestration with LangGraph',
    summary:
      'Stateful graph-based orchestration offers stronger predictability, checkpoint recovery, and human-in-the-loop controls than unstructured agent loops. For personal AI platforms, starting with a small set of specialized nodes prevents runaway tool calls and keeps latency transparent.',
    keyFindings: [
      'Typed shared state makes it straightforward to inspect intermediate plans before committing actions.',
      'Persistent checkpointers allow long-running research sessions to resume cleanly after restarts.',
      'Separating planning, tool execution, and synthesis nodes simplifies evaluation and cost tracking.',
      'Explicit confirmation gates build user trust for high-impact operations like sending messages or editing calendars.',
    ],
    recommendations: [
      'Begin Phase 2 with a single supervisor graph routing between Personal Assistant and Research Agent.',
      'Log every node transition to the Activity History table so users can audit agent behavior.',
      'Store final outputs as structured JSON alongside markdown summaries for clean UI rendering.',
    ],
    sources: [
      {
        id: 'src-101',
        title: 'Stateful Multi-Actor Applications with Graph Orchestration (Mock Source)',
        domain: 'docs.example.dev',
        url: 'https://docs.example.dev/agent-graphs',
        snippet:
          'Overview of cyclic graphs, conditional edges, and checkpoint persistence patterns for reliable agent systems.',
        publishedDate: '2026-10-14',
      },
      {
        id: 'src-102',
        title: 'Evaluating Reliability in Personal AI Agents (Mock Source)',
        domain: 'research.example.org',
        url: 'https://research.example.org/agent-reliability',
        snippet:
          'Comparative analysis showing structured task decomposition cuts tool invocation errors by over 30%.',
        publishedDate: '2026-09-28',
      },
      {
        id: 'src-103',
        title: 'Human-in-the-Loop Design Guidelines for Copilots (Mock Source)',
        domain: 'ux.example.io',
        url: 'https://ux.example.io/hitl-patterns',
        snippet:
          'Practical interface patterns for previewing proposed actions, explaining reasoning, and enabling fast rollbacks.',
        publishedDate: '2026-11-02',
      },
    ],
    createdAt: daysAgo(1, 2),
    saved: true,
    isSimulated: true,
  },
  {
    id: 'res-2',
    topic: 'Local-First Vector Search & Personal Memory Systems',
    summary:
      'For single-user or small-team personal knowledge bases under 100k documents, PostgreSQL with pgvector balances operational simplicity with strong filtering capabilities. Hybrid retrieval combining keyword search and dense embeddings consistently outperforms vector-only lookup.',
    keyFindings: [
      'Hybrid BM25 + vector search yields noticeably better recall for exact project names and acronyms.',
      'Metadata filtering by category and recency prevents outdated preferences from leaking into prompts.',
      'Keeping memory records concise and user-editable improves both accuracy and user confidence.',
    ],
    recommendations: [
      'Keep PostgreSQL as the single source of truth instead of introducing an extra vector database too early.',
      'Expose category tags and manual edit/delete controls — matching the NexusAI Memory page design.',
    ],
    sources: [
      {
        id: 'src-201',
        title: 'Hybrid Retrieval Benchmarks for Personal Notes (Mock Source)',
        domain: 'engineering.example.com',
        url: 'https://engineering.example.com/hybrid-search',
        snippet:
          'Benchmarks comparing pure semantic search, full-text search, and reciprocal rank fusion on personal archives.',
        publishedDate: '2026-08-19',
      },
      {
        id: 'src-202',
        title: 'Memory Hygiene in Long-Running Assistants (Mock Source)',
        domain: 'ai-systems.example.net',
        url: 'https://ai-systems.example.net/memory-hygiene',
        snippet:
          'Why explicit user curation, expiration policies, and category scoping outperform unbounded chat logs.',
        publishedDate: '2026-10-05',
      },
    ],
    createdAt: daysAgo(3, 6),
    saved: false,
    isSimulated: true,
  },
];

export const INITIAL_MEMORIES: MemoryItem[] = [
  {
    id: 'mem-1',
    title: 'Concise Technical Summaries',
    content:
      'Prefer bullet-point action items first, followed by brief architecture tradeoffs. Avoid fluff and overly long introductions.',
    category: 'Personal Preferences',
    tags: ['communication', 'style'],
    createdAt: daysAgo(12),
    updatedAt: daysAgo(4),
  },
  {
    id: 'mem-2',
    title: 'Master LangGraph & Tool Calling',
    content:
      'Focus Q1 learning on stateful agent graphs, structured JSON outputs, retry handling, and automated evaluation suites.',
    category: 'Learning Goals',
    tags: ['ai', 'langgraph', 'python'],
    createdAt: daysAgo(9),
    updatedAt: daysAgo(2),
  },
  {
    id: 'mem-3',
    title: 'NexusAI Platform Architecture',
    content:
      'Phase 1 uses React, TypeScript, Vite, Tailwind CSS, and mock services. Phase 2 connects FastAPI, PostgreSQL (pgvector), and server-side LLM orchestration.',
    category: 'Projects',
    tags: ['nexusai', 'roadmap', 'stack'],
    createdAt: daysAgo(7),
    updatedAt: hoursAgo(8),
  },
  {
    id: 'mem-4',
    title: 'Morning Deep Work Blocks',
    content:
      'Protect 9:00 AM to 11:30 AM for coding and system design. Schedule meetings, code reviews, and routine admin after lunch.',
    category: 'Work Habits',
    tags: ['schedule', 'focus'],
    createdAt: daysAgo(15),
    updatedAt: daysAgo(5),
  },
  {
    id: 'mem-5',
    title: 'Clean Minimal UI Preference',
    content:
      'Favor crisp white cards, slate typography, subtle borders, and indigo accents rather than heavy gradients or cluttered dashboards.',
    category: 'Personal Preferences',
    tags: ['design', 'ui'],
    createdAt: daysAgo(6),
    updatedAt: daysAgo(3),
  },
  {
    id: 'mem-6',
    title: 'System Design Fluency',
    content:
      'Review caching strategies, rate limiting, queue workers, and observability patterns through 2 focused sessions every week.',
    category: 'Learning Goals',
    tags: ['architecture', 'backend'],
    createdAt: daysAgo(10),
    updatedAt: daysAgo(6),
  },
];

export const INITIAL_ACTIVITIES: ActivityEvent[] = [
  {
    id: 'act-1',
    type: 'task_completed',
    title: 'Completed accessibility refactor',
    description: 'Finished "Refactor reusable modal focus trapping" ahead of review.',
    timestamp: hoursAgo(1),
    route: '/tasks',
  },
  {
    id: 'act-2',
    type: 'conversation',
    title: 'Continued chat with Coding Assistant',
    description: 'Discussed database schema priorities for NexusAI Phase 2.',
    timestamp: hoursAgo(2.1),
    route: '/assistant',
  },
  {
    id: 'act-3',
    type: 'agent_activity',
    title: 'Explored Research Agent profile',
    description: 'Reviewed demo capabilities and sample prompts for literature briefs.',
    timestamp: hoursAgo(4.5),
    route: '/agents',
  },
  {
    id: 'act-4',
    type: 'task_completed',
    title: 'Finalized Phase 1 UI design tokens',
    description: 'Marked design token audit as completed across light and dark themes.',
    timestamp: hoursAgo(6),
    route: '/tasks',
  },
  {
    id: 'act-5',
    type: 'task_created',
    title: 'Created benchmark task',
    description: 'Added "Benchmark vector database options" with Medium priority.',
    timestamp: hoursAgo(18),
    route: '/tasks',
  },
  {
    id: 'act-6',
    type: 'research_session',
    title: 'Generated simulated research brief',
    description: 'Multi-Agent Workflow Orchestration with LangGraph (saved to library).',
    timestamp: daysAgo(1, 2),
    route: '/research',
  },
  {
    id: 'act-7',
    type: 'conversation',
    title: 'Started daily planning chat',
    description: 'Asked Personal Assistant to structure a focused workday schedule.',
    timestamp: daysAgo(1, 4.9),
    route: '/assistant',
  },
  {
    id: 'act-8',
    type: 'research_session',
    title: 'Explored personal memory architectures',
    description: 'Local-First Vector Search & Personal Memory Systems (simulated report).',
    timestamp: daysAgo(3, 6),
    route: '/research',
  },
];

export const INITIAL_SETTINGS: AppSettings = {
  profile: {
    name: 'Mohan Kumar',
    email: 'mohan@nexusai.demo',
    role: 'Full-Stack Developer',
    initials: 'MK',
    timezone: 'Asia/Kolkata (IST)',
  },
  theme: 'light',
  notifications: {
    taskReminders: true,
    dailyBriefing: true,
    researchComplete: true,
    productUpdates: false,
  },
  aiPreferences: {
    defaultAgentId: 'agent-personal',
    responseStyle: 'balanced',
    includeMemoryContext: true,
    showTimestamps: true,
  },
};

export function createInitialSnapshot(): NexusStateSnapshot {
  return {
    tasks: INITIAL_TASKS,
    conversations: INITIAL_CONVERSATIONS,
    activeConversationId: INITIAL_CONVERSATIONS[0].id,
    researchReports: INITIAL_RESEARCH_REPORTS,
    memories: INITIAL_MEMORIES,
    activities: INITIAL_ACTIVITIES,
    settings: INITIAL_SETTINGS,
  };
}
