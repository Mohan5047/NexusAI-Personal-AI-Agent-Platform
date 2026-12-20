export type ThemeMode = 'light' | 'dark';

export type TaskPriority = 'low' | 'medium' | 'high';
export type TaskStatus = 'pending' | 'in_progress' | 'completed';

export interface Task {
  id: string;
  title: string;
  description: string;
  priority: TaskPriority;
  status: TaskStatus;
  dueDate: string; // ISO date string YYYY-MM-DD
  createdAt: string; // ISO timestamp
  updatedAt: string; // ISO timestamp
  tags?: string[];
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: string; // ISO timestamp
  agentId?: string;
}

export interface Conversation {
  id: string;
  title: string;
  agentId: string;
  messages: ChatMessage[];
  createdAt: string;
  updatedAt: string;
}

export type AgentStatus = 'ready' | 'preview' | 'planned';

export interface AgentProfile {
  id: string;
  name: string;
  slug: string;
  role: string;
  description: string;
  status: AgentStatus;
  iconName: 'sparkles' | 'search' | 'code' | 'book' | 'zap';
  capabilities: string[];
  samplePrompts: string[];
  isDemo: true;
  accentColor: string;
  accentBg: string;
}

export interface ResearchSource {
  id: string;
  title: string;
  domain: string;
  url: string;
  snippet: string;
  publishedDate: string;
}

export interface ResearchReport {
  id: string;
  topic: string;
  summary: string;
  keyFindings: string[];
  recommendations: string[];
  sources: ResearchSource[];
  createdAt: string;
  saved: boolean;
  isSimulated: true;
}

export type MemoryCategory =
  | 'Personal Preferences'
  | 'Learning Goals'
  | 'Projects'
  | 'Work Habits';

export interface MemoryItem {
  id: string;
  title: string;
  content: string;
  category: MemoryCategory;
  tags: string[];
  createdAt: string;
  updatedAt: string;
}

export type ActivityType =
  | 'conversation'
  | 'task_created'
  | 'task_completed'
  | 'agent_activity'
  | 'research_session';

export interface ActivityEvent {
  id: string;
  type: ActivityType;
  title: string;
  description: string;
  timestamp: string;
  route?: string;
  metadata?: Record<string, string>;
}

export interface NotificationSettings {
  taskReminders: boolean;
  dailyBriefing: boolean;
  researchComplete: boolean;
  productUpdates: boolean;
}

export interface AIPreferences {
  defaultAgentId: string;
  responseStyle: 'concise' | 'balanced' | 'detailed';
  includeMemoryContext: boolean;
  showTimestamps: boolean;
}

export interface UserProfile {
  name: string;
  email: string;
  role: string;
  initials: string;
  timezone: string;
}

export interface AppSettings {
  profile: UserProfile;
  theme: ThemeMode;
  notifications: NotificationSettings;
  aiPreferences: AIPreferences;
}

/**
 * Unified persistent frontend state snapshot (Phase 1 local storage).
 * Mirrors the future PostgreSQL + FastAPI backend schema cleanly.
 */
export interface NexusStateSnapshot {
  tasks: Task[];
  conversations: Conversation[];
  activeConversationId: string | null;
  researchReports: ResearchReport[];
  memories: MemoryItem[];
  activities: ActivityEvent[];
  settings: AppSettings;
}
