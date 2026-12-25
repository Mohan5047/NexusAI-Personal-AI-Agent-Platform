import type { ActivityEvent, ActivityType } from '../types';
import { apiRequest } from './api';

interface BackendActivity {
  id: string;
  user_id: string;
  activity_type: string;
  description: string;
  metadata: Record<string, string> | null;
  created_at: string;
}

function normalizeType(rawType: string): ActivityType {
  if (rawType === 'task_created') return 'task_created';
  if (rawType === 'task_completed') return 'task_completed';
  if (rawType === 'conversation') return 'conversation';
  if (rawType === 'research_session') return 'research_session';
  return 'agent_activity';
}

function mapActivity(raw: BackendActivity): ActivityEvent {
  return {
    id: raw.id,
    type: normalizeType(raw.activity_type),
    title: raw.metadata?.title || raw.description,
    description: raw.description,
    timestamp: raw.created_at,
    route: raw.metadata?.route,
    metadata: raw.metadata ?? undefined,
  };
}

export const activityService = {
  async list(params?: { activityType?: string; days?: number; limit?: number }): Promise<ActivityEvent[]> {
    const query = new URLSearchParams();
    if (params?.activityType) query.set('activity_type', params.activityType);
    if (params?.days) query.set('days', String(params.days));
    if (params?.limit) query.set('limit', String(params.limit));
    const qs = query.toString();
    const rows = await apiRequest<BackendActivity[]>(`/activities${qs ? `?${qs}` : ''}`);
    return rows.map(mapActivity);
  },
};
