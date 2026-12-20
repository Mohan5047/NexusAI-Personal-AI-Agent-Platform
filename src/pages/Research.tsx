import { useMemo, useState } from 'react';
import {
  Bookmark,
  BookMarked,
  Clock,
  Loader2,
  Search,
  Sparkles,
} from 'lucide-react';
import { Button } from '../components/common/Button';
import { ConfirmDialog } from '../components/common/ConfirmDialog';
import { EmptyState } from '../components/common/EmptyState';
import { MockModeBanner } from '../components/common/MockModeBanner';
import { ResearchReportPreview } from '../components/research/ResearchReportPreview';
import { useNexus } from '../hooks/useNexus';
import type { ResearchReport } from '../types';
import { cn } from '../utils/cn';
import { formatRelativeTime } from '../utils/date';

const STARTER_TOPICS = [
  'RAG Evaluation Metrics & Benchmarks',
  'FastAPI Async Best Practices for AI Backends',
  'Human-in-the-Loop Agent Safety Patterns',
  'PostgreSQL pgvector Indexing Tradeoffs',
];

export function Research() {
  const {
    state,
    isGeneratingResearch,
    runResearchTopic,
    toggleSaveReport,
    deleteReport,
  } = useNexus();

  const [topicInput, setTopicInput] = useState('');
  const [historyFilter, setHistoryFilter] = useState<'all' | 'saved'>('all');
  const [selectedReportId, setSelectedReportId] = useState<string | null>(
    state.researchReports[0]?.id ?? null
  );
  const [reportToDelete, setReportToDelete] = useState<ResearchReport | null>(null);

  const visibleReports = useMemo(() => {
    if (historyFilter === 'saved') return state.researchReports.filter((r) => r.saved);
    return state.researchReports;
  }, [state.researchReports, historyFilter]);

  const activeReport = useMemo(() => {
    return (
      state.researchReports.find((r) => r.id === selectedReportId) ??
      visibleReports[0] ??
      null
    );
  }, [state.researchReports, visibleReports, selectedReportId]);

  const handleResearchSubmit = async (e?: React.FormEvent, presetTopic?: string) => {
    e?.preventDefault();
    const target = (presetTopic ?? topicInput).trim();
    if (!target || isGeneratingResearch) return;
    setTopicInput('');
    const created = await runResearchTopic(target);
    setSelectedReportId(created.id);
    setHistoryFilter('all');
  };

  return (
    <div className="space-y-6 pb-8">
      <div>
        <h2 className="text-xl font-bold tracking-tight text-slate-900 dark:text-white">
          Research Workspace
        </h2>
        <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">
          Generate structured topic briefs, review key findings, and bookmark reports for later reference.
        </p>
      </div>

      <MockModeBanner
        label="Simulated Research"
        description="Research reports and sources are generated locally with mock data. Live web search and verified citations will be integrated in Phase 2."
      />

      {/* Research Input Card */}
      <section className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <form onSubmit={(e) => void handleResearchSubmit(e)} className="flex flex-col gap-3 sm:flex-row">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={topicInput}
              onChange={(e) => setTopicInput(e.target.value)}
              placeholder="Enter a research topic (e.g., Agentic memory architectures)…"
              aria-label="Research topic"
              className="w-full rounded-xl border border-slate-200 bg-slate-50/70 py-2.5 pr-4 pl-10 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800/70 dark:text-slate-100 dark:focus:bg-slate-900"
            />
          </div>
          <Button
            type="submit"
            disabled={!topicInput.trim() || isGeneratingResearch}
            size="lg"
            className="rounded-xl px-5"
          >
            {isGeneratingResearch ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Generating…
              </>
            ) : (
              <>
                <Sparkles className="h-4 w-4" />
                Run Research
              </>
            )}
          </Button>
        </form>

        {/* Suggested Topic Cards */}
        <div className="mt-4">
          <p className="mb-2 text-[11px] font-semibold tracking-wider text-slate-400 uppercase dark:text-slate-500">
            Suggested Topics
          </p>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
            {STARTER_TOPICS.map((topic) => (
              <button
                key={topic}
                type="button"
                disabled={isGeneratingResearch}
                onClick={() => void handleResearchSubmit(undefined, topic)}
                className="rounded-xl border border-slate-200/80 bg-slate-50/70 px-3 py-2.5 text-left text-xs font-medium text-slate-700 transition-colors hover:border-indigo-300 hover:bg-indigo-50/60 hover:text-indigo-700 disabled:opacity-50 dark:border-slate-800 dark:bg-slate-800/50 dark:text-slate-300 dark:hover:border-indigo-500/40 dark:hover:bg-indigo-500/10 cursor-pointer"
              >
                {topic}
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Main Layout: History + Preview */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        {/* Research History */}
        <aside className="space-y-3 xl:col-span-4">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-semibold tracking-wider text-slate-500 uppercase dark:text-slate-400">
              Research History ({visibleReports.length})
            </h3>
            <div className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5 text-[11px] dark:border-slate-700 dark:bg-slate-900">
              <button
                type="button"
                onClick={() => setHistoryFilter('all')}
                className={cn(
                  'rounded-md px-2.5 py-1 font-medium transition-colors cursor-pointer',
                  historyFilter === 'all'
                    ? 'bg-indigo-50 text-indigo-700 dark:bg-indigo-500/20 dark:text-indigo-300'
                    : 'text-slate-500 dark:text-slate-400'
                )}
              >
                All
              </button>
              <button
                type="button"
                onClick={() => setHistoryFilter('saved')}
                className={cn(
                  'rounded-md px-2.5 py-1 font-medium transition-colors cursor-pointer',
                  historyFilter === 'saved'
                    ? 'bg-indigo-50 text-indigo-700 dark:bg-indigo-500/20 dark:text-indigo-300'
                    : 'text-slate-500 dark:text-slate-400'
                )}
              >
                Saved
              </button>
            </div>
          </div>

          {visibleReports.length === 0 ? (
            <EmptyState
              icon={<BookMarked className="h-5 w-5" />}
              title="No reports here yet"
              description={
                historyFilter === 'saved'
                  ? 'Bookmark a research report to keep it handy in your saved list.'
                  : 'Enter a topic above to generate your first simulated brief.'
              }
              className="py-8"
            />
          ) : (
            <div className="space-y-2.5">
              {visibleReports.map((report) => {
                const isSelected = report.id === activeReport?.id;
                return (
                  <button
                    key={report.id}
                    type="button"
                    onClick={() => setSelectedReportId(report.id)}
                    className={cn(
                      'w-full rounded-2xl border p-4 text-left transition-all cursor-pointer',
                      isSelected
                        ? 'border-indigo-300 bg-indigo-50/50 shadow-xs dark:border-indigo-500/50 dark:bg-indigo-500/10'
                        : 'border-slate-200/80 bg-white hover:border-slate-300 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-slate-700'
                    )}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <p className="line-clamp-2 text-sm font-semibold text-slate-900 dark:text-slate-100">
                        {report.topic}
                      </p>
                      {report.saved && (
                        <Bookmark className="h-4 w-4 shrink-0 fill-indigo-500 text-indigo-500" />
                      )}
                    </div>
                    <p className="mt-1.5 line-clamp-2 text-xs text-slate-500 dark:text-slate-400">
                      {report.summary}
                    </p>
                    <div className="mt-3 flex items-center gap-3 text-[11px] text-slate-400">
                      <span className="inline-flex items-center gap-1">
                        <Clock className="h-3 w-3" />
                        {formatRelativeTime(report.createdAt)}
                      </span>
                      <span>{report.sources.length} mock sources</span>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </aside>

        {/* Report Preview */}
        <section className="xl:col-span-8">
          {isGeneratingResearch ? (
            <div className="flex flex-col items-center justify-center rounded-2xl border border-slate-200/80 bg-white px-6 py-20 text-center dark:border-slate-800 dark:bg-slate-900">
              <Loader2 className="h-8 w-8 animate-spin text-indigo-600 dark:text-indigo-400" />
              <p className="mt-3 text-sm font-semibold text-slate-900 dark:text-white">
                Synthesizing simulated research brief…
              </p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Structuring findings, recommendations, and placeholder sources.
              </p>
            </div>
          ) : activeReport ? (
            <ResearchReportPreview
              report={activeReport}
              onToggleSave={toggleSaveReport}
              onDelete={setReportToDelete}
            />
          ) : (
            <EmptyState
              icon={<BookMarked className="h-6 w-6" />}
              title="Select or generate a research report"
              description="Enter a topic above or click one of the suggested topic cards to preview a simulated report."
              className="py-16"
            />
          )}
        </section>
      </div>

      <ConfirmDialog
        open={Boolean(reportToDelete)}
        onClose={() => setReportToDelete(null)}
        onConfirm={() => {
          if (reportToDelete) {
            deleteReport(reportToDelete.id);
            if (selectedReportId === reportToDelete.id) {
              setSelectedReportId(null);
            }
          }
        }}
        title="Delete research report?"
        description={`Remove "${reportToDelete?.topic ?? ''}" from your local research history?`}
        confirmLabel="Delete report"
      />
    </div>
  );
}
