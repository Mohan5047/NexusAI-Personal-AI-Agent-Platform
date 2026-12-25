import {
  Activity,
  Bot,
  Brain,
  CheckSquare,
  LayoutDashboard,
  LogOut,
  MessageSquareText,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  Search,
  Settings,
  Sparkles,
  X,
  BookMarked,
} from 'lucide-react';
import { NavLink, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { useAuth } from '../../hooks/useAuth';
import { useNexus } from '../../hooks/useNexus';
import { cn } from '../../utils/cn';

export interface NavItem {
  label: string;
  to: string;
  icon: typeof LayoutDashboard;
}

export const NAV_ITEMS: NavItem[] = [
  { label: 'Dashboard', to: '/', icon: LayoutDashboard },
  { label: 'AI Assistant', to: '/assistant', icon: MessageSquareText },
  { label: 'My Tasks', to: '/tasks', icon: CheckSquare },
  { label: 'AI Agents', to: '/agents', icon: Bot },
  { label: 'Research Workspace', to: '/research', icon: BookMarked },
  { label: 'Memory', to: '/memory', icon: Brain },
  { label: 'Activity History', to: '/activity', icon: Activity },
  { label: 'Settings', to: '/settings', icon: Settings },
];

interface SidebarProps {
  collapsed: boolean;
  onToggleCollapse: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

function NexusLogo({ collapsed }: { collapsed: boolean }) {
  return (
    <div className="flex items-center gap-2.5 overflow-hidden">
      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-indigo-600 text-white shadow-sm">
        <Sparkles className="h-[18px] w-[18px]" />
      </div>
      {!collapsed && (
        <div className="min-w-0 leading-tight">
          <div className="flex items-center gap-1.5">
            <span className="truncate text-[15px] font-bold tracking-tight text-slate-900 dark:text-white">
              NexusAI
            </span>
            <span className="rounded bg-indigo-50 px-1.5 py-0.5 text-[9px] font-semibold tracking-wide text-indigo-600 uppercase dark:bg-indigo-500/20 dark:text-indigo-300">
              v0.1
            </span>
          </div>
          <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">
            Personal Agent OS
          </p>
        </div>
      )}
    </div>
  );
}

function SidebarContent({
  collapsed,
  onToggleCollapse,
  onCloseMobile,
  isMobile = false,
}: {
  collapsed: boolean;
  onToggleCollapse?: () => void;
  onCloseMobile?: () => void;
  isMobile?: boolean;
}) {
  const navigate = useNavigate();
  const { state, createConversation, setCommandSearchOpen } = useNexus();
  const { logout } = useAuth();
  const { profile } = state.settings;
  const effectiveCollapsed = isMobile ? false : collapsed;

  const handleNewChat = () => {
    createConversation();
    navigate('/assistant');
    onCloseMobile?.();
  };

  const handleOpenSearch = () => {
    setCommandSearchOpen(true);
    onCloseMobile?.();
  };

  return (
    <div className="flex h-full flex-col bg-white dark:bg-slate-900">
      {/* Top logo row */}
      <div
        className={cn(
          'flex h-16 shrink-0 items-center border-b border-slate-200/80 dark:border-slate-800',
          effectiveCollapsed ? 'justify-center px-2' : 'justify-between px-4'
        )}
      >
        <NexusLogo collapsed={effectiveCollapsed} />
        {isMobile ? (
          <button
            type="button"
            onClick={onCloseMobile}
            aria-label="Close navigation menu"
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:hover:bg-slate-800 dark:hover:text-white cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        ) : (
          !effectiveCollapsed && (
            <button
              type="button"
              onClick={onToggleCollapse}
              title="Collapse sidebar"
              aria-label="Collapse sidebar"
              className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200 cursor-pointer"
            >
              <PanelLeftClose className="h-4 w-4" />
            </button>
          )
        )}
      </div>

      {/* Actions: New Chat & Search */}
      <div className={cn('space-y-2 pt-3', effectiveCollapsed ? 'px-2' : 'px-3')}>
        {effectiveCollapsed && !isMobile && (
          <button
            type="button"
            onClick={onToggleCollapse}
            title="Expand sidebar"
            aria-label="Expand sidebar"
            className="flex h-9 w-full items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200 cursor-pointer"
          >
            <PanelLeftOpen className="h-4 w-4" />
          </button>
        )}

        <button
          type="button"
          onClick={handleNewChat}
          title={effectiveCollapsed ? 'New Chat' : undefined}
          className={cn(
            'flex h-10 w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 text-sm font-medium text-white transition-colors hover:bg-indigo-700 dark:bg-indigo-500 dark:hover:bg-indigo-600 cursor-pointer',
            effectiveCollapsed ? 'px-0' : 'px-3'
          )}
        >
          <Plus className="h-4 w-4 shrink-0" />
          {!effectiveCollapsed && <span>New Chat</span>}
        </button>

        <button
          type="button"
          onClick={handleOpenSearch}
          title={effectiveCollapsed ? 'Search (Ctrl+K)' : undefined}
          className={cn(
            'flex h-9 w-full items-center rounded-xl border border-slate-200 bg-slate-50 text-xs text-slate-500 transition-colors hover:border-slate-300 hover:text-slate-700 dark:border-slate-700/80 dark:bg-slate-800/70 dark:text-slate-400 dark:hover:border-slate-600 dark:hover:text-slate-200 cursor-pointer',
            effectiveCollapsed ? 'justify-center px-0' : 'justify-between px-3'
          )}
        >
          <span className="flex items-center gap-2">
            <Search className="h-3.5 w-3.5 shrink-0" />
            {!effectiveCollapsed && <span>Search workspace…</span>}
          </span>
          {!effectiveCollapsed && (
            <kbd className="rounded border border-slate-200 bg-white px-1.5 py-0.5 text-[10px] font-medium text-slate-400 dark:border-slate-600 dark:bg-slate-900">
              ⌘K
            </kbd>
          )}
        </button>
      </div>

      {/* Navigation */}
      <nav
        aria-label="Primary navigation"
        className={cn('mt-4 flex-1 space-y-1 overflow-y-auto', effectiveCollapsed ? 'px-2' : 'px-3')}
      >
        {!effectiveCollapsed && (
          <p className="px-2.5 pb-1 text-[10px] font-semibold tracking-wider text-slate-400 uppercase dark:text-slate-500">
            Workspace
          </p>
        )}
        {NAV_ITEMS.map(({ label, to, icon: Icon }) => (
          <NavLink
            key={to}
            to={to}
            end={to === '/'}
            onClick={() => onCloseMobile?.()}
            title={effectiveCollapsed ? label : undefined}
            className={({ isActive }) =>
              cn(
                'group flex h-9.5 items-center rounded-xl text-[13px] font-medium transition-all duration-150',
                effectiveCollapsed ? 'justify-center px-0' : 'gap-2.5 px-2.5',
                isActive
                  ? 'bg-indigo-50 text-indigo-700 dark:bg-indigo-500/15 dark:text-indigo-300'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800/70 dark:hover:text-slate-100'
              )
            }
          >
            {({ isActive }) => (
              <>
                <Icon
                  className={cn(
                    'h-[18px] w-[18px] shrink-0 transition-colors',
                    isActive
                      ? 'text-indigo-600 dark:text-indigo-400'
                      : 'text-slate-400 group-hover:text-slate-600 dark:text-slate-500 dark:group-hover:text-slate-300'
                  )}
                />
                {!effectiveCollapsed && <span className="truncate">{label}</span>}
              </>
            )}
          </NavLink>
        ))}
      </nav>

      {/* Bottom user profile */}
      <div
        className={cn(
          'shrink-0 space-y-1.5 border-t border-slate-200/80 p-3 dark:border-slate-800',
          effectiveCollapsed && 'px-2'
        )}
      >
        <button
          type="button"
          onClick={() => {
            navigate('/settings');
            onCloseMobile?.();
          }}
          title={effectiveCollapsed ? profile.name : 'Open profile & settings'}
          className={cn(
            'flex w-full items-center rounded-xl p-2 text-left transition-colors hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer',
            effectiveCollapsed ? 'justify-center' : 'gap-2.5'
          )}
        >
          <div className="flex h-8.5 w-8.5 shrink-0 items-center justify-center rounded-full bg-indigo-100 text-xs font-semibold text-indigo-700 dark:bg-indigo-500/20 dark:text-indigo-300">
            {profile.initials || 'NU'}
          </div>
          {!effectiveCollapsed && (
            <div className="min-w-0 flex-1 leading-tight">
              <p className="truncate text-xs font-semibold text-slate-900 dark:text-slate-100">
                {profile.name}
              </p>
              <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                {profile.role}
              </p>
            </div>
          )}
        </button>

        <button
          type="button"
          onClick={() => {
            void logout().then(() => navigate('/login', { replace: true }));
            onCloseMobile?.();
          }}
          title="Sign out"
          aria-label="Sign out"
          className={cn(
            'flex h-9 w-full items-center rounded-xl text-xs font-medium text-slate-500 transition-colors hover:bg-rose-50 hover:text-rose-600 dark:text-slate-400 dark:hover:bg-rose-500/10 dark:hover:text-rose-400 cursor-pointer',
            effectiveCollapsed ? 'justify-center px-0' : 'gap-2 px-2.5'
          )}
        >
          <LogOut className="h-4 w-4 shrink-0" />
          {!effectiveCollapsed && <span>Sign Out</span>}
        </button>
      </div>
    </div>
  );
}

export function Sidebar({
  collapsed,
  onToggleCollapse,
  mobileOpen,
  onCloseMobile,
}: SidebarProps) {
  return (
    <>
      {/* Desktop rail */}
      <aside
        className={cn(
          'hidden h-screen shrink-0 border-r border-slate-200/80 transition-[width] duration-200 ease-in-out lg:block dark:border-slate-800',
          collapsed ? 'w-[72px]' : 'w-[252px]'
        )}
      >
        <SidebarContent collapsed={collapsed} onToggleCollapse={onToggleCollapse} />
      </aside>

      {/* Mobile slide-over drawer */}
      <AnimatePresence>
        {mobileOpen && (
          <div className="fixed inset-0 z-40 flex lg:hidden">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.18 }}
              className="fixed inset-0 bg-slate-900/45 backdrop-blur-[2px]"
              onClick={onCloseMobile}
            />
            <motion.aside
              initial={{ x: -272 }}
              animate={{ x: 0 }}
              exit={{ x: -272 }}
              transition={{ duration: 0.22, ease: 'easeOut' }}
              className="relative z-10 h-full w-[264px] border-r border-slate-200 shadow-2xl dark:border-slate-800"
            >
              <SidebarContent
                collapsed={false}
                isMobile
                onCloseMobile={onCloseMobile}
              />
            </motion.aside>
          </div>
        )}
      </AnimatePresence>
    </>
  );
}
