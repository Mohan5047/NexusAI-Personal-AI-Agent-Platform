import { useMemo, useState } from 'react';
import { Bot, Search } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { AgentCard } from '../components/agents/AgentCard';
import { AgentDetailModal } from '../components/agents/AgentDetailModal';
import { EmptyState } from '../components/common/EmptyState';
import { MockModeBanner } from '../components/common/MockModeBanner';
import { useNexus } from '../hooks/useNexus';
import type { AgentProfile, AgentStatus } from '../types';
import { cn } from '../utils/cn';

export function Agents() {
  const { agents, createConversation, sendMessage, logActivity } = useNexus();
  const navigate = useNavigate();

  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | AgentStatus>('all');
  const [selectedAgent, setSelectedAgent] = useState<AgentProfile | null>(null);

  const filteredAgents = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return agents
      .filter((a) => (statusFilter === 'all' ? true : a.status === statusFilter))
      .filter((a) => {
        if (!q) return true;
        return (
          a.name.toLowerCase().includes(q) ||
          a.role.toLowerCase().includes(q) ||
          a.description.toLowerCase().includes(q) ||
          a.capabilities.some((c) => c.toLowerCase().includes(q))
        );
      });
  }, [agents, searchQuery, statusFilter]);

  const handleOpenAgent = (agent: AgentProfile) => {
    setSelectedAgent(agent);
    logActivity(
      'agent_activity',
      `Inspected ${agent.name}`,
      'Viewed demo agent capabilities and sample prompts.',
      '/agents'
    );
  };

  const handleStartChat = async (agent: AgentProfile, samplePrompt?: string) => {
    const conv = createConversation(agent.id, `${agent.name} Session`);
    navigate('/assistant');
    if (samplePrompt) {
      await sendMessage(samplePrompt, {
        agentId: agent.id,
        conversationId: conv.id,
      });
    }
  };

  return (
    <div className="space-y-6 pb-8">
      <div>
        <h2 className="text-xl font-bold tracking-tight text-slate-900 dark:text-white">
          Specialized AI Agents
        </h2>
        <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">
          Explore domain-specific assistant profiles planned for NexusAI's multi-agent orchestration layer.
        </p>
      </div>

      <MockModeBanner
        label="Demo Agents Only"
        description="These agents are frontend previews without autonomous execution or external tool access. Selecting one opens a simulated chat persona."
      />

      {/* Search & Status Filters */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1 sm:max-w-sm">
          <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search agents or capabilities…"
            aria-label="Search AI agents"
            className="w-full rounded-xl border border-slate-200 bg-white py-2 pr-3.5 pl-10 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {[
            { key: 'all', label: 'All Agents' },
            { key: 'ready', label: 'Simulated Ready' },
            { key: 'preview', label: 'UI Preview' },
          ].map((item) => (
            <button
              key={item.key}
              type="button"
              onClick={() => setStatusFilter(item.key as 'all' | AgentStatus)}
              className={cn(
                'rounded-xl px-3.5 py-2 text-xs font-medium transition-colors cursor-pointer',
                statusFilter === item.key
                  ? 'bg-indigo-600 text-white dark:bg-indigo-500'
                  : 'border border-slate-200/80 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800'
              )}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {/* Grid */}
      {filteredAgents.length === 0 ? (
        <EmptyState
          icon={<Bot className="h-6 w-6" />}
          title="No matching agents"
          description="Adjust your search term or status filter to view all demo agents."
        />
      ) : (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
          {filteredAgents.map((agent) => (
            <AgentCard key={agent.id} agent={agent} onOpen={handleOpenAgent} />
          ))}
        </div>
      )}

      <AgentDetailModal
        agent={selectedAgent}
        onClose={() => setSelectedAgent(null)}
        onStartChat={handleStartChat}
      />
    </div>
  );
}
