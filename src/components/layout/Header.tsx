import { FlaskConical, Menu, Moon, Search, Sun } from 'lucide-react';
import { useLocation } from 'react-router-dom';
import { useNexus } from '../../hooks/useNexus';

const ROUTE_META: Record<string, { title: string; subtitle: string }> = {
  '/': {
    title: 'Dashboard',
    subtitle: 'Overview of your workspace, tasks, and agents',
  },
  '/assistant': {
    title: 'AI Assistant',
    subtitle: 'Interactive simulated conversation workspace',
  },
  '/tasks': {
    title: 'My Tasks',
    subtitle: 'Manage priorities, progress, and due dates',
  },
  '/agents': {
    title: 'AI Agents',
    subtitle: 'Specialized demo agents ready for Phase 2 workflows',
  },
  '/research': {
    title: 'Research Workspace',
    subtitle: 'Structured topic briefings with simulated sources',
  },
  '/memory': {
    title: 'Memory',
    subtitle: 'Curated preferences, goals, projects, and habits',
  },
  '/activity': {
    title: 'Activity History',
    subtitle: 'Chronological timeline of your NexusAI actions',
  },
  '/settings': {
    title: 'Settings',
    subtitle: 'Profile, appearance, notifications, and AI preferences',
  },
};

interface HeaderProps {
  onOpenMobileMenu: () => void;
}

export function Header({ onOpenMobileMenu }: HeaderProps) {
  const { pathname } = useLocation();
  const { state, toggleTheme, setCommandSearchOpen } = useNexus();
  const meta = ROUTE_META[pathname] ?? { title: 'NexusAI', subtitle: 'Personal AI Agent Platform' };
  const isDark = state.settings.theme === 'dark';

  return (
    <header className="sticky top-0 z-20 flex h-16 shrink-0 items-center justify-between gap-4 border-b border-slate-200/80 bg-white/90 px-4 backdrop-blur-md sm:px-6 dark:border-slate-800 dark:bg-slate-900/85">
      <div className="flex min-w-0 items-center gap-3">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          aria-label="Open navigation menu"
          className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-slate-200 text-slate-600 transition-colors hover:bg-slate-100 lg:hidden dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800 cursor-pointer"
        >
          <Menu className="h-4 w-4" />
        </button>
        <div className="min-w-0">
          <h1 className="truncate text-[16px] font-semibold tracking-tight text-slate-900 dark:text-slate-100">
            {meta.title}
          </h1>
          <p className="hidden truncate text-xs text-slate-500 sm:block dark:text-slate-400">
            {meta.subtitle}
          </p>
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-2">
        <span
          className="hidden items-center gap-1.5 rounded-full border border-indigo-200/70 bg-indigo-50 px-2.5 py-1 text-[11px] font-medium text-indigo-700 md:inline-flex dark:border-indigo-500/30 dark:bg-indigo-500/10 dark:text-indigo-300"
          title="Phase 1 uses local mock data and simulated AI responses"
        >
          <FlaskConical className="h-3 w-3" />
          Demo Mode
        </span>

        <button
          type="button"
          onClick={() => setCommandSearchOpen(true)}
          aria-label="Search workspace"
          className="inline-flex h-9 items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-2.5 text-xs text-slate-500 transition-colors hover:border-slate-300 hover:text-slate-800 dark:border-slate-700 dark:bg-slate-800/70 dark:text-slate-400 dark:hover:border-slate-600 dark:hover:text-slate-200 cursor-pointer"
        >
          <Search className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">Search</span>
        </button>

        <button
          type="button"
          onClick={toggleTheme}
          aria-label={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
          title={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
          className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700 cursor-pointer"
        >
          {isDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
        </button>
      </div>
    </header>
  );
}
