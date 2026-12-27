import { AlertTriangle, CheckCircle2, Clock, XCircle } from 'lucide-react';
import type { TimelineStep, TokenUsageInfo, ToolCallLog } from '../../services/agentService';
import { cn } from '../../utils/cn';

interface AgentTimelineProps {
  timeline: TimelineStep[];
  toolCalls?: ToolCallLog[];
  executionStatus?: string;
  tokenUsage?: TokenUsageInfo | null;
}

export function AgentTimeline({
  timeline,
  toolCalls = [],
  executionStatus,
  tokenUsage,
}: AgentTimelineProps) {
  if (!timeline || timeline.length === 0) return null;

  return (
    <section
      aria-label="AI Agent Activity"
      className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900"
    >
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-xs font-semibold tracking-wider text-slate-600 uppercase dark:text-slate-300">
          AI Agent Activity
        </h3>
        <div className="flex flex-wrap items-center gap-2 text-[11px]">
          {executionStatus && (
            <span
              className={cn(
                'rounded-full px-2 py-0.5 font-medium capitalize',
                executionStatus === 'completed'
                  ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300'
                  : executionStatus === 'awaiting_approval'
                    ? 'bg-amber-50 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300'
                    : 'bg-rose-50 text-rose-700 dark:bg-rose-500/15 dark:text-rose-300'
              )}
            >
              {executionStatus.replace('_', ' ')}
            </span>
          )}
          {tokenUsage && tokenUsage.total_tokens > 0 && (
            <span className="text-slate-400">
              {tokenUsage.total_tokens} tokens
              {tokenUsage.estimated_cost_usd != null
                ? ` • ~$${tokenUsage.estimated_cost_usd.toFixed(5)}`
                : ''}
            </span>
          )}
        </div>
      </div>

      <ol className="space-y-2">
        {timeline.map((item, index) => {
          const icon =
            item.status === 'completed' ? (
              <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-500" />
            ) : item.status === 'awaiting_approval' ? (
              <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-amber-500" />
            ) : item.status === 'failed' ? (
              <XCircle className="h-3.5 w-3.5 shrink-0 text-rose-500" />
            ) : (
              <Clock className="h-3.5 w-3.5 shrink-0 text-indigo-500" />
            );

          return (
            <li key={`${item.step}-${index}`} className="flex items-start gap-2.5 text-xs">
              <span className="mt-0.5">{icon}</span>
              <div className="min-w-0 flex-1">
                <span className="font-medium text-slate-800 dark:text-slate-100">
                  {index + 1}. {item.step}
                </span>
                {item.detail && (
                  <span className="ml-1.5 text-slate-500 dark:text-slate-400">
                    — {item.detail}
                  </span>
                )}
              </div>
            </li>
          );
        })}
      </ol>

      {toolCalls.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-1.5 border-t border-slate-100 pt-3 dark:border-slate-800">
          {toolCalls.map((tc, idx) => (
            <span
              key={`${tc.name}-${idx}`}
              className={cn(
                'inline-flex items-center gap-1 rounded-lg border px-2 py-0.5 font-mono text-[10px] font-medium',
                tc.status === 'ok'
                  ? 'border-emerald-200/80 bg-emerald-50 text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-300'
                  : tc.status === 'awaiting_approval'
                    ? 'border-amber-200/80 bg-amber-50 text-amber-700 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-300'
                    : 'border-rose-200/80 bg-rose-50 text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300'
              )}
            >
              {tc.name} ({tc.risk_level})
            </span>
          ))}
        </div>
      )}
    </section>
  );
}
