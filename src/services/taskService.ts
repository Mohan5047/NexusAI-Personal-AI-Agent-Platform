import type { Task, TaskPriority, TaskStatus } from '../types';
import { apiRequest } from './api';

interface BackendTask {
  id: string;
  user_id: string;
  title: string;
  description: string;
  priority: TaskPriority;
  status: TaskStatus;
  due_date: string | null;
  tags: string[];
  created_at: string;
  updated_at: string;
}

function mapTask(raw: BackendTask): Task {
  return {
    id: raw.id,
    title: raw.title,
    description: raw.description,
    priority: raw.priority,
    status: raw.status,
    dueDate: raw.due_date || new Date().toISOString().slice(0, 10),
    tags: raw.tags ?? [],
    createdAt: raw.created_at,
    updatedAt: raw.updated_at,
  };
}

export interface TaskQueryParams {
  status?: TaskStatus;
  priority?: TaskPriority;
  search?: string;
}

export const taskService = {
  async list(params?: TaskQueryParams): Promise<Task[]> {
    const query = new URLSearchParams();
    if (params?.status) query.set('status', params.status);
    if (params?.priority) query.set('priority', params.priority);
    if (params?.search) query.set('search', params.search);
    const qs = query.toString();
    const rows = await apiRequest<BackendTask[]>(`/tasks${qs ? `?${qs}` : ''}`);
    return rows.map(mapTask);
  },

  async create(input: Omit<Task, 'id' | 'createdAt' | 'updatedAt'>): Promise<Task> {
    const created = await apiRequest<BackendTask>('/tasks', {
      method: 'POST',
      body: {
        title: input.title,
        description: input.description,
        priority: input.priority,
        status: input.status,
        due_date: input.dueDate || null,
        tags: input.tags ?? [],
      },
    });
    return mapTask(created);
  },

  async update(
    id: string,
    updates: Partial<Omit<Task, 'id' | 'createdAt'>>
  ): Promise<Task> {
    const body: Record<string, unknown> = {};
    if (updates.title !== undefined) body.title = updates.title;
    if (updates.description !== undefined) body.description = updates.description;
    if (updates.priority !== undefined) body.priority = updates.priority;
    if (updates.status !== undefined) body.status = updates.status;
    if (updates.dueDate !== undefined) body.due_date = updates.dueDate || null;
    if (updates.tags !== undefined) body.tags = updates.tags;

    const updated = await apiRequest<BackendTask>(`/tasks/${encodeURIComponent(id)}`, {
      method: 'PUT',
      body,
    });
    return mapTask(updated);
  },

  async updateStatus(id: string, status: TaskStatus): Promise<Task> {
    const updated = await apiRequest<BackendTask>(
      `/tasks/${encodeURIComponent(id)}/status`,
      {
        method: 'PATCH',
        body: { status },
      }
    );
    return mapTask(updated);
  },

  remove(id: string): Promise<void> {
    return apiRequest<void>(`/tasks/${encodeURIComponent(id)}`, { method: 'DELETE' });
  },
};
