import { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowRight,
  BookMarked,
  Bot,
  Brain,
  CheckSquare,
  MessageSquareText,
  Search,
  X,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useNexus } from '../../hooks/useNexus';
import { NAV_ITEMS } from './Sidebar';

interface SearchResult {
  id: string;
  group: string;
  title: string;
  subtitle: string;
  icon: typeof Search;
  onSelect: () => void;
}

export function GlobalSearchModal() {
  const {
    state,
    agents,
    commandSearchOpen,
    setCommandSearchOpen,
    selectConversation,
  } = useNexus();
  const [query, setQuery] = useState('');
  const navigate = useNavigate();

  useEffect(() => {
    if (!commandSearchOpen) {
      setQuery('');
      return;
    }
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setCommandSearchOpen(false);
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [commandSearchOpen, setCommandSearchOpen]);

  const results = useMemo<SearchResult[]>(() => {
    const q = query.trim().toLowerCase();
    const list: SearchResult[] = [];

    const closeAndGo = (path: string) => {
      setCommandSearchOpen(false);
      navigate(path);
    };

    NAV_ITEMS.forEach((item) => {
      if (!q || item.label.toLowerCase().includes(q)) {
        list.push({
          id: `nav-${item.to}`,
          group: 'Pages',
          title: item.label,
          subtitle: `Go to ${item.label}`,
          icon: item.icon,
          onSelect: () => closeAndGo(item.to),
        });
      }
    });

    if (q) {
      state.tasks.forEach((task) => {
        if (
          task.title.toLowerCase().includes(q) ||
          task.description.toLowerCase().includes(q)
        ) {
          list.push({
            id: `task-${task.id}`,
            group: 'Tasks',
            title: task.title,
            subtitle: `${task.priority} priority • ${task.status.replace('_', ' ')}`,
            icon: CheckSquare,
            onSelect: () => closeAndGo('/tasks'),
          });
        }
      });

      agents.forEach((agent) => {
        if (
          agent.name.toLowerCase().includes(q) ||
          agent.description.toLowerCase().includes(q)
        ) {
          list.push({
            id: `agent-${agent.id}`,
            group: 'AI Agents',
            title: agent.name,
            subtitle: agent.role,
            icon: Bot,
            onSelect: () => closeAndGo('/agents'),
          });
        }
      });

      state.memories.forEach((mem) => {
        if (
          mem.title.toLowerCase().includes(q) ||
          mem.content.toLowerCase().includes(q) ||
          mem.category.toLowerCase().includes(q)
        ) {
          list.push({
            id: `mem-${mem.id}`,
            group: 'Memory',
            title: mem.title,
            subtitle: mem.category,
            icon: Brain,
            onSelect: () => closeAndGo('/memory'),
          });
        }
      });

      state.researchReports.forEach((rep) => {
        if (rep.topic.toLowerCase().includes(q) || rep.summary.toLowerCase().includes(q)) {
          list.push({
            id: `res-${rep.id}`,
            group: 'Research',
            title: rep.topic,
            subtitle: 'Simulated report',
            icon: BookMarked,
            onSelect: () => closeAndGo('/research'),
          });
        }
      });

      state.conversations.forEach((conv) => {
        if (conv.title.toLowerCase().includes(q)) {
          list.push({
            id: `conv-${conv.id}`,
            group: 'Conversations',
            title: conv.title,
            subtitle: `${conv.messages.length} messages`,
            icon: MessageSquareText,
            onSelect: () => {
              selectConversation(conv.id);
              closeAndGo('/assistant');
            },
          });
        }
      });
    }

    return list.slice(0, 14);
  }, [query, state, agents, navigate, selectConversation, setCommandSearchOpen]);

  return (
    <AnimatePresence>
      {commandSearchOpen && (
        <div
          className="fixed inset-0 z-50 flex items-start justify-center px-4 pt-[12vh]"
          role="dialog"
          aria-modal="true"
          aria-label="Workspace search"
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.15 }}
            className="fixed inset-0 bg-slate-900/45 backdrop-blur-[2px]"
            onClick={() => setCommandSearchOpen(false)}
          />
          <motion.div
            initial={{ opacity: 0, scale: 0.97, y: -8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: -8 }}
            transition={{ duration: 0.16 }}
            className="relative z-10 w-full max-w-xl overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-700 dark:bg-slate-900"
          >
            <div className="flex items-center gap-3 border-b border-slate-100 px-4 py-3 dark:border-slate-800">
              <Search className="h-4 w-4 shrink-0 text-slate-400" />
              <input
                type="text"
                autoFocus
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search pages, tasks, agents, research, or memories…"
                className="w-full bg-transparent text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none dark:text-slate-100"
              />
              <button
                type="button"
                onClick={() => setCommandSearchOpen(false)}
                aria-label="Close search"
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="max-h-[55vh] overflow-y-auto p-2">
              {results.length === 0 ? (
                <div className="py-10 text-center text-xs text-slate-500 dark:text-slate-400">
                  No results found for "{query}".
                </div>
              ) : (
                <div className="space-y-0.5">
                  {results.map((item) => {
                    const Icon = item.icon;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={item.onSelect}
                        className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left transition-colors hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                      >
                        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                          <Icon className="h-4 w-4" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-medium text-slate-900 dark:text-slate-100">
                            {item.title}
                          </p>
                          <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                            {item.group} • {item.subtitle}
                          </p>
                        </div>
                        <ArrowRight className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
