import { useMemo, useState } from 'react';
import {
  Activity,
  ArrowRight,
  BookMarked,
  Bot,
  Calendar,
  CheckCircle2,
  CheckSquare,
  Circle,
  Clock,
  MessageSquareText,
  Plus,
  Send,
  Sparkles,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { Badge } from '../components/common/Badge';
import { Button } from '../components/common/Button';
import { StatCard } from '../components/dashboard/StatCard';
import { TaskFormModal } from '../components/tasks/TaskFormModal';
import { useNexus } from '../hooks/useNexus';
import type { TaskPriority, TaskStatus } from '../types';
import {
  formatRelativeTime,
  formatShortDate,
  getTimeGreeting,
  isOverdue,
} from '../utils/date';
import { cn } from '../utils/cn';

const priorityBadge: Record<TaskPriority, { label: string; variant: 'danger' | 'warning' | 'neutral' }> = {
  high: { label: 'High', variant: 'danger' },
  medium: { label: 'Medium', variant: 'warning' },
  low: { label: 'Low', variant: 'neutral' },
};

const statusLabel: Record<TaskStatus, string> = {
  pending: 'Pending',
  in_progress: 'In Progress',
  completed: 'Completed',
};

export function Dashboard() {
  const { state, agents, sendMessage, createConversation, createTask, toggleTaskComplete } =
    useNexus();
  const navigate = useNavigate();
  const [promptInput, setPromptInput] = useState('');
  const [taskModalOpen, setTaskModalOpen] = useState(false);

  const greeting = getTimeGreeting();
  const firstName = state.settings.profile.name.split(' ')[0] || 'there';

  const stats = useMemo(() => {
    const totalTasks = state.tasks.length;
    const completedTasks = state.tasks.filter((t) => t.status === 'completed').length;
    const pendingTasks = state.tasks.filter((t) => t.status === 'pending').length;
    const inProgressTasks = state.tasks.filter((t) => t.status === 'in_progress').length;
    const activeAgents = agents.filter((a) => a.status === 'ready').length;
    const researchReports = state.researchReports.length;
    return {
      totalTasks,
      completedTasks,
      pendingTasks,
      inProgressTasks,
      activeAgents,
      researchReports,
      completionPct: totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0,
    };
  }, [state.tasks, state.researchReports, agents]);

  const upcomingTasks = useMemo(
    () =>
      [...state.tasks]
        .filter((t) => t.status !== 'completed')
        .sort((a, b) => a.dueDate.localeCompare(b.dueDate))
        .slice(0, 5),
    [state.tasks]
  );

  const recentConversations = useMemo(
    () => state.conversations.slice(0, 2),
    [state.conversations]
  );

  const recentResearch = useMemo(
    () => state.researchReports.slice(0, 2),
    [state.researchReports]
  );

  const handleQuickPromptSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const text = promptInput.trim();
    if (!text) {
      navigate('/assistant');
      return;
    }
    const conv = createConversation(state.settings.aiPreferences.defaultAgentId);
    setPromptInput('');
    navigate('/assistant');
    await sendMessage(text, {
      conversationId: conv.id,
      agentId: conv.agentId,
    });
  };

  return (
    <div className="space-y-6 pb-8">
      {/* Welcome & Prominent AI Chat Input */}
      <section className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs sm:p-7 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-2xl">
            <div className="mb-2.5 inline-flex items-center gap-1.5 rounded-full border border-indigo-200/70 bg-indigo-50 px-2.5 py-1 text-[11px] font-medium text-indigo-700 dark:border-indigo-500/30 dark:bg-indigo-500/10 dark:text-indigo-300">
              <Sparkles className="h-3 w-3" />
              Personal AI Workspace • Phase 1 Preview
            </div>
            <h2 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-[26px] dark:text-white">
              {greeting}, {firstName}
            </h2>
            <p className="mt-1.5 text-sm leading-relaxed text-slate-500 dark:text-slate-400">
              Your personal AI command center for planning work, managing tasks, organizing
              memory, and structuring research. Responses run in simulated mode during Phase 1.
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
            <span className="h-2 w-2 rounded-full bg-emerald-500" />
            <span>
              {stats.pendingTasks} pending • {stats.inProgressTasks} in progress
            </span>
          </div>
        </div>

        <form onSubmit={handleQuickPromptSubmit} className="mt-5">
          <div className="flex flex-col gap-2 rounded-2xl border border-slate-200 bg-slate-50/70 p-2 transition-colors focus-within:border-indigo-400 focus-within:bg-white sm:flex-row sm:items-center dark:border-slate-700 dark:bg-slate-800/60 dark:focus-within:border-indigo-500 dark:focus-within:bg-slate-900">
            <div className="flex min-w-0 flex-1 items-center gap-2.5 px-2.5 py-1">
              <Sparkles className="h-4.5 w-4.5 shrink-0 text-indigo-500" />
              <input
                type="text"
                value={promptInput}
                onChange={(e) => setPromptInput(e.target.value)}
                placeholder="Ask NexusAI to plan your day, break down a task, or outline a roadmap…"
                aria-label="Ask NexusAI"
                className="w-full bg-transparent text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none dark:text-slate-100"
              />
            </div>
            <Button type="submit" size="md" className="rounded-xl px-4">
              <span>Ask AI</span>
              <Send className="h-3.5 w-3.5" />
            </Button>
          </div>
        </form>
      </section>

      {/* Statistics Cards */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Total Tasks"
          value={stats.totalTasks}
          helper={`${stats.pendingTasks} pending • ${stats.inProgressTasks} in progress`}
          icon={<CheckSquare className="h-4.5 w-4.5 text-indigo-600 dark:text-indigo-400" />}
          iconBgClass="bg-indigo-50 dark:bg-indigo-500/15"
          onClick={() => navigate('/tasks')}
        />
        <StatCard
          label="Completed Tasks"
          value={stats.completedTasks}
          helper={`${stats.completionPct}% completion rate`}
          icon={<CheckCircle2 className="h-4.5 w-4.5 text-emerald-600 dark:text-emerald-400" />}
          iconBgClass="bg-emerald-50 dark:bg-emerald-500/15"
          onClick={() => navigate('/tasks')}
        />
        <StatCard
          label="Active AI Agents"
          value={stats.activeAgents}
          helper={`${agents.length} total demo agents available`}
          icon={<Bot className="h-4.5 w-4.5 text-sky-600 dark:text-sky-400" />}
          iconBgClass="bg-sky-50 dark:bg-sky-500/15"
          onClick={() => navigate('/agents')}
        />
        <StatCard
          label="Research Reports"
          value={stats.researchReports}
          helper={`${state.researchReports.filter((r) => r.saved).length} saved in workspace`}
          icon={<BookMarked className="h-4.5 w-4.5 text-violet-600 dark:text-violet-400" />}
          iconBgClass="bg-violet-50 dark:bg-violet-500/15"
          onClick={() => navigate('/research')}
        />
      </section>

      {/* Quick Actions */}
      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[
          {
            label: 'Ask AI',
            desc: 'Start a simulated chat',
            icon: MessageSquareText,
            color: 'text-indigo-600 bg-indigo-50 dark:text-indigo-400 dark:bg-indigo-500/15',
            onClick: () => navigate('/assistant'),
          },
          {
            label: 'Create Task',
            desc: 'Add to your task list',
            icon: Plus,
            color: 'text-emerald-600 bg-emerald-50 dark:text-emerald-400 dark:bg-emerald-500/15',
            onClick: () => setTaskModalOpen(true),
          },
          {
            label: 'Start Research',
            desc: 'Generate a mock brief',
            icon: BookMarked,
            color: 'text-sky-600 bg-sky-50 dark:text-sky-400 dark:bg-sky-500/15',
            onClick: () => navigate('/research'),
          },
          {
            label: 'Explore Agents',
            desc: 'Browse demo specialists',
            icon: Bot,
            color: 'text-violet-600 bg-violet-50 dark:text-violet-400 dark:bg-violet-500/15',
            onClick: () => navigate('/agents'),
          },
        ].map((action) => {
          const Icon = action.icon;
          return (
            <button
              key={action.label}
              type="button"
              onClick={action.onClick}
              className="group flex items-center gap-3 rounded-2xl border border-slate-200/80 bg-white p-4 text-left shadow-xs transition-all duration-150 hover:border-indigo-200 hover:shadow-sm dark:border-slate-800 dark:bg-slate-900 dark:hover:border-indigo-500/40 cursor-pointer"
            >
              <div
                className={cn(
                  'flex h-10 w-10 shrink-0 items-center justify-center rounded-xl transition-transform group-hover:scale-105',
                  action.color
                )}
              >
                <Icon className="h-4.5 w-4.5" />
              </div>
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-slate-900 dark:text-white">
                  {action.label}
                </p>
                <p className="truncate text-xs text-slate-500 dark:text-slate-400">{action.desc}</p>
              </div>
            </button>
          );
        })}
      </section>

      {/* Main Content Grid: Upcoming Tasks & Recent Activity */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        {/* Upcoming Tasks */}
        <section className="rounded-2xl border border-slate-200/80 bg-white shadow-xs xl:col-span-7 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4 dark:border-slate-800">
            <div>
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                Upcoming Tasks
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Click the checkbox to complete a task immediately
              </p>
            </div>
            <Button variant="ghost" size="sm" onClick={() => navigate('/tasks')}>
              View all
              <ArrowRight className="h-3.5 w-3.5" />
            </Button>
          </div>

          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {upcomingTasks.length === 0 ? (
              <div className="px-5 py-10 text-center text-xs text-slate-500 dark:text-slate-400">
                All caught up! No pending tasks remain.
              </div>
            ) : (
              upcomingTasks.map((task) => {
                const overdue = isOverdue(task.dueDate, task.status);
                const p = priorityBadge[task.priority];
                return (
                  <div
                    key={task.id}
                    className="flex items-start gap-3 px-5 py-3.5 transition-colors hover:bg-slate-50/70 dark:hover:bg-slate-800/40"
                  >
                    <button
                      type="button"
                      onClick={() => toggleTaskComplete(task.id)}
                      aria-label={`Mark "${task.title}" complete`}
                      className="mt-0.5 text-slate-400 transition-colors hover:text-indigo-600 dark:hover:text-indigo-400 cursor-pointer"
                    >
                      <Circle className="h-4.5 w-4.5" />
                    </button>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium text-slate-900 dark:text-slate-100">
                        {task.title}
                      </p>
                      <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                        <Badge variant={p.variant}>{p.label}</Badge>
                        <Badge variant={task.status === 'in_progress' ? 'indigo' : 'neutral'}>
                          {statusLabel[task.status]}
                        </Badge>
                        <span
                          className={cn(
                            'inline-flex items-center gap-1',
                            overdue && 'font-medium text-rose-600 dark:text-rose-400'
                          )}
                        >
                          <Calendar className="h-3 w-3" />
                          {overdue ? 'Overdue • ' : ''}
                          {formatShortDate(task.dueDate)}
                        </span>
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </section>

        {/* Recent Activity Summary */}
        <section className="rounded-2xl border border-slate-200/80 bg-white shadow-xs xl:col-span-5 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4 dark:border-slate-800">
            <div>
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                Recent Activity
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Latest chats, tasks, and research briefs
              </p>
            </div>
            <Button variant="ghost" size="sm" onClick={() => navigate('/activity')}>
              Timeline
              <ArrowRight className="h-3.5 w-3.5" />
            </Button>
          </div>

          <div className="space-y-4 p-5">
            {/* Recent conversations */}
            <div>
              <p className="mb-2 text-[11px] font-semibold tracking-wider text-slate-400 uppercase dark:text-slate-500">
                Recent AI Conversations
              </p>
              <div className="space-y-1.5">
                {recentConversations.map((conv) => (
                  <button
                    key={conv.id}
                    type="button"
                    onClick={() => navigate('/assistant')}
                    className="flex w-full items-center gap-2.5 rounded-xl border border-slate-100 bg-slate-50/70 px-3 py-2 text-left transition-colors hover:border-indigo-200 hover:bg-indigo-50/40 dark:border-slate-800 dark:bg-slate-800/50 dark:hover:border-indigo-500/30 cursor-pointer"
                  >
                    <MessageSquareText className="h-4 w-4 shrink-0 text-indigo-500" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-xs font-medium text-slate-800 dark:text-slate-100">
                        {conv.title}
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        {conv.messages.length} messages • {formatRelativeTime(conv.updatedAt)}
                      </p>
                    </div>
                  </button>
                ))}
              </div>
            </div>

            {/* Recent research */}
            <div>
              <p className="mb-2 text-[11px] font-semibold tracking-wider text-slate-400 uppercase dark:text-slate-500">
                Recent Research
              </p>
              <div className="space-y-1.5">
                {recentResearch.map((rep) => (
                  <button
                    key={rep.id}
                    type="button"
                    onClick={() => navigate('/research')}
                    className="flex w-full items-center gap-2.5 rounded-xl border border-slate-100 bg-slate-50/70 px-3 py-2 text-left transition-colors hover:border-indigo-200 hover:bg-indigo-50/40 dark:border-slate-800 dark:bg-slate-800/50 dark:hover:border-indigo-500/30 cursor-pointer"
                  >
                    <BookMarked className="h-4 w-4 shrink-0 text-sky-500" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-xs font-medium text-slate-800 dark:text-slate-100">
                        {rep.topic}
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        Simulated report • {formatRelativeTime(rep.createdAt)}
                      </p>
                    </div>
                  </button>
                ))}
              </div>
            </div>

            {/* Latest events */}
            <div>
              <p className="mb-2 text-[11px] font-semibold tracking-wider text-slate-400 uppercase dark:text-slate-500">
                Task & System Updates
              </p>
              <div className="space-y-2">
                {state.activities
                  .filter((a) => a.type === 'task_completed' || a.type === 'task_created')
                  .slice(0, 3)
                  .map((ev) => (
                    <div key={ev.id} className="flex items-start gap-2.5 text-xs">
                      {ev.type === 'task_completed' ? (
                        <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-500" />
                      ) : (
                        <Activity className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-500" />
                      )}
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-medium text-slate-800 dark:text-slate-200">
                          {ev.title}
                        </p>
                        <p className="inline-flex items-center gap-1 text-[11px] text-slate-500 dark:text-slate-400">
                          <Clock className="h-3 w-3" />
                          {formatRelativeTime(ev.timestamp)}
                        </p>
                      </div>
                    </div>
                  ))}
              </div>
            </div>
          </div>
        </section>
      </div>

      <TaskFormModal
        open={taskModalOpen}
        onClose={() => setTaskModalOpen(false)}
        onSubmit={createTask}
      />
    </div>
  );
}
