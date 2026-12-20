import {
  Bookmark,
  BookmarkCheck,
  CheckCircle2,
  ExternalLink,
  FlaskConical,
  Lightbulb,
  Trash2,
} from 'lucide-react';
import type { ResearchReport } from '../../types';
import { formatShortDate } from '../../utils/date';
import { Badge } from '../common/Badge';
import { Button } from '../common/Button';

interface ResearchReportPreviewProps {
  report: ResearchReport;
  onToggleSave: (id: string) => void;
  onDelete: (report: ResearchReport) => void;
}

export function ResearchReportPreview({
  report,
  onToggleSave,
  onDelete,
}: ResearchReportPreviewProps) {
  return (
    <article className="space-y-6 rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900">
      {/* Header */}
      <div className="flex flex-col gap-4 border-b border-slate-100 pb-5 sm:flex-row sm:items-start sm:justify-between dark:border-slate-800">
        <div className="min-w-0 flex-1">
          <div className="mb-2 flex flex-wrap items-center gap-2">
            <Badge variant="indigo">
              <FlaskConical className="h-3 w-3" />
              Simulated Research Report
            </Badge>
            <span className="text-xs text-slate-500 dark:text-slate-400">
              Generated {formatShortDate(report.createdAt)}
            </span>
          </div>
          <h3 className="text-lg font-bold tracking-tight text-slate-900 dark:text-white">
            {report.topic}
          </h3>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <Button
            variant={report.saved ? 'primary' : 'outline'}
            size="sm"
            onClick={() => onToggleSave(report.id)}
          >
            {report.saved ? (
              <>
                <BookmarkCheck className="h-3.5 w-3.5" />
                Saved
              </>
            ) : (
              <>
                <Bookmark className="h-3.5 w-3.5" />
                Save Report
              </>
            )}
          </Button>
          <Button
            variant="ghost"
            size="icon"
            aria-label="Delete report"
            title="Delete report"
            onClick={() => onDelete(report)}
            className="text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-500/15"
          >
            <Trash2 className="h-4 w-4" />
          </Button>
        </div>
      </div>

      {/* Executive Summary */}
      <section>
        <h4 className="mb-2 text-xs font-semibold tracking-wider text-slate-500 uppercase dark:text-slate-400">
          Executive Summary
        </h4>
        <p className="text-sm leading-relaxed text-slate-700 dark:text-slate-300">
          {report.summary}
        </p>
      </section>

      {/* Key Findings */}
      <section>
        <h4 className="mb-2.5 text-xs font-semibold tracking-wider text-slate-500 uppercase dark:text-slate-400">
          Key Findings
        </h4>
        <ul className="space-y-2">
          {report.keyFindings.map((finding, idx) => (
            <li
              key={idx}
              className="flex items-start gap-2.5 rounded-xl border border-slate-100 bg-slate-50/70 px-3.5 py-2.5 text-sm text-slate-700 dark:border-slate-800 dark:bg-slate-800/40 dark:text-slate-300"
            >
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-indigo-500" />
              <span>{finding}</span>
            </li>
          ))}
        </ul>
      </section>

      {/* Recommendations */}
      <section>
        <h4 className="mb-2.5 text-xs font-semibold tracking-wider text-slate-500 uppercase dark:text-slate-400">
          Recommended Next Steps
        </h4>
        <ul className="space-y-2">
          {report.recommendations.map((rec, idx) => (
            <li key={idx} className="flex items-start gap-2.5 text-sm text-slate-700 dark:text-slate-300">
              <Lightbulb className="mt-0.5 h-4 w-4 shrink-0 text-amber-500" />
              <span>{rec}</span>
            </li>
          ))}
        </ul>
      </section>

      {/* Sources */}
      <section className="border-t border-slate-100 pt-5 dark:border-slate-800">
        <div className="mb-3 flex items-center justify-between gap-2">
          <h4 className="text-xs font-semibold tracking-wider text-slate-500 uppercase dark:text-slate-400">
            Sources ({report.sources.length})
          </h4>
          <span className="text-[11px] text-slate-400">Placeholder citations for UI demo</span>
        </div>
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {report.sources.map((src) => (
            <div
              key={src.id}
              className="flex flex-col rounded-xl border border-slate-200/80 bg-slate-50/50 p-3.5 dark:border-slate-800 dark:bg-slate-800/40"
            >
              <div className="flex items-start justify-between gap-2">
                <p className="text-xs font-semibold leading-snug text-slate-900 dark:text-slate-100">
                  {src.title}
                </p>
                <ExternalLink className="h-3.5 w-3.5 shrink-0 text-slate-400" />
              </div>
              <p className="mt-1 text-[11px] text-indigo-600 dark:text-indigo-400">
                {src.domain} • {src.publishedDate}
              </p>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                {src.snippet}
              </p>
            </div>
          ))}
        </div>
      </section>
    </article>
  );
}
