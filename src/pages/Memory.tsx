import { useMemo, useState } from 'react';
import { Brain, Pencil, Plus, Search, Trash2 } from 'lucide-react';
import { Badge } from '../components/common/Badge';
import { Button } from '../components/common/Button';
import { ConfirmDialog } from '../components/common/ConfirmDialog';
import { EmptyState } from '../components/common/EmptyState';
import { MockModeBanner } from '../components/common/MockModeBanner';
import { MEMORY_CATEGORIES, MemoryFormModal } from '../components/memory/MemoryFormModal';
import { useNexus } from '../hooks/useNexus';
import type { MemoryCategory, MemoryItem } from '../types';
import { cn } from '../utils/cn';
import { formatRelativeTime } from '../utils/date';

const categoryVariant: Record<MemoryCategory, 'indigo' | 'info' | 'success' | 'warning'> = {
  'Personal Preferences': 'indigo',
  'Learning Goals': 'info',
  Projects: 'success',
  'Work Habits': 'warning',
};

export function Memory() {
  const { state, createMemory, updateMemory, deleteMemory } = useNexus();

  const [activeCategory, setActiveCategory] = useState<'All' | MemoryCategory>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingMemory, setEditingMemory] = useState<MemoryItem | null>(null);
  const [memoryToDelete, setMemoryToDelete] = useState<MemoryItem | null>(null);

  const filteredMemories = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return state.memories
      .filter((m) => (activeCategory === 'All' ? true : m.category === activeCategory))
      .filter((m) => {
        if (!q) return true;
        return (
          m.title.toLowerCase().includes(q) ||
          m.content.toLowerCase().includes(q) ||
          m.tags.some((t) => t.toLowerCase().includes(q))
        );
      });
  }, [state.memories, activeCategory, searchQuery]);

  const handleOpenCreate = () => {
    setEditingMemory(null);
    setModalOpen(true);
  };

  const handleOpenEdit = (memory: MemoryItem) => {
    setEditingMemory(memory);
    setModalOpen(true);
  };

  const handleSubmit = (data: Omit<MemoryItem, 'id' | 'createdAt' | 'updatedAt'>) => {
    if (editingMemory) {
      updateMemory(editingMemory.id, data);
    } else {
      createMemory(data);
    }
  };

  return (
    <div className="space-y-6 pb-8">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-xl font-bold tracking-tight text-slate-900 dark:text-white">
            Memory Bank
          </h2>
          <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">
            Manage personal preferences, learning goals, projects, and habits that guide future AI context.
          </p>
        </div>
        <Button onClick={handleOpenCreate}>
          <Plus className="h-4 w-4" />
          Add Memory
        </Button>
      </div>

      <MockModeBanner
        label="Local Mock Storage"
        description="Memories are saved locally in your browser. Semantic vector retrieval (PostgreSQL + pgvector) will arrive in Phase 2."
      />

      {/* Category Filter Pills */}
      <div className="flex flex-wrap items-center gap-2">
        {(['All', ...MEMORY_CATEGORIES] as Array<'All' | MemoryCategory>).map((cat) => {
          const count =
            cat === 'All'
              ? state.memories.length
              : state.memories.filter((m) => m.category === cat).length;
          const active = activeCategory === cat;
          return (
            <button
              key={cat}
              type="button"
              onClick={() => setActiveCategory(cat)}
              className={cn(
                'inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-medium transition-colors cursor-pointer',
                active
                  ? 'bg-indigo-600 text-white dark:bg-indigo-500'
                  : 'border border-slate-200/80 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800'
              )}
            >
              <span>{cat}</span>
              <span
                className={cn(
                  'rounded-full px-1.5 py-0.5 text-[10px] font-semibold',
                  active
                    ? 'bg-white/20 text-white'
                    : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400'
                )}
              >
                {count}
              </span>
            </button>
          );
        })}
      </div>

      {/* Search */}
      <div className="relative max-w-md">
        <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="Search memories or tags…"
          aria-label="Search memories"
          className="w-full rounded-xl border border-slate-200 bg-white py-2 pr-3.5 pl-10 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
        />
      </div>

      {/* Cards Grid */}
      {filteredMemories.length === 0 ? (
        <EmptyState
          icon={<Brain className="h-6 w-6" />}
          title="No memories found"
          description={
            searchQuery || activeCategory !== 'All'
              ? 'Try another search query or switch category filters.'
              : 'Add your first memory so NexusAI can remember important context.'
          }
          action={
            <Button size="sm" onClick={handleOpenCreate}>
              <Plus className="h-4 w-4" />
              Add Memory
            </Button>
          }
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {filteredMemories.map((memory) => (
            <article
              key={memory.id}
              className="flex flex-col rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs transition-all hover:border-indigo-200 hover:shadow-sm dark:border-slate-800 dark:bg-slate-900 dark:hover:border-indigo-500/40"
            >
              <div className="flex items-start justify-between gap-2">
                <Badge variant={categoryVariant[memory.category]}>{memory.category}</Badge>
                <div className="flex items-center gap-0.5">
                  <button
                    type="button"
                    onClick={() => handleOpenEdit(memory)}
                    aria-label={`Edit memory ${memory.title}`}
                    className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-indigo-600 dark:hover:bg-slate-800 dark:hover:text-indigo-400 cursor-pointer"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setMemoryToDelete(memory)}
                    aria-label={`Delete memory ${memory.title}`}
                    className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-500/15 dark:hover:text-rose-400 cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              <h3 className="mt-3 text-sm font-semibold text-slate-900 dark:text-white">
                {memory.title}
              </h3>
              <p className="mt-1.5 flex-1 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                {memory.content}
              </p>

              <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 dark:border-slate-800">
                <div className="flex flex-wrap gap-1">
                  {memory.tags.slice(0, 3).map((tag) => (
                    <span
                      key={tag}
                      className="rounded-md bg-slate-100 px-2 py-0.5 text-[10px] font-medium text-slate-500 dark:bg-slate-800 dark:text-slate-400"
                    >
                      #{tag}
                    </span>
                  ))}
                </div>
                <span className="text-[11px] text-slate-400">
                  Updated {formatRelativeTime(memory.updatedAt)}
                </span>
              </div>
            </article>
          ))}
        </div>
      )}

      <MemoryFormModal
        open={modalOpen}
        onClose={() => {
          setModalOpen(false);
          setEditingMemory(null);
        }}
        onSubmit={handleSubmit}
        initialMemory={editingMemory}
      />

      <ConfirmDialog
        open={Boolean(memoryToDelete)}
        onClose={() => setMemoryToDelete(null)}
        onConfirm={() => {
          if (memoryToDelete) deleteMemory(memoryToDelete.id);
        }}
        title="Delete memory?"
        description={`Remove "${memoryToDelete?.title ?? ''}" from your NexusAI memory bank?`}
        confirmLabel="Delete memory"
      />
    </div>
  );
}
