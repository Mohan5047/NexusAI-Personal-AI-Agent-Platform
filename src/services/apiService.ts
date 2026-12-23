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
} from '../types';
import { apiRequest } from './apiClient';

export interface BackendHealth {
  status: string;
  appName: string;
  version: string;
  database: string;
  llmMode: string;
}

export interface SendMessageApiResponse {
  conversation: Conversation;
  userMessage: ChatMessage;
  assistantMessage: ChatMessage;
}

/**
 * Typed FastAPI backend client matching every route under `/api/v1`.
 */
export const apiService = {
  // Health & Hydration
  checkHealth(): Promise<BackendHealth> {
    return apiRequest<BackendHealth>('/health', { timeoutMs: 3500 });
  },

  fetchState(): Promise<NexusStateSnapshot> {
    return apiRequest<NexusStateSnapshot>('/state');
  },

  resetDemoData(): Promise<NexusStateSnapshot> {
    return apiRequest<NexusStateSnapshot>('/reset', { method: 'POST' });
  },

  // Agents
  listAgents(): Promise<AgentProfile[]> {
    return apiRequest<AgentProfile[]>('/agents');
  },

  // Tasks
  createTask(input: Omit<Task, 'id' | 'createdAt' | 'updatedAt'>): Promise<Task> {
    return apiRequest<Task>('/tasks', { method: 'POST', body: input });
  },

  updateTask(id: string, updates: Partial<Omit<Task, 'id' | 'createdAt'>>): Promise<Task> {
    return apiRequest<Task>(`/tasks/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: updates,
    });
  },

  toggleTask(id: string): Promise<Task> {
    return apiRequest<Task>(`/tasks/${encodeURIComponent(id)}/toggle`, { method: 'POST' });
  },

  deleteTask(id: string): Promise<void> {
    return apiRequest<void>(`/tasks/${encodeURIComponent(id)}`, { method: 'DELETE' });
  },

  // Conversations
  createConversation(agentId: string, title = 'New conversation'): Promise<Conversation> {
    return apiRequest<Conversation>('/conversations', {
      method: 'POST',
      body: { agentId, title },
    });
  },

  sendMessage(
    conversationId: string,
    prompt: string,
    agentId?: string
  ): Promise<SendMessageApiResponse> {
    return apiRequest<SendMessageApiResponse>(
      `/conversations/${encodeURIComponent(conversationId)}/messages`,
      {
        method: 'POST',
        body: { prompt, ...(agentId ? { agentId } : {}) },
      }
    );
  },

  regenerateLastReply(conversationId: string): Promise<Conversation> {
    return apiRequest<Conversation>(
      `/conversations/${encodeURIComponent(conversationId)}/regenerate`,
      { method: 'POST' }
    );
  },

  clearConversationMessages(conversationId: string): Promise<Conversation> {
    return apiRequest<Conversation>(
      `/conversations/${encodeURIComponent(conversationId)}/messages`,
      { method: 'DELETE' }
    );
  },

  deleteConversation(conversationId: string): Promise<void> {
    return apiRequest<void>(`/conversations/${encodeURIComponent(conversationId)}`, {
      method: 'DELETE',
    });
  },

  // Research
  runResearch(topic: string): Promise<ResearchReport> {
    return apiRequest<ResearchReport>('/research', { method: 'POST', body: { topic } });
  },

  toggleSaveReport(id: string): Promise<ResearchReport> {
    return apiRequest<ResearchReport>(`/research/${encodeURIComponent(id)}/save`, {
      method: 'PATCH',
    });
  },

  deleteReport(id: string): Promise<void> {
    return apiRequest<void>(`/research/${encodeURIComponent(id)}`, { method: 'DELETE' });
  },

  // Memory
  createMemory(input: Omit<MemoryItem, 'id' | 'createdAt' | 'updatedAt'>): Promise<MemoryItem> {
    return apiRequest<MemoryItem>('/memories', { method: 'POST', body: input });
  },

  updateMemory(
    id: string,
    updates: Partial<Omit<MemoryItem, 'id' | 'createdAt'>>
  ): Promise<MemoryItem> {
    return apiRequest<MemoryItem>(`/memories/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: updates,
    });
  },

  deleteMemory(id: string): Promise<void> {
    return apiRequest<void>(`/memories/${encodeURIComponent(id)}`, { method: 'DELETE' });
  },

  // Activity & Settings
  createActivity(
    type: ActivityType,
    title: string,
    description: string,
    route?: string
  ): Promise<ActivityEvent> {
    return apiRequest<ActivityEvent>('/activities', {
      method: 'POST',
      body: { type, title, description, route },
    });
  },

  updateSettings(settings: AppSettings): Promise<AppSettings> {
    return apiRequest<AppSettings>('/settings', { method: 'PUT', body: settings });
  },
};
