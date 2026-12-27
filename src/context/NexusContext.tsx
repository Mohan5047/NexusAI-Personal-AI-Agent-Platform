import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { DEMO_AGENTS, INITIAL_RESEARCH_REPORTS, INITIAL_SETTINGS } from '../data/mockData';
import {
  activityService,
  agentService,
  ApiError,
  checkApiHealth,
  conversationService,
  memoryService,
  researchService,
  taskService,
  type ApiHealthResponse,
  type PendingApprovalItem,
  type TimelineStep,
  type TokenUsageInfo,
  type ToolCallLog,
} from '../services';
import type {
  ActivityEvent,
  ActivityType,
  AgentProfile,
  AppSettings,
  ChatMessage,
  Conversation,
  MemoryItem,
  NexusStateSnapshot,
  ResearchReport,
  Task,
  TaskStatus,
  ThemeMode,
} from '../types';
import { generateId } from '../utils/id';
import { useAuth } from './AuthContext';

export type BackendStatus = 'mock' | 'connecting' | 'connected' | 'offline';

export interface ToastItem {
  id: string;
  title: string;
  description?: string;
  variant?: 'default' | 'success' | 'warning' | 'danger';
}

export interface NexusContextValue {
  state: NexusStateSnapshot;
  agents: AgentProfile[];
  backendStatus: BackendStatus;
  backendInfo: ApiHealthResponse | null;
  retryBackendConnection: () => Promise<void>;
  isGeneratingReply: boolean;
  isGeneratingResearch: boolean;
  isLoadingData: boolean;
  lastTimeline: TimelineStep[];
  lastToolCalls: ToolCallLog[];
  lastExecutionStatus: string | null;
  lastTokenUsage: TokenUsageInfo | null;
  lastAgentError: string | null;
  pendingApprovals: PendingApprovalItem[];
  decideApproval: (approvalId: string, decision: 'approve' | 'reject') => Promise<void>;
  clearAgentError: () => void;
  toasts: ToastItem[];
  commandSearchOpen: boolean;
  setCommandSearchOpen: (open: boolean) => void;
  pushToast: (toast: Omit<ToastItem, 'id'>) => void;
  dismissToast: (id: string) => void;

  // Theme & Settings
  toggleTheme: () => void;
  setTheme: (theme: ThemeMode) => void;
  updateSettings: (updater: (prev: AppSettings) => AppSettings) => void;
  resetAllMockData: () => void;

  // Tasks CRUD
  createTask: (input: Omit<Task, 'id' | 'createdAt' | 'updatedAt'>) => Task;
  updateTask: (id: string, updates: Partial<Omit<Task, 'id' | 'createdAt'>>) => void;
  deleteTask: (id: string) => void;
  toggleTaskComplete: (id: string) => void;

  // Conversations & AI Chat
  createConversation: (agentId?: string, title?: string) => Conversation;
  selectConversation: (id: string) => void;
  renameConversation: (id: string, title: string) => Promise<void>;
  deleteConversation: (id: string) => void;
  clearConversationMessages: (id: string) => void;
  sendMessage: (
    prompt: string,
    options?: { agentId?: string; conversationId?: string }
  ) => Promise<void>;
  regenerateLastReply: (conversationId: string) => Promise<void>;

  // Research (Phase 3 will connect live web retrieval)
  runResearchTopic: (topic: string) => Promise<ResearchReport>;
  toggleSaveReport: (id: string) => void;
  deleteReport: (id: string) => void;

  // Memory CRUD
  createMemory: (input: Omit<MemoryItem, 'id' | 'createdAt' | 'updatedAt'>) => MemoryItem;
  updateMemory: (id: string, updates: Partial<Omit<MemoryItem, 'id' | 'createdAt'>>) => void;
  deleteMemory: (id: string) => void;

  // Activity logging
  logActivity: (
    type: ActivityType,
    title: string,
    description: string,
    route?: string
  ) => void;
}

const NexusContext = createContext<NexusContextValue | null>(null);

function makeEmptySnapshot(): NexusStateSnapshot {
  return {
    tasks: [],
    conversations: [],
    activeConversationId: null,
    researchReports: INITIAL_RESEARCH_REPORTS,
    memories: [],
    activities: [],
    settings: INITIAL_SETTINGS,
  };
}

function makeInitials(fullName: string): string {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'NU';
  return parts
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? '')
    .join('');
}

