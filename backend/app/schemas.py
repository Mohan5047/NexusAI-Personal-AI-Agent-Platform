"""Pydantic v2 request and response schemas aligned with frontend TypeScript types."""

from typing import Literal

from pydantic import BaseModel, ConfigDict, Field


TaskPriority = Literal["low", "medium", "high"]
TaskStatus = Literal["pending", "in_progress", "completed"]
ThemeMode = Literal["light", "dark"]
ResponseStyle = Literal["concise", "balanced", "detailed"]
AgentStatus = Literal["ready", "preview", "planned"]
MemoryCategory = Literal[
    "Personal Preferences",
    "Learning Goals",
    "Projects",
    "Work Habits",
]
ActivityType = Literal[
    "conversation",
    "task_created",
    "task_completed",
    "agent_activity",
    "research_session",
]


class CamelModel(BaseModel):
    """Base schema supporting both snake_case and camelCase JSON fields."""

    model_config = ConfigDict(populate_by_name=True, from_attributes=True)


# --- Health ---
class HealthResponse(CamelModel):
    status: str = "ok"
    appName: str
    version: str
    database: str
    llmMode: str


# --- Agents ---
class AgentProfile(CamelModel):
    id: str
    name: str
    slug: str
    role: str
    description: str
    status: AgentStatus
    iconName: Literal["sparkles", "search", "code", "book", "zap"]
    capabilities: list[str]
    samplePrompts: list[str]
    isDemo: bool = True
    accentColor: str
    accentBg: str


# --- Tasks ---
class TaskCreate(CamelModel):
    title: str = Field(..., min_length=1, max_length=240)
    description: str = ""
    priority: TaskPriority = "medium"
    status: TaskStatus = "pending"
    dueDate: str = Field(..., min_length=4, max_length=16)
    tags: list[str] = Field(default_factory=list)


class TaskUpdate(CamelModel):
    title: str | None = Field(default=None, min_length=1, max_length=240)
    description: str | None = None
    priority: TaskPriority | None = None
    status: TaskStatus | None = None
    dueDate: str | None = Field(default=None, min_length=4, max_length=16)
    tags: list[str] | None = None


class TaskOut(CamelModel):
    id: str
    title: str
    description: str
    priority: TaskPriority
    status: TaskStatus
    dueDate: str
    tags: list[str] = Field(default_factory=list)
    createdAt: str
    updatedAt: str


# --- Conversations & Messages ---
class ChatMessageOut(CamelModel):
    id: str
    role: Literal["user", "assistant"]
    content: str
    timestamp: str
    agentId: str | None = None


class ConversationCreate(CamelModel):
    title: str = Field(default="New conversation", min_length=1, max_length=200)
    agentId: str = "agent-personal"


class ConversationOut(CamelModel):
    id: str
    title: str
    agentId: str
    messages: list[ChatMessageOut] = Field(default_factory=list)
    createdAt: str
    updatedAt: str


class SendMessageRequest(CamelModel):
    prompt: str = Field(..., min_length=1, max_length=8000)
    agentId: str | None = None


class SendMessageResponse(CamelModel):
    conversation: ConversationOut
    userMessage: ChatMessageOut
    assistantMessage: ChatMessageOut


# --- Research ---
class ResearchSource(CamelModel):
    id: str
    title: str
    domain: str
    url: str
    snippet: str
    publishedDate: str


class ResearchCreateRequest(CamelModel):
    topic: str = Field(..., min_length=2, max_length=300)


class ResearchReportOut(CamelModel):
    id: str
    topic: str
    summary: str
    keyFindings: list[str]
    recommendations: list[str]
    sources: list[ResearchSource]
    createdAt: str
    saved: bool
    isSimulated: bool = True


# --- Memory ---
class MemoryCreate(CamelModel):
    title: str = Field(..., min_length=1, max_length=200)
    content: str = Field(..., min_length=1, max_length=4000)
    category: MemoryCategory = "Personal Preferences"
    tags: list[str] = Field(default_factory=list)


class MemoryUpdate(CamelModel):
    title: str | None = Field(default=None, min_length=1, max_length=200)
    content: str | None = Field(default=None, min_length=1, max_length=4000)
    category: MemoryCategory | None = None
    tags: list[str] | None = None


class MemoryOut(CamelModel):
    id: str
    title: str
    content: str
    category: MemoryCategory
    tags: list[str] = Field(default_factory=list)
    createdAt: str
    updatedAt: str


# --- Activity ---
class ActivityCreate(CamelModel):
    type: ActivityType
    title: str = Field(..., min_length=1, max_length=240)
    description: str = ""
    route: str | None = None
    metadata: dict[str, str] | None = None


class ActivityOut(CamelModel):
    id: str
    type: ActivityType
    title: str
    description: str
    timestamp: str
    route: str | None = None
    metadata: dict[str, str] | None = None


# --- Settings ---
class UserProfile(CamelModel):
    name: str
    email: str
    role: str
    initials: str
    timezone: str


class NotificationSettings(CamelModel):
    taskReminders: bool = True
    dailyBriefing: bool = True
    researchComplete: bool = True
    productUpdates: bool = False


class AIPreferences(CamelModel):
    defaultAgentId: str = "agent-personal"
    responseStyle: ResponseStyle = "balanced"
    includeMemoryContext: bool = True
    showTimestamps: bool = True


class AppSettingsSchema(CamelModel):
    profile: UserProfile
    theme: ThemeMode = "light"
    notifications: NotificationSettings
    aiPreferences: AIPreferences


# --- Unified Snapshot ---
class NexusStateSnapshotOut(CamelModel):
    tasks: list[TaskOut]
    conversations: list[ConversationOut]
    activeConversationId: str | None = None
    researchReports: list[ResearchReportOut]
    memories: list[MemoryOut]
    activities: list[ActivityOut]
    settings: AppSettingsSchema
