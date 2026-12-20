import { Calendar, CheckCircle2, Circle, Pencil, Trash2 } from 'lucide-react';
import type { Task, TaskPriority, TaskStatus } from '../../types';
import { cn } from '../../utils/cn';
import { formatShortDate, isOverdue } from '../../utils/date';
import { Badge } from '../common/Badge';

const priorityMap: Record<TaskPriority, { label: string; variant: 'danger' | 'warning' | 'neutral' }> = {
  high: { label: 'High', variant: 'danger' },
  medium: { label: 'Medium', variant: 'warning' },
  low: { label: 'Low', variant: 'neutral' },
};

const statusMap: Record<TaskStatus, { label: string; variant: 'neutral' | 'indigo' | 'success' }> = {
  pending: { label: 'Pending', variant: 'neutral' },
  in_progress: { label: 'In Progress', variant: 'indigo' },
  completed: { label: 'Completed', variant: 'success' },
};

interface TaskCardProps {
  task: Task;
  onToggleComplete: (id: string) => void;
  onEdit: (task: Task) => void;
  onDelete: (task: Task) => void;
}

export function TaskCard({ task, onToggleComplete, onEdit, onDelete }: TaskCardProps) {
  const completed = task.status === 'completed';
  const overdue = isOverdue(task.dueDate, task.status);
  const p = priorityMap[task.priority];
  const s = statusMap[task.status];

  return (
    <article
      className={cn(
        'group flex flex-col rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs transition-all duration-150 hover:border-indigo-200 hover:shadow-sm dark:border-slate-800 dark:bg-slate-900 dark:hover:border-indigo-500/40',
        completed && 'bg-slate-50/70 dark:bg-slate-900/60'
      )}
    >
      <div className="flex items-start gap-3">
        <button
          type="button"
          onClick={() => onToggleComplete(task.id)}
          aria-label={completed ? `Mark "${task.title}" incomplete` : `Mark "${task.title}" complete`}
          className="mt-0.5 shrink-0 text-slate-400 transition-colors hover:text-indigo-600 dark:hover:text-indigo-400 cursor-pointer"
        >
          {completed ? (
            <CheckCircle2 className="h-5 w-5 text-emerald-500" />
          ) : (
            <Circle className="h-5 w-5" />
          )}
        </button>

        <div className="min-w-0 flex-1">
          <h3
            className={cn(
              'text-sm font-semibold leading-snug text-slate-900 dark:text-slate-100',
              completed && 'text-slate-400 line-through dark:text-slate-500'
            )}
          >
            {task.title}
          </h3>
          {task.description && (
            <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
              {task.description}
            </p>
          )}
        </div>
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-2">
        <Badge variant={p.variant}>{p.label}</Badge>
        <Badge variant={s.variant}>{s.label}</Badge>
        {task.tags?.slice(0, 2).map((tag) => (
          <span
            key={tag}
            className="rounded-md bg-slate-100 px-2 py-0.5 text-[10px] font-medium text-slate-500 dark:bg-slate-800 dark:text-slate-400"
          >
            #{tag}
          </span>
        ))}
      </div>

      <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 dark:border-slate-800">
        <span
          className={cn(
            'inline-flex items-center gap-1.5 text-xs',
            overdue
              ? 'font-medium text-rose-600 dark:text-rose-400'
              : 'text-slate-500 dark:text-slate-400'
          )}
        >
          <Calendar className="h-3.5 w-3.5" />
          {overdue ? 'Overdue • ' : 'Due '}
          {formatShortDate(task.dueDate)}
        </span>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => onEdit(task)}
            title="Edit task"
            aria-label={`Edit "${task.title}"`}
            className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-slate-100 hover:text-indigo-600 dark:hover:bg-slate-800 dark:hover:text-indigo-400 cursor-pointer"
          >
            <Pencil className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => onDelete(task)}
            title="Delete task"
            aria-label={`Delete "${task.title}"`}
            className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-500/15 dark:hover:text-rose-400 cursor-pointer"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    </article>
  );
}
