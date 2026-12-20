import { useMemo, useState } from 'react';
import {
  Activity as ActivityIcon,
  ArrowUpRight,
  BookMarked,
  Bot,
  CheckCircle2,
  MessageSquareText,
  PlusCircle,
  Search,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { Badge } from '../components/common/Badge';
import { EmptyState } from '../components/common/EmptyState';
import { useNexus } from '../hooks/useNexus';
import type { ActivityEvent, ActivityType } from '../types';
import { cn } from '../utils/cn';
import {
  formatDateGroup,
  formatTime,
  isWithinDateFilter,
} from '../utils/date';

const TYPE_META: Record<
  ActivityType,
  {
    label: string;
    icon: typeof ActivityIcon;
    iconClass: string;
    badgeVariant: 'indigo' | 'warning' | 'success' | 'info' | 'neutral';
  }
> = {
  conversation: {
    label: 'Conversation',
    icon: MessageSquareText,
    iconClass: 'bg-indigo-50 text-indigo-600 dark:bg-indigo-500/15 dark:text-indigo-400',
    badgeVariant: 'indigo',
  },
  task_created: {
    label: 'Task Created',
    icon: PlusCircle,
    iconClass: 'bg-amber-50 text-amber-600 dark:bg-amber-500/15 dark:text-amber-400',
    badgeVariant: 'warning',
  },
  task_completed: {
    label: 'Task Completed',
    icon: CheckCircle2,
    iconClass: 'bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-400',
    badgeVariant: 'success',
  },
  agent_activity: {
    label: 'Agent Activity',
    icon: Bot,
    iconClass: 'bg-violet-50 text-violet-600 dark:bg-violet-500/15 dark:text-violet-400',
    badgeVariant: 'neutral',
  },
  research_session: {
    label: 'Research Session',
    icon: BookMarked,
    iconClass: 'bg-sky-50 text-sky-600 dark:bg-sky-500/15 dark:text-sky-400',
    badgeVariant: 'info',
  },
};

export function Activity() {
  const { state } = useNexus();
  const navigate = useNavigate();

  const [typeFilter, setTypeFilter] = useState<'all' | ActivityType>('all');
  const [dateFilter, setDateFilter] = useState<'all' | 'today' | 'week' | 'month'>('all');
  const [searchQuery, setSearchQuery] = useState('');

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return state.activities
      .filter((ev) => (typeFilter === 'all' ? true : ev.type === typeFilter))
      .filter((ev) => isWithinDateFilter(ev.timestamp, dateFilter))
      .filter((ev) => {
        if (!q) return true;
        return (
          ev.title.toLowerCase().includes(q) ||
          ev.description.toLowerCase().includes(q)
        );
      });
  }, [state.activities, typeFilter, dateFilter, searchQuery]);

  const grouped = useMemo(() => {
    const map = new Map<string, ActivityEvent[]>();
    filtered.forEach((ev) => {
      const group = formatDateGroup(ev.timestamp);
      const list = map.get(group) ?? [];
      list.push(ev);
      map.set(group, list);
    });
    return Array.from(map.entries());
  }, [filtered]);

  return (
    <div className="space-y-6 pb-8">
      <div>
        <h2 className="text-xl font-bold tracking-tight text-slate-900 dark:text-white">
          Activity History
        </h2>
        <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">
          Live chronological log of your conversations, task updates, agent previews, and research sessions.
        </p>
      </div>

      {/* Filters */}
      <div className="flex flex-col gap-3 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative flex-1 sm:max-w-sm">
            <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search activity log…"
              aria-label="Search activity"
              className="w-full rounded-xl border border-slate-200 bg-slate-50/70 py-2 pr-3.5 pl-10 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800/70 dark:text-slate-100"
            />
          </div>

          <select
            aria-label="Filter by date range"
            value={dateFilter}
            onChange={(e) =>
              setDateFilter(e.target.value as 'all' | 'today' | 'week' | 'month')
            }
            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
          >
            <option value="all">All Time</option>
            <option value="today">Today</option>
            <option value="week">Last 7 Days</option>
            <option value="month">Last 30 Days</option>
          </select>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setTypeFilter('all')}
            className={cn(
              'rounded-lg px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer',
              typeFilter === 'all'
                ? 'bg-indigo-600 text-white dark:bg-indigo-500'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700'
            )}
          >
            All Activity ({state.activities.length})
          </button>
          {(Object.keys(TYPE_META) as ActivityType[]).map((key) => {
            const meta = TYPE_META[key];
            const active = typeFilter === key;
            return (
              <button
                key={key}
                type="button"
                onClick={() => setTypeFilter(key)}
                className={cn(
                  'rounded-lg px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer',
                  active
                    ? 'bg-indigo-600 text-white dark:bg-indigo-500'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700'
                )}
              >
                {meta.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Timeline */}
      {grouped.length === 0 ? (
        <EmptyState
          icon={<ActivityIcon className="h-6 w-6" />}
          title="No matching activity"
          description="Try widening your date filter or clearing the search query."
        />
      ) : (
        <div className="space-y-6">
          {grouped.map(([groupLabel, events]) => (
            <section key={groupLabel}>
              <h3 className="mb-3 text-xs font-semibold tracking-wider text-slate-400 uppercase dark:text-slate-500">
                {groupLabel}
              </h3>
              <div className="divide-y divide-slate-100 rounded-2xl border border-slate-200/80 bg-white shadow-xs dark:divide-slate-800 dark:border-slate-800 dark:bg-slate-900">
                {events.map((ev) => {
                  const meta = TYPE_META[ev.type];
                  const Icon = meta.icon;
                  return (
                    <div
                      key={ev.id}
                      className="flex items-start gap-3.5 p-4 transition-colors hover:bg-slate-50/70 dark:hover:bg-slate-800/40"
                    >
                      <div
                        className={cn(
                          'flex h-9 w-9 shrink-0 items-center justify-center rounded-xl',
                          meta.iconClass
                        )}
                      >
                        <Icon className="h-4.5 w-4.5" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                            {ev.title}
                          </p>
                          <Badge variant={meta.badgeVariant}>{meta.label}</Badge>
                        </div>
                        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                          {ev.description}
                        </p>
                      </div>
                      <div className="flex shrink-0 flex-col items-end gap-1.5">
                        <span className="text-[11px] text-slate-400">
                          {formatTime(ev.timestamp)}
                        </span>
                        {ev.route && (
                          <button
                            type="button"
                            onClick={() => navigate(ev.route!)}
                            className="inline-flex items-center gap-0.5 text-[11px] font-medium text-indigo-600 hover:underline dark:text-indigo-400 cursor-pointer"
                          >
                            Open
                            <ArrowUpRight className="h-3 w-3" />
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
