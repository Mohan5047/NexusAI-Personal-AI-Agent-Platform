import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { DEMO_AGENTS } from '../data/mockData';
import { aiService, researchService, storageService } from '../services';
import type {
  ActivityEvent,
  ActivityType,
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

export interface ToastItem {
  id: string;
  title: string;
  description?: string;
  variant?: 'default' | 'success' | 'warning' | 'danger';
}

export interface NexusContextValue {
  state: NexusStateSnapshot;
  agents: typeof DEMO_AGENTS;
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
  const [isGeneratingReply, setIsGeneratingReply] = useState(false);
  const [isGeneratingResearch, setIsGeneratingResearch] = useState(false);
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [commandSearchOpen, setCommandSearchOpen] = useState(false);

  // Persist to localStorage on state changes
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

  // Theme & Settings
  const setTheme = useCallback((theme: ThemeMode) => {
    setState((prev) => ({
      ...prev,
      settings: { ...prev.settings, theme },
    }));
  }, []);

  const toggleTheme = useCallback(() => {
    setState((prev) => ({
      ...prev,
      settings: {
        ...prev.settings,
        theme: prev.settings.theme === 'light' ? 'dark' : 'light',
      },
    }));
  }, []);

  const updateSettings = useCallback((updater: (prev: AppSettings) => AppSettings) => {
    setState((prev) => ({
      ...prev,
      settings: updater(prev.settings),
    }));
  }, []);

  const resetAllMockData = useCallback(() => {
    const fresh = storageService.clearState();
    setState(fresh);
    pushToast({
      title: 'Mock data restored',
      description: 'All local workspace data has been reset to defaults.',
      variant: 'default',
    });
  }, [pushToast]);

  // Tasks CRUD
  const createTask = useCallback(
    (input: Omit<Task, 'id' | 'createdAt' | 'updatedAt'>): Task => {
      const now = new Date().toISOString();
      const newTask: Task = {
        ...input,
        id: generateId('task'),
        createdAt: now,
        updatedAt: now,
      };
      const activity = makeActivity(
        'task_created',
        `Created task: ${newTask.title}`,
        `Priority: ${newTask.priority.toUpperCase()} • Due ${newTask.dueDate}`,
        '/tasks'
      );
      setState((prev) => ({
        ...prev,
        tasks: [newTask, ...prev.tasks],
        activities: [activity, ...prev.activities].slice(0, 100),
      }));
      pushToast({ title: 'Task created', description: newTask.title, variant: 'success' });
      return newTask;
    },
    [pushToast]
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
        const becameCompleted = existing.status !== 'completed' && updatedTask.status === 'completed';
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
    },
    [pushToast]
  );

  const deleteTask = useCallback(
    (id: string) => {
      setState((prev) => ({
        ...prev,
        tasks: prev.tasks.filter((t) => t.id !== id),
      }));
      pushToast({ title: 'Task deleted', variant: 'default' });
    },
    [pushToast]
  );

  const toggleTaskComplete = useCallback(
    (id: string) => {
      let label = '';
      let completedNow = false;
      setState((prev) => {
        const target = prev.tasks.find((t) => t.id === id);
        if (!target) return prev;
        label = target.title;
        const nextStatus: TaskStatus = target.status === 'completed' ? 'pending' : 'completed';
        completedNow = nextStatus === 'completed';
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
      if (label) {
        pushToast({
          title: completedNow ? 'Task completed' : 'Task reopened',
          description: label,
          variant: completedNow ? 'success' : 'default',
        });
      }
    },
    [pushToast]
  );

  // Conversations & AI Chat
  const createConversation = useCallback(
    (agentId?: string, title = 'New conversation'): Conversation => {
      const now = new Date().toISOString();
      const conv: Conversation = {
        id: generateId('conv'),
        title,
        agentId: agentId ?? state.settings.aiPreferences.defaultAgentId,
        messages: [],
        createdAt: now,
        updatedAt: now,
      };
      setState((prev) => ({
        ...prev,
        conversations: [conv, ...prev.conversations],
        activeConversationId: conv.id,
      }));
      return conv;
    },
    [state.settings.aiPreferences.defaultAgentId]
  );

  const selectConversation = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      activeConversationId: id,
    }));
  }, []);

  const deleteConversation = useCallback((id: string) => {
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
  }, []);

  const clearConversationMessages = useCallback(
    (id: string) => {
      setState((prev) => ({
        ...prev,
        conversations: prev.conversations.map((c) =>
          c.id === id
            ? { ...c, messages: [], updatedAt: new Date().toISOString() }
            : c
        ),
      }));
      pushToast({
        title: 'Conversation cleared',
        description: 'All messages in this thread have been removed.',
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

      const userMsg: ChatMessage = {
        id: generateId('msg'),
        role: 'user',
        content: trimmed,
        timestamp: new Date().toISOString(),
      };

      const targetConvId = options?.conversationId ?? state.activeConversationId;
      const resolvedAgentId = options?.agentId ?? state.settings.aiPreferences.defaultAgentId;

      let activeConvId = targetConvId;

      setState((prev) => {
        const exists = prev.conversations.find((c) => c.id === activeConvId);
        if (!exists) {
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
          return {
            ...prev,
            conversations: [newConv, ...prev.conversations],
            activeConversationId: newId,
          };
        }

        const shouldRetitle = exists.messages.length === 0;
        const updatedConv: Conversation = {
          ...exists,
          agentId: options?.agentId ?? exists.agentId,
          title: shouldRetitle ? aiService.createConversationTitle(trimmed) : exists.title,
          messages: [...exists.messages, userMsg],
          updatedAt: userMsg.timestamp,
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

      setIsGeneratingReply(true);
      try {
        const reply = await aiService.generateReply({
          prompt: trimmed,
          agentId: resolvedAgentId,
          preferences: state.settings.aiPreferences,
          memories: state.memories,
        });

        const agentName =
          DEMO_AGENTS.find((a) => a.id === resolvedAgentId)?.name ?? 'Personal Assistant';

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
            conversations: [
              updated,
              ...prev.conversations.filter((c) => c.id !== updated.id),
            ],
            activities: [activity, ...prev.activities].slice(0, 100),
          };
        });
      } finally {
        setIsGeneratingReply(false);
      }
    },
    [isGeneratingReply, state.activeConversationId, state.memories, state.settings.aiPreferences]
  );

  const regenerateLastReply = useCallback(
    async (conversationId: string): Promise<void> => {
      if (isGeneratingReply) return;
      const conv = state.conversations.find((c) => c.id === conversationId);
      if (!conv) return;
      const lastUserMessage = [...conv.messages].reverse().find((m) => m.role === 'user');
      if (!lastUserMessage) return;

      // Remove trailing assistant message if present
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
        const reply = await aiService.generateReply({
          prompt: lastUserMessage.content,
          agentId: conv.agentId,
          preferences: state.settings.aiPreferences,
          memories: state.memories,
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
    [isGeneratingReply, pushToast, state.conversations, state.memories, state.settings.aiPreferences]
  );

  // Research
  const runResearchTopic = useCallback(
    async (topic: string): Promise<ResearchReport> => {
      setIsGeneratingResearch(true);
      try {
        const report = await researchService.runResearch(topic);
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
      pushToast({
        title: nowSaved ? 'Report saved' : 'Removed from saved',
        variant: 'default',
      });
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

  // Memory CRUD
  const createMemory = useCallback(
    (input: Omit<MemoryItem, 'id' | 'createdAt' | 'updatedAt'>): MemoryItem => {
      const now = new Date().toISOString();
      const item: MemoryItem = {
        ...input,
        id: generateId('mem'),
        createdAt: now,
        updatedAt: now,
      };
      const activity = makeActivity(
        'agent_activity',
        `Added memory: ${item.title}`,
        `Category: ${item.category}`,
        '/memory'
      );
      setState((prev) => ({
        ...prev,
        memories: [item, ...prev.memories],
        activities: [activity, ...prev.activities].slice(0, 100),
      }));
      pushToast({ title: 'Memory saved', description: item.title, variant: 'success' });
      return item;
    },
    [pushToast]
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
    },
    [pushToast]
  );

  const deleteMemory = useCallback(
    (id: string) => {
      setState((prev) => ({
        ...prev,
        memories: prev.memories.filter((m) => m.id !== id),
      }));
      pushToast({ title: 'Memory deleted' });
    },
    [pushToast]
  );

  const value = useMemo<NexusContextValue>(
    () => ({
      state,
      agents: DEMO_AGENTS,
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