function makeActivity(
  type: ActivityType,
  title: string,
  description: string,
  route?: string
): ActivityEvent {
  return {
    id: generateId('act'),
    type,
    title,
    description,
    timestamp: new Date().toISOString(),
    route,
  };
}

export function NexusProvider({ children }: { children: React.ReactNode }) {
  const { user, isAuthenticated, updateProfile } = useAuth();

  const [state, setState] = useState<NexusStateSnapshot>(() => makeEmptySnapshot());
  const [backendStatus, setBackendStatus] = useState<BackendStatus>('connecting');
  const [backendInfo, setBackendInfo] = useState<ApiHealthResponse | null>(null);
  const [isLoadingData, setIsLoadingData] = useState(false);
  const [isGeneratingReply, setIsGeneratingReply] = useState(false);
  const [isGeneratingResearch, setIsGeneratingResearch] = useState(false);
  const [lastTimeline, setLastTimeline] = useState<TimelineStep[]>([]);
  const [lastToolCalls, setLastToolCalls] = useState<ToolCallLog[]>([]);
  const [lastExecutionStatus, setLastExecutionStatus] = useState<string | null>(null);
  const [lastTokenUsage, setLastTokenUsage] = useState<TokenUsageInfo | null>(null);
  const [lastAgentError, setLastAgentError] = useState<string | null>(null);
  const [pendingApprovals, setPendingApprovals] = useState<PendingApprovalItem[]>([]);
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [commandSearchOpen, setCommandSearchOpen] = useState(false);

  const stateRef = useRef(state);
  useEffect(() => {
    stateRef.current = state;
  }, [state]);

  // Sync light/dark theme class on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (state.settings.theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [state.settings.theme]);

  // Global keyboard shortcut Cmd/Ctrl + K for quick search
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        setCommandSearchOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const pushToast = useCallback((toast: Omit<ToastItem, 'id'>) => {
    const id = generateId('toast');
    setToasts((prev) => [...prev.slice(-3), { ...toast, id }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((item) => item.id !== id));
    }, 3400);
  }, []);

  const refreshActivities = useCallback(async () => {
    try {
      const activities = await activityService.list({ limit: 100 });
      setState((prev) => ({ ...prev, activities }));
    } catch {
      // Keep current list on transient error
    }
  }, []);

  const hydrateAuthenticatedData = useCallback(async () => {
    if (!isAuthenticated || !user) return;
    setBackendStatus('connecting');
    setIsLoadingData(true);
    try {
      const [health, tasks, conversations, memories, activities, approvals] = await Promise.all([
        checkApiHealth(),
        taskService.list(),
        conversationService.list(),
        memoryService.list(),
        activityService.list({ limit: 100 }),
        agentService.listApprovals('pending').catch(() => []),
      ]);
      const prefs = user.preferences ?? {};
      const nextSettings: AppSettings = {
        profile: {
          name: user.full_name,
          email: user.email,
          role: prefs.role || user.username,
          initials: makeInitials(user.full_name),
          timezone: prefs.timezone || INITIAL_SETTINGS.profile.timezone,
        },
        theme: prefs.theme === 'dark' ? 'dark' : 'light',
        notifications: prefs.notifications ?? INITIAL_SETTINGS.notifications,
        aiPreferences: prefs.aiPreferences ?? INITIAL_SETTINGS.aiPreferences,
      };
      setBackendInfo(health);
      setBackendStatus('connected');
      setPendingApprovals(approvals);
      setState((prev) => ({
        ...prev,
        tasks,
        conversations,
        activeConversationId:
          prev.activeConversationId &&
          conversations.some((c) => c.id === prev.activeConversationId)
            ? prev.activeConversationId
            : (conversations[0]?.id ?? null),
        memories,
        activities,
        settings: nextSettings,
      }));
    } catch {
      setBackendStatus('offline');
      pushToast({
        title: 'Failed to sync workspace',
        description: 'Could not reach the FastAPI backend.',
        variant: 'warning',
      });
    } finally {
      setIsLoadingData(false);
    }
  }, [isAuthenticated, user, pushToast]);

  // Hydrate real database records whenever user signs in; clear on logout
  useEffect(() => {
    if (!isAuthenticated || !user) {
      setState(makeEmptySnapshot());
      setBackendInfo(null);
      setBackendStatus('connecting');
      return;
    }
    void hydrateAuthenticatedData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isAuthenticated, user?.id]);

  const retryBackendConnection = useCallback(async () => {
    await hydrateAuthenticatedData();
  }, [hydrateAuthenticatedData]);

  const logActivity = useCallback(
    (type: ActivityType, title: string, description: string, route?: string) => {
      const event = makeActivity(type, title, description, route);
      setState((prev) => ({
        ...prev,
        activities: [event, ...prev.activities].slice(0, 100),
      }));
    },
    []
  );

  const persistPreferences = useCallback(
    (nextSettings: AppSettings) => {
      if (!isAuthenticated) return;
      void updateProfile({
        full_name: nextSettings.profile.name,
        preferences: {
          theme: nextSettings.theme,
          role: nextSettings.profile.role,
          timezone: nextSettings.profile.timezone,
          notifications: nextSettings.notifications,
          aiPreferences: nextSettings.aiPreferences,
        },
      }).catch((err) => {
        pushToast({
          title: 'Settings sync failed',
          description: err instanceof ApiError ? err.detail : 'Please try again.',
          variant: 'warning',
        });
      });
    },
    [isAuthenticated, updateProfile, pushToast]
  );

  const setTheme = useCallback(
    (theme: ThemeMode) => {
      const nextSettings: AppSettings = { ...stateRef.current.settings, theme };
      setState((prev) => ({ ...prev, settings: nextSettings }));
      persistPreferences(nextSettings);
    },
    [persistPreferences]
  );

  const toggleTheme = useCallback(() => {
    const nextTheme: ThemeMode = stateRef.current.settings.theme === 'light' ? 'dark' : 'light';
    setTheme(nextTheme);
  }, [setTheme]);

  const updateSettings = useCallback(
    (updater: (prev: AppSettings) => AppSettings) => {
      const nextSettings = updater(stateRef.current.settings);
      setState((prev) => ({ ...prev, settings: nextSettings }));
      persistPreferences(nextSettings);
    },
    [persistPreferences]
  );

  const resetAllMockData = useCallback(() => {
    setState((prev) => ({
      ...prev,
      researchReports: INITIAL_RESEARCH_REPORTS,
    }));
    pushToast({
      title: 'Demo research reset',
      description: 'Simulated research briefs were restored. Database records remain intact.',
      variant: 'default',
    });
  }, [pushToast]);

  // Tasks CRUD (PostgreSQL-backed via taskService)
  const createTask = useCallback(
    (input: Omit<Task, 'id' | 'createdAt' | 'updatedAt'>): Task => {
      const now = new Date().toISOString();
      const tempTask: Task = {
        ...input,
        id: generateId('task'),
        createdAt: now,
        updatedAt: now,
      };
      setState((prev) => ({ ...prev, tasks: [tempTask, ...prev.tasks] }));

      void taskService
        .create(input)
        .then((saved) => {
          setState((prev) => ({
            ...prev,
            tasks: prev.tasks.map((t) => (t.id === tempTask.id ? saved : t)),
          }));
          void refreshActivities();
          pushToast({ title: 'Task saved', description: saved.title, variant: 'success' });
        })
        .catch((err) => {
          setState((prev) => ({
            ...prev,
            tasks: prev.tasks.filter((t) => t.id !== tempTask.id),
          }));
          pushToast({
            title: 'Could not create task',
            description: err instanceof ApiError ? err.detail : 'Backend error.',
            variant: 'danger',
          });
        });

      return tempTask;
    },
    [pushToast, refreshActivities]
  );

  const updateTask = useCallback(
    (id: string, updates: Partial<Omit<Task, 'id' | 'createdAt'>>) => {
      const previous = stateRef.current.tasks;
      setState((prev) => ({
        ...prev,
        tasks: prev.tasks.map((t) =>
          t.id === id ? { ...t, ...updates, updatedAt: new Date().toISOString() } : t
        ),
      }));

      void taskService
        .update(id, updates)
        .then((saved) => {
          setState((prev) => ({
            ...prev,
            tasks: prev.tasks.map((t) => (t.id === id ? saved : t)),
          }));
          void refreshActivities();
          pushToast({ title: 'Task updated', variant: 'success' });
        })
        .catch((err) => {
          setState((prev) => ({ ...prev, tasks: previous }));
          pushToast({
            title: 'Task update failed',
            description: err instanceof ApiError ? err.detail : 'Backend error.',
            variant: 'danger',
          });
        });
    },
    [pushToast, refreshActivities]
  );

  const deleteTask = useCallback(
    (id: string) => {
      const previous = stateRef.current.tasks;
      setState((prev) => ({ ...prev, tasks: prev.tasks.filter((t) => t.id !== id) }));

      void taskService
        .remove(id)
        .then(() => {
          pushToast({ title: 'Task deleted', variant: 'default' });
        })
        .catch((err) => {
          setState((prev) => ({ ...prev, tasks: previous }));
          pushToast({
            title: 'Task delete failed',
            description: err instanceof ApiError ? err.detail : 'Backend error.',
            variant: 'danger',
          });
        });
    },
    [pushToast]
  );

  const toggleTaskComplete = useCallback(
    (id: string) => {
      const target = stateRef.current.tasks.find((t) => t.id === id);
      if (!target) return;
      const nextStatus: TaskStatus = target.status === 'completed' ? 'pending' : 'completed';
      const completedNow = nextStatus === 'completed';

      setState((prev) => ({
        ...prev,
        tasks: prev.tasks.map((t) =>
          t.id === id ? { ...t, status: nextStatus, updatedAt: new Date().toISOString() } : t
        ),
      }));

      void taskService
        .updateStatus(id, nextStatus)
        .then((saved) => {
          setState((prev) => ({
            ...prev,
            tasks: prev.tasks.map((t) => (t.id === id ? saved : t)),
          }));
          void refreshActivities();
          pushToast({
            title: completedNow ? 'Task completed' : 'Task reopened',
            description: saved.title,
            variant: completedNow ? 'success' : 'default',
          });
        })
        .catch((err) => {
          setState((prev) => ({
            ...prev,
            tasks: prev.tasks.map((t) => (t.id === id ? target : t)),
          }));
          pushToast({
            title: 'Status update failed',
            description: err instanceof ApiError ? err.detail : 'Backend error.',
            variant: 'danger',
          });
        });
    },
    [pushToast, refreshActivities]
  );

  // Conversations & Messages (PostgreSQL-backed via conversationService)
  const createConversation = useCallback(
    (agentId?: string, title = 'New conversation'): Conversation => {
      const resolvedAgentId = agentId ?? stateRef.current.settings.aiPreferences.defaultAgentId;
      const now = new Date().toISOString();
      const tempConv: Conversation = {
        id: generateId('conv'),
        title,
        agentId: resolvedAgentId,
        messages: [],
        createdAt: now,
        updatedAt: now,
      };
      setState((prev) => ({
        ...prev,
        conversations: [tempConv, ...prev.conversations],
        activeConversationId: tempConv.id,
      }));

      void conversationService
        .create(resolvedAgentId, title)
        .then((saved) => {
          setState((prev) => ({
            ...prev,
            conversations: prev.conversations.map((c) => (c.id === tempConv.id ? saved : c)),
            activeConversationId:
              prev.activeConversationId === tempConv.id ? saved.id : prev.activeConversationId,
          }));
          void refreshActivities();
        })
        .catch(() => {
          setState((prev) => ({
            ...prev,
            conversations: prev.conversations.filter((c) => c.id !== tempConv.id),
          }));
          pushToast({
            title: 'Could not start conversation',
            description: 'Please verify your backend connection.',
            variant: 'danger',
          });
        });

      return tempConv;
    },
    [pushToast, refreshActivities]
  );

  const selectConversation = useCallback((id: string) => {
    setState((prev) => ({ ...prev, activeConversationId: id }));
  }, []);

  const renameConversation = useCallback(
    async (id: string, title: string) => {
      const updated = await conversationService.rename(id, title);
      setState((prev) => ({
        ...prev,
        conversations: prev.conversations.map((c) => (c.id === id ? updated : c)),
      }));
      pushToast({ title: 'Conversation renamed', variant: 'success' });
    },
    [pushToast]
  );

  const deleteConversation = useCallback(
    (id: string) => {
      const previous = stateRef.current.conversations;
      setState((prev) => {
        const remaining = prev.conversations.filter((c) => c.id !== id);
        return {
          ...prev,
          conversations: remaining,
          activeConversationId:
            prev.activeConversationId === id ? (remaining[0]?.id ?? null) : prev.activeConversationId,
        };
      });
      void conversationService.remove(id).catch(() => {
        setState((prev) => ({ ...prev, conversations: previous }));
        pushToast({
          title: 'Failed to delete conversation',
          variant: 'danger',
        });
      });
    },
    [pushToast]
  );

  const clearConversationMessages = useCallback(
    (id: string) => {
      void conversationService
        .clearMessages(id)
        .then((updated) => {
          setState((prev) => ({
            ...prev,
            conversations: prev.conversations.map((c) => (c.id === id ? updated : c)),
          }));
          pushToast({
            title: 'Conversation cleared',
            description: 'All messages removed from PostgreSQL.',
          });
        })
        .catch(() => {
          pushToast({
            title: 'Failed to clear conversation',
            variant: 'danger',
          });
        });
    },
    [pushToast]
  );

  const sendMessage = useCallback(
    async (
      prompt: string,
      options?: { agentId?: string; conversationId?: string }
    ): Promise<void> => {
      const trimmed = prompt.trim();
      if (!trimmed || isGeneratingReply) return;

      const resolvedAgentId =
        options?.agentId ?? stateRef.current.settings.aiPreferences.defaultAgentId;
      let targetConvId = options?.conversationId ?? stateRef.current.activeConversationId;
      const existing = stateRef.current.conversations.find((c) => c.id === targetConvId);

      setIsGeneratingReply(true);
      setLastAgentError(null);
      try {
        // Ensure a real persisted conversation exists in the database first
        if (!targetConvId || !existing) {
          const created = await conversationService.create(
            resolvedAgentId,
            trimmed.length > 44 ? `${trimmed.slice(0, 44).trim()}…` : trimmed
          );
          targetConvId = created.id;
          setState((prev) => ({
            ...prev,
            conversations: [created, ...prev.conversations],
            activeConversationId: created.id,
          }));
        }

        // Real LangGraph AI agent execution endpoint
        const res = await agentService.chat(targetConvId, trimmed, resolvedAgentId);

        setLastTimeline(res.timeline);
        setLastToolCalls(res.toolCalls);
        setLastExecutionStatus(res.executionStatus);
        setLastTokenUsage(res.tokenUsage);
        if (res.pendingApprovals.length > 0) {
          setPendingApprovals((prev) => [...res.pendingApprovals, ...prev]);
        }

        setState((prev) => {
          const target = prev.conversations.find((c) => c.id === res.conversationId);
          const updatedConv: Conversation = target
            ? {
                ...target,
                title: res.conversationTitle,
                agentId: res.agentId,
                messages: [...target.messages, res.userMessage, res.assistantMessage],
                updatedAt: res.assistantMessage.timestamp,
              }
            : {
                id: res.conversationId,
                title: res.conversationTitle,
                agentId: res.agentId,
                messages: [res.userMessage, res.assistantMessage],
                createdAt: res.userMessage.timestamp,
                updatedAt: res.assistantMessage.timestamp,
              };
          return {
            ...prev,
            conversations: [
              updatedConv,
              ...prev.conversations.filter((c) => c.id !== updatedConv.id),
            ],
            activeConversationId: updatedConv.id,
          };
        });

        // Refresh database-backed state if agent tools mutated tasks/memories
        const mutatedTasks = res.actions.some((a) => a.type.startsWith('task_'));
        const mutatedMemories = res.actions.some((a) => a.type.startsWith('memory_'));
        if (mutatedTasks || mutatedMemories) {
          const [freshTasks, freshMemories] = await Promise.all([
            mutatedTasks ? taskService.list() : Promise.resolve(null),
            mutatedMemories ? memoryService.list() : Promise.resolve(null),
          ]);
          setState((prev) => ({
            ...prev,
            ...(freshTasks ? { tasks: freshTasks } : {}),
            ...(freshMemories ? { memories: freshMemories } : {}),
          }));
        }
        void refreshActivities();
      } catch (err) {
        const message =
          err instanceof ApiError ? err.detail : 'Could not complete AI agent request.';
        setLastAgentError(message);
        setLastExecutionStatus('failed');
        pushToast({
          title: 'AI Agent Error',
          description: message,
          variant: 'danger',
        });
      } finally {
        setIsGeneratingReply(false);
      }
    },
    [isGeneratingReply, pushToast, refreshActivities]
  );

  const decideApproval = useCallback(
    async (approvalId: string, decision: 'approve' | 'reject') => {
      try {
        const resolved = await agentService.decideApproval(approvalId, decision);
        setPendingApprovals((prev) =>
          prev.filter((a) => (a.approval_id || a.id) !== approvalId)
        );
        // Sync tasks/memories after approved deletion or preference update
        const [freshTasks, freshMemories] = await Promise.all([
          taskService.list().catch(() => null),
          memoryService.list().catch(() => null),
        ]);
        setState((prev) => ({
          ...prev,
          ...(freshTasks ? { tasks: freshTasks } : {}),
          ...(freshMemories ? { memories: freshMemories } : {}),
        }));
        void refreshActivities();
        setLastExecutionStatus(decision === 'approve' ? 'completed' : 'cancelled');
        pushToast({
          title: decision === 'approve' ? 'Action confirmed' : 'Action cancelled',
          description: resolved.result_summary || resolved.target_resource,
          variant: decision === 'approve' ? 'success' : 'default',
        });
      } catch (err) {
        pushToast({
          title: 'Approval failed',
          description: err instanceof ApiError ? err.detail : 'Could not process approval.',
          variant: 'danger',
        });
      }
    },
    [pushToast, refreshActivities]
  );

  const clearAgentError = useCallback(() => setLastAgentError(null), []);

  const regenerateLastReply = useCallback(
    async (conversationId: string): Promise<void> => {
      if (isGeneratingReply) return;
      const conv = stateRef.current.conversations.find((c) => c.id === conversationId);
      if (!conv) return;
      const lastUserMessage = [...conv.messages].reverse().find((m) => m.role === 'user');
      if (!lastUserMessage) return;

      setIsGeneratingReply(true);
      try {
        const exchange = await conversationService.sendMessage(
          conversationId,
          lastUserMessage.content,
          conv.agentId
        );
        const newReply: ChatMessage = exchange.assistantMessage;
        setState((prev) => ({
          ...prev,
          conversations: prev.conversations.map((c) =>
            c.id === conversationId
              ? {
                  ...c,
                  messages: [...c.messages, exchange.userMessage, newReply],
                  updatedAt: newReply.timestamp,
                }
              : c
          ),
        }));
        pushToast({ title: 'Reply regenerated', description: 'Simulated reply saved to DB.' });
      } catch {
        pushToast({ title: 'Regenerate failed', variant: 'danger' });
      } finally {
        setIsGeneratingReply(false);
      }
    },
    [isGeneratingReply, pushToast]
  );

  // Research (Phase 3 will add live web retrieval)
  const runResearchTopic = useCallback(
    async (topic: string): Promise<ResearchReport> => {
      setIsGeneratingResearch(true);
      try {
        const report = await researchService.runResearch(topic);
        setState((prev) => ({
          ...prev,
          researchReports: [report, ...prev.researchReports],
        }));
        pushToast({
          title: 'Simulated report ready',
          description: report.topic,
          variant: 'success',
        });
        return report;
      } finally {
        setIsGeneratingResearch(false);
      }
    },
    [pushToast]
  );

  const toggleSaveReport = useCallback(
    (id: string) => {
      let nowSaved = false;
      setState((prev) => ({
        ...prev,
        researchReports: prev.researchReports.map((r) => {
          if (r.id !== id) return r;
          nowSaved = !r.saved;
          return { ...r, saved: nowSaved };
        }),
      }));
      pushToast({ title: nowSaved ? 'Report saved' : 'Removed from saved' });
    },
    [pushToast]
  );

  const deleteReport = useCallback(
    (id: string) => {
      setState((prev) => ({
        ...prev,
        researchReports: prev.researchReports.filter((r) => r.id !== id),
      }));
      pushToast({ title: 'Report removed' });
    },
    [pushToast]
  );

  // Memory CRUD (PostgreSQL-backed via memoryService)
  const createMemory = useCallback(
    (input: Omit<MemoryItem, 'id' | 'createdAt' | 'updatedAt'>): MemoryItem => {
      const now = new Date().toISOString();
      const tempItem: MemoryItem = {
        ...input,
        id: generateId('mem'),
        createdAt: now,
        updatedAt: now,
      };
      setState((prev) => ({ ...prev, memories: [tempItem, ...prev.memories] }));

      void memoryService
        .create(input)
        .then((saved) => {
          setState((prev) => ({
            ...prev,
            memories: prev.memories.map((m) => (m.id === tempItem.id ? saved : m)),
          }));
          void refreshActivities();
          pushToast({ title: 'Memory saved', description: saved.title, variant: 'success' });
        })
        .catch((err) => {
          setState((prev) => ({
            ...prev,
            memories: prev.memories.filter((m) => m.id !== tempItem.id),
          }));
          pushToast({
            title: 'Could not save memory',
            description: err instanceof ApiError ? err.detail : 'Backend error.',
            variant: 'danger',
          });
        });

      return tempItem;
    },
    [pushToast, refreshActivities]
  );

  const updateMemory = useCallback(
    (id: string, updates: Partial<Omit<MemoryItem, 'id' | 'createdAt'>>) => {
      const previous = stateRef.current.memories;
      setState((prev) => ({
        ...prev,
        memories: prev.memories.map((m) =>
          m.id === id ? { ...m, ...updates, updatedAt: new Date().toISOString() } : m
        ),
      }));
      void memoryService
        .update(id, updates)
        .then((saved) => {
          setState((prev) => ({
            ...prev,
            memories: prev.memories.map((m) => (m.id === id ? saved : m)),
          }));
          pushToast({ title: 'Memory updated', variant: 'success' });
        })
        .catch((err) => {
          setState((prev) => ({ ...prev, memories: previous }));
          pushToast({
            title: 'Memory update failed',
            description: err instanceof ApiError ? err.detail : 'Backend error.',
            variant: 'danger',
          });
        });
    },
    [pushToast]
  );

  const deleteMemory = useCallback(
    (id: string) => {
      const previous = stateRef.current.memories;
      setState((prev) => ({ ...prev, memories: prev.memories.filter((m) => m.id !== id) }));
      void memoryService
        .remove(id)
        .then(() => {
          pushToast({ title: 'Memory deleted' });
        })
        .catch((err) => {
          setState((prev) => ({ ...prev, memories: previous }));
          pushToast({
            title: 'Memory delete failed',
            description: err instanceof ApiError ? err.detail : 'Backend error.',
            variant: 'danger',
          });
        });
    },
    [pushToast]
  );

  const value = useMemo<NexusContextValue>(
    () => ({
      state,
      agents: DEMO_AGENTS,
      backendStatus,
      backendInfo,
      retryBackendConnection,
      isGeneratingReply,
      isGeneratingResearch,
      isLoadingData,
      lastTimeline,
      lastToolCalls,
      lastExecutionStatus,
      lastTokenUsage,
      lastAgentError,
      pendingApprovals,
      decideApproval,
      clearAgentError,
      toasts,
      commandSearchOpen,
      setCommandSearchOpen,
      pushToast,
      dismissToast,
      toggleTheme,
      setTheme,
      updateSettings,
      resetAllMockData,
      createTask,
      updateTask,
      deleteTask,
      toggleTaskComplete,
      createConversation,
      selectConversation,
      renameConversation,
      deleteConversation,
      clearConversationMessages,
      sendMessage,
      regenerateLastReply,
      runResearchTopic,
      toggleSaveReport,
      deleteReport,
      createMemory,
      updateMemory,
      deleteMemory,
      logActivity,
    }),
    [
      state,
      backendStatus,
      backendInfo,
      retryBackendConnection,
      isGeneratingReply,
      isGeneratingResearch,
      isLoadingData,
      lastTimeline,
      lastToolCalls,
      lastExecutionStatus,
      lastTokenUsage,
      lastAgentError,
      pendingApprovals,
      decideApproval,
      clearAgentError,
      toasts,
      commandSearchOpen,
      pushToast,
      dismissToast,
      toggleTheme,
      setTheme,
      updateSettings,
      resetAllMockData,
      createTask,
      updateTask,
      deleteTask,
      toggleTaskComplete,
      createConversation,
      selectConversation,
      renameConversation,
      deleteConversation,
      clearConversationMessages,
      sendMessage,
      regenerateLastReply,
      runResearchTopic,
      toggleSaveReport,
      deleteReport,
      createMemory,
      updateMemory,
      deleteMemory,
      logActivity,
    ]
  );

  return <NexusContext.Provider value={value}>{children}</NexusContext.Provider>;
}

export function useNexus(): NexusContextValue {
  const ctx = useContext(NexusContext);
  if (!ctx) {
    throw new Error('useNexus must be used within a NexusProvider');
  }
  return ctx;
}
