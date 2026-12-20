import { ArrowUpRight, Check, FlaskConical } from 'lucide-react';
import type { AgentProfile } from '../../types';
import { cn } from '../../utils/cn';
import { AgentIcon } from '../common/AgentIcon';
import { Badge } from '../common/Badge';
import { Button } from '../common/Button';

interface AgentCardProps {
  agent: AgentProfile;
  onOpen: (agent: AgentProfile) => void;
}

export function AgentCard({ agent, onOpen }: AgentCardProps) {
  return (
    <article className="flex flex-col rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs transition-all duration-150 hover:border-indigo-200 hover:shadow-sm dark:border-slate-800 dark:bg-slate-900 dark:hover:border-indigo-500/40">
      <div className="flex items-start justify-between gap-3">
        <div
          className={cn(
            'flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl',
            agent.accentBg,
            agent.accentColor
          )}
        >
          <AgentIcon name={agent.iconName} className="h-5 w-5" />
        </div>
        <div className="flex flex-wrap items-center justify-end gap-1.5">
          <Badge variant="indigo">
            <FlaskConical className="h-3 w-3" />
            Demo Agent
          </Badge>
          <Badge variant={agent.status === 'ready' ? 'success' : 'warning'}>
            {agent.status === 'ready' ? 'Simulated Ready' : 'UI Preview'}
          </Badge>
        </div>
      </div>

      <div className="mt-4">
        <h3 className="text-base font-semibold text-slate-900 dark:text-white">{agent.name}</h3>
        <p className="text-xs font-medium text-indigo-600 dark:text-indigo-400">{agent.role}</p>
        <p className="mt-2 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
          {agent.description}
        </p>
      </div>

      <div className="mt-4 flex-1 border-t border-slate-100 pt-3.5 dark:border-slate-800">
        <p className="mb-2 text-[10px] font-semibold tracking-wider text-slate-400 uppercase dark:text-slate-500">
          Planned Capabilities
        </p>
        <ul className="space-y-1.5">
          {agent.capabilities.map((cap) => (
            <li
              key={cap}
              className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300"
            >
              <Check className="h-3.5 w-3.5 shrink-0 text-emerald-500" />
              <span>{cap}</span>
            </li>
          ))}
        </ul>
      </div>

      <div className="mt-5">
        <Button variant="outline" size="md" className="w-full" onClick={() => onOpen(agent)}>
          Open Agent
          <ArrowUpRight className="h-4 w-4" />
        </Button>
      </div>
    </article>
  );
}
