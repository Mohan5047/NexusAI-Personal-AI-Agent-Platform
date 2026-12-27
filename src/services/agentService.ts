import type { ChatMessage } from '../types';
import { apiRequest } from './api';

export interface TimelineStep {
  step: string;
  status: 'completed' | 'awaiting_approval' | 'failed' | 'running';
  detail?: string;
  timestamp?: string;
}

export interface ToolCallLog {
  name: string;
  args: Record<string, unknown>;
  risk_level: 'low' | 'normal' | 'high';
  status: string;
  result?: Record<string, unknown>;
}

export interface PendingApprovalItem {
  approval_id?: string;
  id?: string;
  execution_id?: string;
  conversation_id?: string | null;
  action_name: string;
  risk_level: string;
  target_resource: string;
  target_id?: string | null;
  details: Record<string, unknown>;
  reason: string;
  status: string;
  result_summary?: string | null;
  created_at?: string;
  resolved_at?: string | null;
}

export interface TokenUsageInfo {
  input_tokens: number;
  output_tokens: number;
  total_tokens: number;
  estimated_cost_usd?: number | null;
}

export interface AgentActionItem {
  type: string;
  summary: string;
  resource_id?: string | null;
  timestamp?: string;
}

export interface AgentChatApiResponse {
  execution_id: string;
  conversation_id: string;
  conversation_title: string;
  agent_id: string;
  message: string;
  user_message: {
    id: string;
    role: 'user';
    content: string;
    created_at: string;
    agent_id?: string | null;
  };
  assistant_message: {
    id: string;
    role: 'assistant';
    content: string;
    created_at: string;
    agent_id?: string | null;
  };
  actions: AgentActionItem[];
  tool_calls: ToolCallLog[];
  timeline: TimelineStep[];
  pending_approvals: PendingApprovalItem[];
  token_usage: TokenUsageInfo | null;
  execution_status: string;
}

export interface AgentExecutionRecord {
  id: string;
  user_id: string;
  conversation_id: string | null;
  agent_type: string;
  user_request: string;
  status: string;
  tools_called: ToolCallLog[];
  timeline: TimelineStep[];
  actions: AgentActionItem[];
  token_usage: TokenUsageInfo | null;
  execution_result: string | null;
  error_details: string | null;
  started_at: string;
  completed_at: string | null;
}

export interface RegisteredAgentInfo {
  id: string;
  slug: string;
  name: string;
  role: string;
  description: string;
  allowed_tools: string[];
  icon_name: string;
}

export interface MappedAgentChatResult {
  executionId: string;
  conversationId: string;
  conversationTitle: string;
  agentId: string;
  userMessage: ChatMessage;
  assistantMessage: ChatMessage;
  actions: AgentActionItem[];
  toolCalls: ToolCallLog[];
  timeline: TimelineStep[];
  pendingApprovals: PendingApprovalItem[];
  tokenUsage: TokenUsageInfo | null;
  executionStatus: string;
}

export const agentService = {
  async chat(
    conversationId: string,
    message: string,
    agentId?: string
  ): Promise<MappedAgentChatResult> {
    const res = await apiRequest<AgentChatApiResponse>('/agent/chat', {
      method: 'POST',
      timeoutMs: 60000,
      body: {
        conversation_id: conversationId,
        message,
        ...(agentId ? { agent_id: agentId } : {}),
      },
    });
    return {
      executionId: res.execution_id,
      conversationId: res.conversation_id,
      conversationTitle: res.conversation_title,
      agentId: res.agent_id,
      userMessage: {
        id: res.user_message.id,
        role: 'user',
        content: res.user_message.content,
        timestamp: res.user_message.created_at,
      },
      assistantMessage: {
        id: res.assistant_message.id,
        role: 'assistant',
        content: res.assistant_message.content,
        timestamp: res.assistant_message.created_at,
        agentId: res.assistant_message.agent_id ?? res.agent_id,
      },
      actions: res.actions ?? [],
      toolCalls: res.tool_calls ?? [],
      timeline: res.timeline ?? [],
      pendingApprovals: res.pending_approvals ?? [],
      tokenUsage: res.token_usage,
      executionStatus: res.execution_status,
    };
  },

  listAgents(): Promise<RegisteredAgentInfo[]> {
    return apiRequest<RegisteredAgentInfo[]>('/agent/agents');
  },

  listExecutions(limit = 50): Promise<AgentExecutionRecord[]> {
    return apiRequest<AgentExecutionRecord[]>(`/agent/executions?limit=${limit}`);
  },

  listApprovals(status: 'pending' | 'all' = 'pending'): Promise<PendingApprovalItem[]> {
    return apiRequest<PendingApprovalItem[]>(`/agent/approvals?status=${status}`);
  },

  decideApproval(
    approvalId: string,
    decision: 'approve' | 'reject'
  ): Promise<PendingApprovalItem> {
    return apiRequest<PendingApprovalItem>(
      `/agent/approvals/${encodeURIComponent(approvalId)}/decision`,
      {
        method: 'POST',
        body: { decision },
      }
    );
  },
};
