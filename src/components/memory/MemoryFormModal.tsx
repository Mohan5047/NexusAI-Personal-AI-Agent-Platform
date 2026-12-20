import { useEffect, useState } from 'react';
import type { MemoryCategory, MemoryItem } from '../../types';
import { Button } from '../common/Button';
import { Modal } from '../common/Modal';

export const MEMORY_CATEGORIES: MemoryCategory[] = [
  'Personal Preferences',
  'Learning Goals',
  'Projects',
  'Work Habits',
];

interface MemoryFormModalProps {
  open: boolean;
  onClose: () => void;
  onSubmit: (data: Omit<MemoryItem, 'id' | 'createdAt' | 'updatedAt'>) => void;
  initialMemory?: MemoryItem | null;
}

export function MemoryFormModal({
  open,
  onClose,
  onSubmit,
  initialMemory,
}: MemoryFormModalProps) {
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [category, setCategory] = useState<MemoryCategory>('Personal Preferences');
  const [tagsInput, setTagsInput] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    if (initialMemory) {
      setTitle(initialMemory.title);
      setContent(initialMemory.content);
      setCategory(initialMemory.category);
      setTagsInput(initialMemory.tags.join(', '));
    } else {
      setTitle('');
      setContent('');
      setCategory('Personal Preferences');
      setTagsInput('');
    }
    setError('');
  }, [open, initialMemory]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !content.trim()) {
      setError('Both title and memory content are required.');
      return;
    }
    const tags = tagsInput
      .split(',')
      .map((t) => t.trim().toLowerCase())
      .filter(Boolean);

    onSubmit({
      title: title.trim(),
      content: content.trim(),
      category,
      tags,
    });
    onClose();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={initialMemory ? 'Edit Memory' : 'Add Memory'}
      description="Store preferences, goals, or project notes in your local NexusAI memory bank."
      size="md"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label
            htmlFor="memory-title"
            className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300"
          >
            Title <span className="text-rose-500">*</span>
          </label>
          <input
            id="memory-title"
            type="text"
            autoFocus
            value={title}
            onChange={(e) => {
              setTitle(e.target.value);
              if (error) setError('');
            }}
            placeholder="e.g., Preferred Backend Stack"
            className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-800/80 dark:text-slate-100"
          />
        </div>

        <div>
          <label
            htmlFor="memory-category"
            className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300"
          >
            Category
          </label>
          <select
            id="memory-category"
            value={category}
            onChange={(e) => setCategory(e.target.value as MemoryCategory)}
            className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-800/80 dark:text-slate-100"
          >
            {MEMORY_CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label
            htmlFor="memory-content"
            className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300"
          >
            Details <span className="text-rose-500">*</span>
          </label>
          <textarea
            id="memory-content"
            rows={4}
            value={content}
            onChange={(e) => {
              setContent(e.target.value);
              if (error) setError('');
            }}
            placeholder="What should NexusAI remember for future context?"
            className="w-full resize-none rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-800/80 dark:text-slate-100"
          />
        </div>

        <div>
          <label
            htmlFor="memory-tags"
            className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300"
          >
            Tags <span className="text-slate-400">(comma-separated)</span>
          </label>
          <input
            id="memory-tags"
            type="text"
            value={tagsInput}
            onChange={(e) => setTagsInput(e.target.value)}
            placeholder="e.g., python, workflow, preference"
            className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-800/80 dark:text-slate-100"
          />
        </div>

        {error && <p className="text-xs text-rose-600 dark:text-rose-400">{error}</p>}

        <div className="flex items-center justify-end gap-2.5 border-t border-slate-100 pt-4 dark:border-slate-800">
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit">{initialMemory ? 'Save Changes' : 'Add Memory'}</Button>
        </div>
      </form>
    </Modal>
  );
}
