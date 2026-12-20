import { Check, FlaskConical, MessageSquareText, Sparkles } from 'lucide-react';
import type { AgentProfile } from '../../types';
import { cn } from '../../utils/cn';
import { AgentIcon } from '../common/AgentIcon';
import { Badge } from '../common/Badge';
import { Button } from '../common/Button';
import { Modal } from '../common/Modal';

interface AgentDetailModalProps {
  agent: AgentProfile | null;
  onClose: () => void;
  onStartChat: (agent: AgentProfile, samplePrompt?: string) => void;
}

export function AgentDetailModal({ agent, onClose, onStartChat }: AgentDetailModalProps) {
  if (!agent) return null;

  return (
    <Modal
      open={Boolean(agent)}
      onClose={onClose}
      title={agent.name}
      description={`${agent.role} • Demo Agent Profile`}
      size="md"
    >
      <div className="space-y-5">
        <div className="flex items-start gap-3.5 rounded-2xl border border-slate-100 bg-slate-50/80 p-4 dark:border-slate-800 dark:bg-slate-800/50">
          <div
            className={cn(
              'flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl',
              agent.accentBg,
              agent.accentColor
            )}
          >
            <AgentIcon name={agent.iconName} className="h-6 w-6" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="indigo">
                <FlaskConical className="h-3 w-3" />
                Demo Mode Only
              </Badge>
              <Badge variant={agent.status === 'ready' ? 'success' : 'warning'}>
                {agent.status === 'ready' ? 'Simulated Ready' : 'UI Preview'}
              </Badge>
            </div>
            <p className="mt-2 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
              {agent.description}
            </p>
          </div>
        </div>

        <p className="rounded-xl border border-amber-200/70 bg-amber-50/70 px-3.5 py-2.5 text-xs text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200">
          Note: Autonomous execution, external tool calling, and live LLM inference are not
          implemented yet. Opening this agent starts a simulated chat in the AI Assistant.
        </p>

        <div>
          <h4 className="mb-2 text-xs font-semibold tracking-wider text-slate-500 uppercase dark:text-slate-400">
            Capabilities
          </h4>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {agent.capabilities.map((cap) => (
              <div
                key={cap}
                className="flex items-center gap-2 rounded-xl border border-slate-100 bg-white px-3 py-2 text-xs text-slate-700 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300"
              >
                <Check className="h-3.5 w-3.5 shrink-0 text-emerald-500" />
                <span>{cap}</span>
              </div>
            ))}
          </div>
        </div>

        <div>
          <h4 className="mb-2 text-xs font-semibold tracking-wider text-slate-500 uppercase dark:text-slate-400">
            Try a Simulated Prompt
          </h4>
          <div className="space-y-2">
            {agent.samplePrompts.map((prompt) => (
              <button
                key={prompt}
                type="button"
                onClick={() => {
                  onStartChat(agent, prompt);
                  onClose();
                }}
                className="flex w-full items-center gap-2.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-left text-xs font-medium text-slate-700 transition-colors hover:border-indigo-300 hover:bg-indigo-50/50 hover:text-indigo-700 dark:border-slate-700 dark:bg-slate-800/60 dark:text-slate-200 dark:hover:border-indigo-500/40 dark:hover:bg-indigo-500/10 cursor-pointer"
              >
                <Sparkles className="h-3.5 w-3.5 shrink-0 text-indigo-500" />
                <span>{prompt}</span>
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center justify-end gap-2.5 border-t border-slate-100 pt-4 dark:border-slate-800">
          <Button variant="outline" onClick={onClose}>
            Close
          </Button>
          <Button
            onClick={() => {
              onStartChat(agent);
              onClose();
            }}
          >
            <MessageSquareText className="h-4 w-4" />
            Open in Assistant
          </Button>
        </div>
      </div>
    </Modal>
  );
}
