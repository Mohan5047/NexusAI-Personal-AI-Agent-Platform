import { createInitialSnapshot } from '../data/mockData';
import type { NexusStateSnapshot } from '../types';
import { SERVICE_CONFIG } from './config';

/**
 * Local persistence layer for Phase 1.
 * In Phase 2, these calls will be replaced by authenticated FastAPI endpoints.
 */
export const storageService = {
  loadState(): NexusStateSnapshot {
    try {
      const raw = window.localStorage.getItem(SERVICE_CONFIG.storageKey);
      if (!raw) return createInitialSnapshot();
      const parsed = JSON.parse(raw) as Partial<NexusStateSnapshot>;
      const fallback = createInitialSnapshot();
      return {
        tasks: Array.isArray(parsed.tasks) ? parsed.tasks : fallback.tasks,
        conversations: Array.isArray(parsed.conversations)
          ? parsed.conversations
          : fallback.conversations,
        activeConversationId:
          parsed.activeConversationId !== undefined
            ? parsed.activeConversationId
            : fallback.activeConversationId,
        researchReports: Array.isArray(parsed.researchReports)
          ? parsed.researchReports
          : fallback.researchReports,
        memories: Array.isArray(parsed.memories) ? parsed.memories : fallback.memories,
        activities: Array.isArray(parsed.activities) ? parsed.activities : fallback.activities,
        settings: parsed.settings
          ? {
              ...fallback.settings,
              ...parsed.settings,
              profile: { ...fallback.settings.profile, ...parsed.settings.profile },
              notifications: {
                ...fallback.settings.notifications,
                ...parsed.settings.notifications,
              },
              aiPreferences: {
                ...fallback.settings.aiPreferences,
                ...parsed.settings.aiPreferences,
              },
            }
          : fallback.settings,
      };
    } catch {
      return createInitialSnapshot();
    }
  },

  saveState(state: NexusStateSnapshot): void {
    try {
      window.localStorage.setItem(SERVICE_CONFIG.storageKey, JSON.stringify(state));
    } catch {
      // Gracefully ignore storage quota issues in mock mode
    }
  },

  clearState(): NexusStateSnapshot {
    try {
      window.localStorage.removeItem(SERVICE_CONFIG.storageKey);
    } catch {
      // Ignore storage access errors
    }
    return createInitialSnapshot();
  },
};
