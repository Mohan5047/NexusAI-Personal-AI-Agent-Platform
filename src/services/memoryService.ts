import type { MemoryCategory, MemoryItem } from '../types';
import { apiRequest } from './api';

interface BackendMemory {
  id: string;
  user_id: string;
  title: string;
  content: string;
  category: MemoryCategory;
  tags: string[];
  created_at: string;
  updated_at: string;
}

function mapMemory(raw: BackendMemory): MemoryItem {
  return {
    id: raw.id,
    title: raw.title,
    content: raw.content,
    category: raw.category,
    tags: raw.tags ?? [],
    createdAt: raw.created_at,
    updatedAt: raw.updated_at,
  };
}

export const memoryService = {
  async list(params?: { category?: MemoryCategory; search?: string }): Promise<MemoryItem[]> {
    const query = new URLSearchParams();
    if (params?.category) query.set('category', params.category);
    if (params?.search) query.set('search', params.search);
    const qs = query.toString();
    const rows = await apiRequest<BackendMemory[]>(`/memories${qs ? `?${qs}` : ''}`);
    return rows.map(mapMemory);
  },

  async create(input: Omit<MemoryItem, 'id' | 'createdAt' | 'updatedAt'>): Promise<MemoryItem> {
    const created = await apiRequest<BackendMemory>('/memories', {
      method: 'POST',
      body: {
        title: input.title,
        content: input.content,
        category: input.category,
        tags: input.tags ?? [],
      },
    });
    return mapMemory(created);
  },

  async update(
    id: string,
    updates: Partial<Omit<MemoryItem, 'id' | 'createdAt'>>
  ): Promise<MemoryItem> {
    const updated = await apiRequest<BackendMemory>(`/memories/${encodeURIComponent(id)}`, {
      method: 'PUT',
      body: updates,
    });
    return mapMemory(updated);
  },

  remove(id: string): Promise<void> {
    return apiRequest<void>(`/memories/${encodeURIComponent(id)}`, { method: 'DELETE' });
  },
};
