import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { DEMO_AGENTS } from '../data/mockData';
import {
  aiService,
  apiService,
  researchService,
  SERVICE_CONFIG,
  storageService,
  type BackendHealth,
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
  backendInfo: BackendHealth | null;
  retryBackendConnection: () => Promise<void>;
  isGeneratingReply: boolean;
  isGeneratingResearch: boolean;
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
  deleteConversation: (id: string) => void;
  clearConversationMessages: (id: string) => void;
  sendMessage: (
    prompt: string,
    options?: { agentId?: string; conversationId?: string }
  ) => Promise<void>;
  regenerateLastReply: (conversationId: string) => Promise<void>;

  // Research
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
  const [state, setState] = useState<NexusStateSnapshot>(() => storageService.loadState());
  const [agents, setAgents] = useState<AgentProfile[]>(DEMO_AGENTS);
  const [backendStatus, setBackendStatus] = useState<BackendStatus>(() =>
    SERVICE_CONFIG.useMockServices ? 'mock' : 'connecting'
  );
  const [backendInfo, setBackendInfo] = useState<BackendHealth | null>(null);
  const [isGeneratingReply, setIsGeneratingReply] = useState(false);
  const [isGeneratingResearch, setIsGeneratingResearch] = useState(false);
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [commandSearchOpen, setCommandSearchOpen] = useState(false);

  const stateRef = useRef(state);
  useEffect(() => {
    stateRef.current = state;
  }, [state]);

  const useLiveApi = backendStatus === 'connected';

  // Persist local snapshot in browser storage (keeps offline fallback seamless)
  useEffect(() => {
    storageService.saveState(state);
  }, [state]);

  // Sync theme class on <html>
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

  const hydrateFromBackend = useCallback(
    async (notifyOnFailure = true) => {
      setBackendStatus('connecting');
      try {
        const health = await apiService.checkHealth();
        const [snapshot, remoteAgents] = await Promise.all([
          apiService.fetchState(),
          apiService.listAgents(),
        ]);
        setBackendInfo(health);
        setState(snapshot);
        if (remoteAgents.length > 0) setAgents(remoteAgents);
        setBackendStatus('connected');
      } catch {
        setBackendInfo(null);
        setBackendStatus('offline');
        if (notifyOnFailure) {
          pushToast({
            title: 'Backend unreachable',
            description: 'Running on local fallback data until FastAPI is online.',
            variant: 'warning',
          });
        }
      }
    },
    [pushToast]
  );

  // Hydrate automatically on mount when VITE_USE_MOCK_SERVICES=false
  useEffect(() => {
    if (!SERVICE_CONFIG.useMockServices) {
      void hydrateFromBackend(true);
    }
  }, [hydrateFromBackend]);

  const retryBackendConnection = useCallback(async () => {
    await hydrateFromBackend(true);
  }, [hydrateFromBackend]);

  const syncSettingsToApi = useCallback(
    (nextSettings: AppSettings) => {
      if (!useLiveApi) return;
      void apiService.updateSettings(nextSettings).catch(() => {
        pushToast({
          title: 'Failed to sync settings',
          description: 'Changes were kept locally.',
          variant: 'warning',
        });
      });
    },
    [useLiveApi, pushToast]
  );

  const logActivity = useCallback(
    (type: ActivityType, title: string, description: string, route?: string) => {
      const event = makeActivity(type, title, description, route);
      setState((prev) => ({
        ...prev,
        activities: [event, ...prev.activities].slice(0, 100),
      }));
      if (useLiveApi) {
        void apiService
          .createActivity(type, title, description, route)
          .then((saved) => {
            setState((prev) => ({
              ...prev,
              activities: prev.activities.map((a) => (a.id === event.id ? saved : a)),
            }));
          })
          .catch(() => {
            // Keep optimistic entry
          });
      }
    },
    [useLiveApi]
  );

  // Theme & Settings
  const setTheme = useCallback(
    (theme: ThemeMode) => {
      const nextSettings: AppSettings = { ...stateRef.current.settings, theme };
      setState((prev) => ({ ...prev, settings: nextSettings }));
      syncSettingsToApi(nextSettings);
    },
    [syncSettingsToApi]
  );

  const toggleTheme = useCallback(() => {
    const nextTheme: ThemeMode = stateRef.current.settings.theme === 'light' ? 'dark' : 'light';
    setTheme(nextTheme);
  }, [setTheme]);

  const updateSettings = useCallback(
    (updater: (prev: AppSettings) => AppSettings) => {
      const nextSettings = updater(stateRef.current.settings);
      setState((prev) => ({ ...prev, settings: nextSettings }));
      syncSettingsToApi(nextSettings);
    },
    [syncSettingsToApi]
  );

  const resetAllMockData = useCallback(() => {
    if (useLiveApi) {
      void apiService
        .resetDemoData()
        .then((snapshot) => {
          setState(snapshot);
          pushToast({
            title: 'Demo data restored',
            description: 'FastAPI database and workspace were reset to defaults.',
            variant: 'default',
          });
        })
        .catch(() => {
          pushToast({
            title: 'Backend reset failed',
            description: 'Could not reach the FastAPI server.',
            variant: 'danger',
          });
        });
      return;
    }
    const fresh = storageService.clearState();
    setState(fresh);
    pushToast({
      title: 'Mock data restored',
      description: 'All local workspace data has been reset to defaults.',
      variant: 'default',
    });
  }, [useLiveApi, pushToast]);

  // Tasks CRUD
  const createTask = useCallback(
    (input: Omit<Task, 'id' | 'createdAt' | 'updatedAt'>): Task => {
      const now = new Date().toISOString();
      const tempTask: Task = {
        ...input,
        id: generateId('task'),
        createdAt: now,
        updatedAt: now,
      };
      const activity = makeActivity(
        'task_created',
        `Created task: ${tempTask.title}`,
        `Priority: ${tempTask.priority.toUpperCase()} • Due ${tempTask.dueDate}`,
        '/tasks'
      );
      setState((prev) => ({
        ...prev,
        tasks: [tempTask, ...prev.tasks],
        activities: [activity, ...prev.activities].slice(0, 100),
      }));
      pushToast({ title: 'Task created', description: tempTask.title, variant: 'success' });

      if (useLiveApi) {
        void apiService
          .createTask(input)
          .then((saved) => {
            setState((prev) => ({
              ...prev,
              tasks: prev.tasks.map((t) => (t.id === tempTask.id ? saved : t)),
            }));
          })
          .catch(() => {
            pushToast({
              title: 'Task sync failed',
              description: 'Kept locally; check backend connectivity.',
              variant: 'warning',
            });
          });
      }
      return tempTask;
    },
    [useLiveApi, pushToast]
  );

  const updateTask = useCallback(
    (id: string, updates: Partial<Omit<Task, 'id' | 'createdAt'>>) => {
      setState((prev) => {
        const existing = prev.tasks.find((t) => t.id === id);
        if (!existing) return prev;
        const updatedTask: Task = {
          ...existing,
          ...updates,
          updatedAt: new Date().toISOString(),
        };
        const becameCompleted =
          existing.status !== 'completed' && updatedTask.status === 'completed';
        const activities = becameCompleted
          ? [
              makeActivity(
                'task_completed',
                `Completed task: ${updatedTask.title}`,
                'Status updated to Completed.',
                '/tasks'
              ),
              ...prev.activities,
            ].slice(0, 100)
          : prev.activities;
        return {
          ...prev,
          tasks: prev.tasks.map((t) => (t.id === id ? updatedTask : t)),
          activities,
        };
      });
      pushToast({ title: 'Task updated', variant: 'success' });

      if (useLiveApi) {
        void apiService
          .updateTask(id, updates)
          .then((saved) => {
            setState((prev) => ({
              ...prev,
              tasks: prev.tasks.map((t) => (t.id === id ? saved : t)),
            }));
          })
          .catch(() => {
            pushToast({
              title: 'Task update not synced',
              description: 'Could not reach the FastAPI server.',
              variant: 'warning',
            });
          });
      }
    },
    [useLiveApi, pushToast]
  );

  const deleteTask = useCallback(
    (id: string) => {
      setState((prev) => ({
        ...prev,
        tasks: prev.tasks.filter((t) => t.id !== id),
      }));
      pushToast({ title: 'Task deleted', variant: 'default' });

      if (useLiveApi) {
        void apiService.deleteTask(id).catch(() => {
          pushToast({
            title: 'Task delete not synced',
            description: 'Could not reach the FastAPI server.',
            variant: 'warning',
          });
        });
      }
    },
    [useLiveApi, pushToast]
  );

  const toggleTaskComplete = useCallback(
    (id: string) => {
      const target = stateRef.current.tasks.find((t) => t.id === id);
      if (!target) return;
      const nextStatus: TaskStatus = target.status === 'completed' ? 'pending' : 'completed';
      const completedNow = nextStatus === 'completed';

      setState((prev) => {
        const activities = completedNow
          ? [
              makeActivity(
                'task_completed',
                `Completed task: ${target.title}`,
                'Marked complete from your workspace.',
                '/tasks'
              ),
              ...prev.activities,
            ].slice(0, 100)
          : prev.activities;
        return {
          ...prev,
          tasks: prev.tasks.map((t) =>
            t.id === id
              ? { ...t, status: nextStatus, updatedAt: new Date().toISOString() }
              : t
          ),
          activities,
        };
      });
      pushToast({
        title: completedNow ? 'Task completed' : 'Task reopened',
        description: target.title,
        variant: completedNow ? 'success' : 'default',
      });

      if (useLiveApi) {
        void apiService
          .toggleTask(id)
          .then((saved) => {
            setState((prev) => ({
              ...prev,
              tasks: prev.tasks.map((t) => (t.id === id ? saved : t)),
            }));
          })
          .catch(() => {
            pushToast({
              title: 'Task status not synced',
              description: 'Kept locally; check backend connectivity.',
              variant: 'warning',
            });
          });
      }
    },
    [useLiveApi, pushToast]
  );

  // Conversations & AI Chat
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

      if (useLiveApi) {
        void apiService
          .createConversation(resolvedAgentId, title)
          .then((saved) => {
            setState((prev) => ({
              ...prev,
              conversations: prev.conversations.map((c) => (c.id === tempConv.id ? saved : c)),
              activeConversationId:
                prev.activeConversationId === tempConv.id ? saved.id : prev.activeConversationId,
            }));
          })
          .catch(() => {
            // Leave temporary local conversation usable
          });
      }
      return tempConv;
    },
    [useLiveApi]
  );

  const selectConversation = useCallback((id: string) => {
    setState((prev) => ({ ...prev, activeConversationId: id }));
  }, []);

  const deleteConversation = useCallback(
    (id: string) => {
      setState((prev) => {
        const remaining = prev.conversations.filter((c) => c.id !== id);
        const nextActive =
          prev.activeConversationId === id ? (remaining[0]?.id ?? null) : prev.activeConversationId;
        return {
          ...prev,
          conversations: remaining,
          activeConversationId: nextActive,
        };
      });
      if (useLiveApi) {
        void apiService.deleteConversation(id).catch(() => {
          // Ignore network delete failures in optimistic UI
        });
      }
    },
    [useLiveApi]
  );

  const clearConversationMessages = useCallback(
    (id: string) => {
      setState((prev) => ({
        ...prev,
        conversations: prev.conversations.map((c) =>
          c.id === id ? { ...c, messages: [], updatedAt: new Date().toISOString() } : c
        ),
      }));
      pushToast({
        title: 'Conversation cleared',
        description: 'All messages in this thread have been removed.',
      });
      if (useLiveApi) {
        void apiService.clearConversationMessages(id).catch(() => {
          pushToast({
            title: 'Clear not synced',
            description: 'Could not reach the FastAPI server.',
            variant: 'warning',
          });
        });
      }
    },
    [useLiveApi, pushToast]
  );

  const sendMessage = useCallback(
    async (
      prompt: string,
      options?: { agentId?: string; conversationId?: string }
    ): Promise<void> => {
      const trimmed = prompt.trim();
      if (!trimmed || isGeneratingReply) return;

      const userMsg: ChatMessage = {
        id: generateId('msg'),
        role: 'user',
        content: trimmed,
        timestamp: new Date().toISOString(),
      };

      const targetConvId = options?.conversationId ?? stateRef.current.activeConversationId;
      const resolvedAgentId =
        options?.agentId ?? stateRef.current.settings.aiPreferences.defaultAgentId;

      let activeConvId = targetConvId;

      const existing = stateRef.current.conversations.find((c) => c.id === activeConvId);
      if (!existing) {
        const newId = generateId('conv');
        activeConvId = newId;
        const newConv: Conversation = {
          id: newId,
          title: aiService.createConversationTitle(trimmed),
          agentId: resolvedAgentId,
          messages: [userMsg],
          createdAt: userMsg.timestamp,
          updatedAt: userMsg.timestamp,
        };
        setState((prev) => ({
          ...prev,
          conversations: [newConv, ...prev.conversations],
          activeConversationId: newId,
        }));
      } else {
        const shouldRetitle = existing.messages.length === 0;
        const updatedConv: Conversation = {
          ...existing,
          agentId: options?.agentId ?? existing.agentId,
          title: shouldRetitle ? aiService.createConversationTitle(trimmed) : existing.title,
          messages: [...existing.messages, userMsg],
          updatedAt: userMsg.timestamp,
        };
        setState((prev) => ({
          ...prev,
          conversations: [
            updatedConv,
            ...prev.conversations.filter((c) => c.id !== updatedConv.id),
          ],
          activeConversationId: updatedConv.id,
        }));
      }

      setIsGeneratingReply(true);
      try {
        if (useLiveApi && activeConvId) {
          let convIdForApi = activeConvId;
          // If conversation was created optimistically without existing server row, create it first
          if (!existing) {
            const remoteConv = await apiService.createConversation(
              resolvedAgentId,
              aiService.createConversationTitle(trimmed)
            );
            convIdForApi = remoteConv.id;
          }
          const result = await apiService.sendMessage(convIdForApi, trimmed, resolvedAgentId);
          setState((prev) => ({
            ...prev,
            conversations: [
              result.conversation,
              ...prev.conversations.filter(
                (c) => c.id !== activeConvId && c.id !== result.conversation.id
              ),
            ],
            activeConversationId: result.conversation.id,
          }));
          return;
        }

        const reply = await aiService.generateReply({
          prompt: trimmed,
          agentId: resolvedAgentId,
          preferences: stateRef.current.settings.aiPreferences,
          memories: stateRef.current.memories,
        });

        const agentName =
          agents.find((a) => a.id === resolvedAgentId)?.name ?? 'Personal Assistant';

        setState((prev) => {
          const conv = prev.conversations.find((c) => c.id === activeConvId);
          if (!conv) return prev;
          const updated: Conversation = {
            ...conv,
            messages: [...conv.messages, reply],
            updatedAt: reply.timestamp,
          };
          const activity = makeActivity(
            'conversation',
            `Chatted with ${agentName}`,
            `"${trimmed.slice(0, 68)}${trimmed.length > 68 ? '…' : ''}"`,
            '/assistant'
          );
          return {
            ...prev,
            conversations: [updated, ...prev.conversations.filter((c) => c.id !== updated.id)],
            activities: [activity, ...prev.activities].slice(0, 100),
          };
        });
      } catch {
        pushToast({
          title: 'Message failed',
          description: 'Could not reach the FastAPI backend. Please try again.',
          variant: 'danger',
        });
      } finally {
        setIsGeneratingReply(false);
      }
    },
    [agents, isGeneratingReply, pushToast, useLiveApi]
  );

  const regenerateLastReply = useCallback(
    async (conversationId: string): Promise<void> => {
      if (isGeneratingReply) return;
      const conv = stateRef.current.conversations.find((c) => c.id === conversationId);
      if (!conv) return;
      const lastUserMessage = [...conv.messages].reverse().find((m) => m.role === 'user');
      if (!lastUserMessage) return;

      setState((prev) => ({
        ...prev,
        conversations: prev.conversations.map((c) => {
          if (c.id !== conversationId) return c;
          const last = c.messages[c.messages.length - 1];
          const trimmedMessages =
            last && last.role === 'assistant' ? c.messages.slice(0, -1) : c.messages;
          return { ...c, messages: trimmedMessages };
        }),
      }));

      setIsGeneratingReply(true);
      try {
        if (useLiveApi) {
          const updated = await apiService.regenerateLastReply(conversationId);
          setState((prev) => ({
            ...prev,
            conversations: prev.conversations.map((c) =>
              c.id === conversationId ? updated : c
            ),
          }));
          pushToast({ title: 'Response regenerated', description: 'Refreshed via FastAPI.' });
          return;
        }

        const reply = await aiService.generateReply({
          prompt: lastUserMessage.content,
          agentId: conv.agentId,
          preferences: stateRef.current.settings.aiPreferences,
          memories: stateRef.current.memories,
        });
        setState((prev) => ({
          ...prev,
          conversations: prev.conversations.map((c) =>
            c.id === conversationId
              ? { ...c, messages: [...c.messages, reply], updatedAt: reply.timestamp }
              : c
          ),
        }));
        pushToast({ title: 'Response regenerated', description: 'Simulated reply refreshed.' });
      } finally {
        setIsGeneratingReply(false);
      }
    },
    [isGeneratingReply, pushToast, useLiveApi]
  );

  // Research
  const runResearchTopic = useCallback(
    async (topic: string): Promise<ResearchReport> => {
      setIsGeneratingResearch(true);
      try {
        const report = useLiveApi
          ? await apiService.runResearch(topic)
          : await researchService.runResearch(topic);
        const activity = makeActivity(
          'research_session',
          `Generated simulated research brief`,
          report.topic,
          '/research'
        );
        setState((prev) => ({
          ...prev,
          researchReports: [report, ...prev.researchReports],
          activities: [activity, ...prev.activities].slice(0, 100),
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
    [pushToast, useLiveApi]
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
      pushToast({
        title: nowSaved ? 'Report saved' : 'Removed from saved',
        variant: 'default',
      });
      if (useLiveApi) {
        void apiService.toggleSaveReport(id).catch(() => {
          pushToast({
            title: 'Save state not synced',
            description: 'Could not reach the FastAPI server.',
            variant: 'warning',
          });
        });
      }
    },
    [pushToast, useLiveApi]
  );

  const deleteReport = useCallback(
    (id: string) => {
      setState((prev) => ({
        ...prev,
        researchReports: prev.researchReports.filter((r) => r.id !== id),
      }));
      pushToast({ title: 'Report removed' });
      if (useLiveApi) {
        void apiService.deleteReport(id).catch(() => {
          // Keep optimistic delete
        });
      }
    },
    [pushToast, useLiveApi]
  );

  // Memory CRUD
  const createMemory = useCallback(
    (input: Omit<MemoryItem, 'id' | 'createdAt' | 'updatedAt'>): MemoryItem => {
      const now = new Date().toISOString();
      const tempItem: MemoryItem = {
        ...input,
        id: generateId('mem'),
        createdAt: now,
        updatedAt: now,
      };
      const activity = makeActivity(
        'agent_activity',
        `Added memory: ${tempItem.title}`,
        `Category: ${tempItem.category}`,
        '/memory'
      );
      setState((prev) => ({
        ...prev,
        memories: [tempItem, ...prev.memories],
        activities: [activity, ...prev.activities].slice(0, 100),
      }));
      pushToast({ title: 'Memory saved', description: tempItem.title, variant: 'success' });

      if (useLiveApi) {
        void apiService
          .createMemory(input)
          .then((saved) => {
            setState((prev) => ({
              ...prev,
              memories: prev.memories.map((m) => (m.id === tempItem.id ? saved : m)),
            }));
          })
          .catch(() => {
            pushToast({
              title: 'Memory sync failed',
              description: 'Kept locally; check backend connectivity.',
              variant: 'warning',
            });
          });
      }
      return tempItem;
    },
    [pushToast, useLiveApi]
  );

  const updateMemory = useCallback(
    (id: string, updates: Partial<Omit<MemoryItem, 'id' | 'createdAt'>>) => {
      setState((prev) => ({
        ...prev,
        memories: prev.memories.map((m) =>
          m.id === id ? { ...m, ...updates, updatedAt: new Date().toISOString() } : m
        ),
      }));
      pushToast({ title: 'Memory updated', variant: 'success' });
      if (useLiveApi) {
        void apiService
          .updateMemory(id, updates)
          .then((saved) => {
            setState((prev) => ({
              ...prev,
              memories: prev.memories.map((m) => (m.id === id ? saved : m)),
            }));
          })
          .catch(() => {
            pushToast({
              title: 'Memory update not synced',
              description: 'Could not reach the FastAPI server.',
              variant: 'warning',
            });
          });
      }
    },
    [pushToast, useLiveApi]
  );

  const deleteMemory = useCallback(
    (id: string) => {
      setState((prev) => ({
        ...prev,
        memories: prev.memories.filter((m) => m.id !== id),
      }));
      pushToast({ title: 'Memory deleted' });
      if (useLiveApi) {
        void apiService.deleteMemory(id).catch(() => {
          // Keep optimistic delete
        });
      }
    },
    [pushToast, useLiveApi]
  );

  const value = useMemo<NexusContextValue>(
    () => ({
      state,
      agents,
      backendStatus,
      backendInfo,
      retryBackendConnection,
      isGeneratingReply,
      isGeneratingResearch,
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
      agents,
      backendStatus,
      backendInfo,
      retryBackendConnection,
      isGeneratingReply,
      isGeneratingResearch,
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
