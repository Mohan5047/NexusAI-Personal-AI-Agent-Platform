import type { ChatMessage, Conversation } from '../types';
import { apiRequest } from './api';

interface BackendMessage {
  id: string;
  conversation_id: string;
  user_id: string;
  role: 'user' | 'assistant';
  content: string;
  agent_id: string | null;
  created_at: string;
}

interface BackendConversation {
  id: string;
  user_id: string;
  title: string;
  agent_id: string;
  messages: BackendMessage[];
  created_at: string;
  updated_at: string;
}

interface BackendMessageExchange {
  user_message: BackendMessage;
  assistant_message: BackendMessage;
  conversation_title: string;
}

function mapMessage(raw: BackendMessage): ChatMessage {
  return {
    id: raw.id,
    role: raw.role,
    content: raw.content,
    agentId: raw.agent_id ?? undefined,
    timestamp: raw.created_at,
  };
}

function mapConversation(raw: BackendConversation): Conversation {
  return {
    id: raw.id,
    title: raw.title,
    agentId: raw.agent_id,
    messages: (raw.messages ?? []).map(mapMessage),
    createdAt: raw.created_at,
    updatedAt: raw.updated_at,
  };
}

export const conversationService = {
  async list(): Promise<Conversation[]> {
    const rows = await apiRequest<BackendConversation[]>('/conversations');
    return rows.map(mapConversation);
  },

  async create(agentId = 'agent-personal', title = 'New conversation'): Promise<Conversation> {
    const created = await apiRequest<BackendConversation>('/conversations', {
      method: 'POST',
      body: { agent_id: agentId, title },
    });
    return mapConversation(created);
  },

  async rename(id: string, title: string): Promise<Conversation> {
    const updated = await apiRequest<BackendConversation>(
      `/conversations/${encodeURIComponent(id)}`,
      {
        method: 'PUT',
        body: { title },
      }
    );
    return mapConversation(updated);
  },

  remove(id: string): Promise<void> {
    return apiRequest<void>(`/conversations/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
  },

  async listMessages(conversationId: string): Promise<ChatMessage[]> {
    const rows = await apiRequest<BackendMessage[]>(
      `/conversations/${encodeURIComponent(conversationId)}/messages`
    );
    return rows.map(mapMessage);
  },

  async sendMessage(
    conversationId: string,
    content: string,
    agentId?: string
  ): Promise<{ userMessage: ChatMessage; assistantMessage: ChatMessage; title: string }> {
    const res = await apiRequest<BackendMessageExchange>(
      `/conversations/${encodeURIComponent(conversationId)}/messages`,
      {
        method: 'POST',
        body: { content, ...(agentId ? { agent_id: agentId } : {}) },
      }
    );
    return {
      userMessage: mapMessage(res.user_message),
      assistantMessage: mapMessage(res.assistant_message),
      title: res.conversation_title,
    };
  },

  async clearMessages(conversationId: string): Promise<Conversation> {
    const updated = await apiRequest<BackendConversation>(
      `/conversations/${encodeURIComponent(conversationId)}/messages`,
      { method: 'DELETE' }
    );
    return mapConversation(updated);
  },
};
