import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Check,
  History,
  MessageSquarePlus,
  Pencil,
  RefreshCw,
  Send,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { AgentTimeline } from '../components/chat/AgentTimeline';
import { ApprovalCard } from '../components/chat/ApprovalCard';
import { ChatMessageBubble } from '../components/chat/ChatMessageBubble';
import { TypingIndicator } from '../components/chat/TypingIndicator';
import { Button } from '../components/common/Button';
import { ConfirmDialog } from '../components/common/ConfirmDialog';
import { MockModeBanner } from '../components/common/MockModeBanner';
import { useNexus } from '../hooks/useNexus';
import { cn } from '../utils/cn';
import { formatRelativeTime } from '../utils/date';

const SUGGESTED_PROMPTS = [
  'Plan my day',
  'Research a topic',
  'Create a project roadmap',
  'Help me learn a new technology',
  'Break a complex task into smaller steps',
];

export function Assistant() {
  const {
    state,
    agents,
    backendInfo,
    isGeneratingReply,
    lastTimeline,
    lastToolCalls,
    lastExecutionStatus,
    lastTokenUsage,
    lastAgentError,
    pendingApprovals,
    decideApproval,
    clearAgentError,
    createConversation,
    selectConversation,
    renameConversation,
    deleteConversation,
    clearConversationMessages,
    sendMessage,
    regenerateLastReply,
  } = useNexus();

  const [input, setInput] = useState('');
  const [lastPromptSent, setLastPromptSent] = useState('');
  const [historyOpen, setHistoryOpen] = useState(false);
  const [confirmClearOpen, setConfirmClearOpen] = useState(false);
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameDraft, setRenameDraft] = useState('');
  const [selectedAgentId, setSelectedAgentId] = useState(
    state.settings.aiPreferences.defaultAgentId
  );

  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);

  const activeConversation = useMemo(
    () =>
      state.conversations.find((c) => c.id === state.activeConversationId) ??
      state.conversations[0] ??
      null,
    [state.conversations, state.activeConversationId]
  );

  useEffect(() => {
    if (activeConversation) {
      setSelectedAgentId(activeConversation.agentId);
    }
  }, [activeConversation?.id, activeConversation?.agentId]);

  // Smooth scroll to latest message
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [activeConversation?.messages.length, isGeneratingReply]);

  // Auto-resize textarea
  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 160)}px`;
  }, [input]);

  const activeAgentName = useMemo(
    () => agents.find((a) => a.id === selectedAgentId)?.name ?? 'Personal Assistant',
    [agents, selectedAgentId]
  );

  const lastAssistantId = useMemo(() => {
    if (!activeConversation) return null;
    const found = [...activeConversation.messages].reverse().find((m) => m.role === 'assistant');
    return found?.id ?? null;
  }, [activeConversation]);

  const handleSend = async (promptOverride?: string) => {
    const text = (promptOverride ?? input).trim();
    if (!text || isGeneratingReply) return;
    setLastPromptSent(text);
    setInput('');
    await sendMessage(text, {
      agentId: selectedAgentId,
      conversationId: activeConversation?.id,
    });
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      void handleSend();
    }
  };

  const handleNewChat = () => {
    createConversation(selectedAgentId);
    setHistoryOpen(false);
    textareaRef.current?.focus();
  };

  return (
    <div className="relative flex h-full min-h-0 flex-1 overflow-hidden">
      {/* Chat History Panel (desktop sidebar + mobile drawer) */}
      <aside
        className={cn(
          'flex w-[272px] shrink-0 flex-col border-r border-slate-200/80 bg-white dark:border-slate-800 dark:bg-slate-900',
          'hidden md:flex'
        )}
      >
        <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3.5 dark:border-slate-800">
          <span className="text-xs font-semibold tracking-wider text-slate-500 uppercase dark:text-slate-400">
            Conversations
          </span>
          <Button size="sm" variant="primary" onClick={handleNewChat}>
            <MessageSquarePlus className="h-3.5 w-3.5" />
            New
          </Button>
        </div>

        <div className="flex-1 space-y-1 overflow-y-auto p-2.5">
          {state.conversations.length === 0 ? (
            <p className="px-3 py-8 text-center text-xs text-slate-400">
              No conversations yet. Start a new chat to begin.
            </p>
          ) : (
            state.conversations.map((conv) => {
              const isActive = conv.id === activeConversation?.id;
              const isRenaming = renamingId === conv.id;
              return (
                <div
                  key={conv.id}
                  className={cn(
                    'group flex items-center gap-1.5 rounded-xl px-3 py-2.5 transition-colors',
                    isActive
                      ? 'bg-indigo-50 text-indigo-800 dark:bg-indigo-500/15 dark:text-indigo-200'
                      : 'text-slate-700 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800/70'
                  )}
                >
                  {isRenaming ? (
                    <form
                      className="flex min-w-0 flex-1 items-center gap-1"
                      onSubmit={(e) => {
                        e.preventDefault();
                        const next = renameDraft.trim();
                        if (next) void renameConversation(conv.id, next);
                        setRenamingId(null);
                      }}
                    >
                      <input
                        type="text"
                        autoFocus
                        value={renameDraft}
                        onChange={(e) => setRenameDraft(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Escape') setRenamingId(null);
                        }}
                        className="min-w-0 flex-1 rounded-md border border-indigo-300 bg-white px-2 py-1 text-xs text-slate-900 focus:outline-none dark:border-indigo-500 dark:bg-slate-800 dark:text-slate-100"
                      />
                      <button
                        type="submit"
                        aria-label="Save title"
                        className="rounded-md p-1 text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-500/15 cursor-pointer"
                      >
                        <Check className="h-3.5 w-3.5" />
                      </button>
                    </form>
                  ) : (
                    <>
                      <button
                        type="button"
                        onClick={() => selectConversation(conv.id)}
                        className="min-w-0 flex-1 text-left cursor-pointer"
                      >
                        <p className="truncate text-xs font-semibold">{conv.title}</p>
                        <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                          {conv.messages.length} msgs • {formatRelativeTime(conv.updatedAt)}
                        </p>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setRenamingId(conv.id);
                          setRenameDraft(conv.title);
                        }}
                        aria-label={`Rename conversation ${conv.title}`}
                        className="rounded-md p-1 text-slate-400 opacity-0 transition-opacity hover:bg-slate-200/70 hover:text-indigo-600 group-hover:opacity-100 dark:hover:bg-slate-700 cursor-pointer"
                      >
                        <Pencil className="h-3 w-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteConversation(conv.id)}
                        aria-label={`Delete conversation ${conv.title}`}
                        className="rounded-md p-1 text-slate-400 opacity-0 transition-opacity hover:bg-rose-50 hover:text-rose-600 group-hover:opacity-100 dark:hover:bg-rose-500/15 dark:hover:text-rose-400 cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </>
                  )}
                </div>
              );
            })
          )}
        </div>
      </aside>

      {/* Mobile History Drawer */}
      {historyOpen && (
        <div className="fixed inset-0 z-40 flex md:hidden">
          <div
            className="fixed inset-0 bg-slate-900/45 backdrop-blur-[2px]"
            onClick={() => setHistoryOpen(false)}
          />
          <div className="relative z-10 flex h-full w-72 flex-col bg-white shadow-2xl dark:bg-slate-900">
            <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3.5 dark:border-slate-800">
              <span className="text-sm font-semibold text-slate-900 dark:text-white">
                Chat History
              </span>
              <button
                type="button"
                onClick={() => setHistoryOpen(false)}
                aria-label="Close history"
                className="rounded-lg p-1 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="p-3">
              <Button size="md" className="w-full" onClick={handleNewChat}>
                <MessageSquarePlus className="h-4 w-4" />
                New Conversation
              </Button>
            </div>
            <div className="flex-1 space-y-1 overflow-y-auto px-3 pb-4">
              {state.conversations.map((conv) => (
                <button
                  key={conv.id}
                  type="button"
                  onClick={() => {
                    selectConversation(conv.id);
                    setHistoryOpen(false);
                  }}
                  className={cn(
                    'flex w-full flex-col rounded-xl px-3 py-2.5 text-left transition-colors cursor-pointer',
                    conv.id === activeConversation?.id
                      ? 'bg-indigo-50 text-indigo-800 dark:bg-indigo-500/15 dark:text-indigo-200'
                      : 'text-slate-700 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
                  )}
                >
                  <span className="truncate text-xs font-semibold">{conv.title}</span>
                  <span className="text-[11px] text-slate-500 dark:text-slate-400">
                    {conv.messages.length} messages
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Main Chat Pane */}
      <div className="flex min-w-0 flex-1 flex-col bg-[#f5f7fb] dark:bg-[#0b1120]">
        {/* Toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200/80 bg-white/80 px-4 py-2.5 backdrop-blur-sm sm:px-6 dark:border-slate-800 dark:bg-slate-900/75">
          <div className="flex min-w-0 items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              className="md:hidden"
              onClick={() => setHistoryOpen(true)}
            >
              <History className="h-3.5 w-3.5" />
              History
            </Button>

            <label htmlFor="agent-selector" className="sr-only">
              Select demo agent
            </label>
            <select
              id="agent-selector"
              value={selectedAgentId}
              onChange={(e) => setSelectedAgentId(e.target.value)}
              className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              {agents.map((agent) => (
                <option key={agent.id} value={agent.id}>
                  {agent.name} (Demo)
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-2">
            {activeConversation && activeConversation.messages.length > 0 && (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setConfirmClearOpen(true)}
                className="text-slate-500 hover:text-rose-600 dark:hover:text-rose-400"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Clear chat</span>
              </Button>
            )}
            <Button variant="outline" size="sm" onClick={handleNewChat} className="md:hidden">
              <MessageSquarePlus className="h-3.5 w-3.5" />
              New
            </Button>
          </div>
        </div>

        {/* Messages Area */}
        <div className="flex-1 overflow-y-auto px-4 py-5 sm:px-6">
          <div className="mx-auto max-w-3xl space-y-5">
            <MockModeBanner
              label={
                backendInfo?.ai_mode === 'live'
                  ? `Live LangGraph Agent (${backendInfo.ai_model || backendInfo.ai_provider})`
                  : 'AI Provider Not Configured'
              }
              description={
                backendInfo?.ai_mode === 'live'
                  ? 'Connected to the real LangGraph workflow with tool calling, memory retrieval, and backend-enforced approval gates.'
                  : 'Set AI_API_KEY and AI_MODEL in backend/.env to enable real LLM reasoning and tool calling. Responses are not mocked.'
              }
            />

            {lastAgentError && (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-800 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-200">
                <div className="flex min-w-0 items-start gap-2">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{lastAgentError}</span>
                </div>
                <div className="flex items-center gap-2">
                  {lastPromptSent && (
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={isGeneratingReply}
                      onClick={() => void handleSend(lastPromptSent)}
                    >
                      <RefreshCw className="h-3.5 w-3.5" />
                      Retry
                    </Button>
                  )}
                  <button
                    type="button"
                    onClick={clearAgentError}
                    aria-label="Dismiss error"
                    className="rounded p-1 hover:bg-rose-100 dark:hover:bg-rose-500/20 cursor-pointer"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            )}

            {pendingApprovals.map((approval) => (
              <ApprovalCard
                key={approval.approval_id || approval.id}
                approval={approval}
                onDecision={decideApproval}
              />
            ))}

            {lastTimeline.length > 0 && (
              <AgentTimeline
                timeline={lastTimeline}
                toolCalls={lastToolCalls}
                executionStatus={lastExecutionStatus ?? undefined}
                tokenUsage={lastTokenUsage}
              />
            )}

            {!activeConversation || activeConversation.messages.length === 0 ? (
              <div className="flex flex-col items-center justify-center rounded-2xl border border-slate-200/80 bg-white px-6 py-12 text-center shadow-xs dark:border-slate-800 dark:bg-slate-900">
                <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600 dark:bg-indigo-500/15 dark:text-indigo-400">
                  <Sparkles className="h-6 w-6" />
                </div>
                <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                  Start a conversation with {activeAgentName}
                </h2>
                <p className="mt-1.5 max-w-md text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                  Try one of the suggested prompts below or type your own question to preview how
                  NexusAI structures plans, roadmaps, and learning guides.
                </p>
                <div className="mt-6 flex flex-wrap justify-center gap-2">
                  {SUGGESTED_PROMPTS.map((prompt) => (
                    <button
                      key={prompt}
                      type="button"
                      onClick={() => void handleSend(prompt)}
                      className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-medium text-slate-700 transition-colors hover:border-indigo-300 hover:bg-indigo-50 hover:text-indigo-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:border-indigo-500/50 dark:hover:bg-indigo-500/15 dark:hover:text-indigo-300 cursor-pointer"
                    >
                      {prompt}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              activeConversation.messages.map((msg) => {
                const msgAgentName =
                  agents.find((a) => a.id === (msg.agentId ?? selectedAgentId))?.name ??
                  activeAgentName;
                return (
                  <ChatMessageBubble
                    key={msg.id}
                    message={msg}
                    showTimestamp={state.settings.aiPreferences.showTimestamps}
                    isLastAssistant={msg.id === lastAssistantId}
                    isGenerating={isGeneratingReply}
                    agentName={msgAgentName}
                    onRegenerate={
                      activeConversation
                        ? () => void regenerateLastReply(activeConversation.id)
                        : undefined
                    }
                  />
                );
              })
            )}

            {isGeneratingReply && <TypingIndicator />}
            <div ref={messagesEndRef} />
          </div>
        </div>

        {/* Composer */}
        <div className="border-t border-slate-200/80 bg-white px-4 py-3.5 sm:px-6 dark:border-slate-800 dark:bg-slate-900">
          <div className="mx-auto max-w-3xl">
            <div className="flex items-end gap-2 rounded-2xl border border-slate-200 bg-slate-50/70 p-2 transition-colors focus-within:border-indigo-400 focus-within:bg-white dark:border-slate-700 dark:bg-slate-800/60 dark:focus-within:border-indigo-500 dark:focus-within:bg-slate-900">
              <textarea
                ref={textareaRef}
                rows={1}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder={`Message ${activeAgentName}… (Enter to send, Shift+Enter for new line)`}
                aria-label="Message input"
                className="max-h-40 min-h-[40px] flex-1 resize-none bg-transparent px-2.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none dark:text-slate-100"
              />
              <Button
                type="button"
                disabled={!input.trim() || isGeneratingReply}
                onClick={() => void handleSend()}
                aria-label="Send message"
                className="h-10 w-10 rounded-xl p-0"
              >
                <Send className="h-4 w-4" />
              </Button>
            </div>
            <p className="mt-2 text-center text-[11px] text-slate-400 dark:text-slate-500">
              Powered by LangGraph Agent API • Enter to send • Shift + Enter for a new line
            </p>
          </div>
        </div>
      </div>

      <ConfirmDialog
        open={confirmClearOpen}
        onClose={() => setConfirmClearOpen(false)}
        onConfirm={() => {
          if (activeConversation) clearConversationMessages(activeConversation.id);
        }}
        title="Clear conversation?"
        description="This will remove all messages in the current conversation thread from local storage. This action cannot be undone."
        confirmLabel="Clear messages"
      />
    </div>
  );
}
