import { useState } from 'react';
import { Check, ShieldAlert, X } from 'lucide-react';
import type { PendingApprovalItem } from '../../services/agentService';
import { Button } from '../common/Button';

interface ApprovalCardProps {
  approval: PendingApprovalItem;
  onDecision: (approvalId: string, decision: 'approve' | 'reject') => Promise<void>;
}

export function ApprovalCard({ approval, onDecision }: ApprovalCardProps) {
  const [submitting, setSubmitting] = useState<'approve' | 'reject' | null>(null);
  const approvalId = approval.approval_id || approval.id || '';

  const handleClick = async (decision: 'approve' | 'reject') => {
    if (!approvalId || submitting) return;
    setSubmitting(decision);
    try {
      await onDecision(approvalId, decision);
    } finally {
      setSubmitting(null);
    }
  };

  return (
    <div
      role="alertdialog"
      aria-label={`Approval required for ${approval.action_name}`}
      className="rounded-2xl border border-amber-300/80 bg-amber-50/80 p-4 shadow-xs dark:border-amber-500/40 dark:bg-amber-500/10"
    >
      <div className="flex items-start gap-3">
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-100 text-amber-700 dark:bg-amber-500/20 dark:text-amber-300">
          <ShieldAlert className="h-5 w-5" />
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h4 className="text-sm font-semibold text-amber-900 dark:text-amber-100">
              Confirmation Required — High-Impact Action
            </h4>
            <span className="rounded-full bg-amber-200/80 px-2 py-0.5 font-mono text-[10px] font-semibold text-amber-900 dark:bg-amber-500/30 dark:text-amber-200">
              {approval.action_name}
            </span>
          </div>
          <p className="mt-1 text-xs font-medium text-amber-800 dark:text-amber-200">
            Target: {approval.target_resource}
          </p>
          {approval.reason && (
            <p className="mt-0.5 text-xs text-amber-700/90 dark:text-amber-200/80">
              {approval.reason}
            </p>
          )}
          {approval.details && Object.keys(approval.details).length > 0 && (
            <pre className="mt-2 overflow-x-auto rounded-xl border border-amber-200/80 bg-white/75 p-2.5 font-mono text-[11px] text-slate-700 dark:border-amber-500/20 dark:bg-slate-900/60 dark:text-slate-300">
              {JSON.stringify(approval.details, null, 2)}
            </pre>
          )}

          <div className="mt-3 flex flex-wrap items-center gap-2">
            <Button
              variant="danger"
              size="sm"
              disabled={submitting !== null}
              onClick={() => void handleClick('approve')}
            >
              <Check className="h-3.5 w-3.5" />
              {submitting === 'approve' ? 'Confirming…' : 'Confirm Action'}
            </Button>
            <Button
              variant="outline"
              size="sm"
              disabled={submitting !== null}
              onClick={() => void handleClick('reject')}
            >
              <X className="h-3.5 w-3.5" />
              {submitting === 'reject' ? 'Cancelling…' : 'Cancel'}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
