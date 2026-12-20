import { useState } from 'react';
import { Check, Copy, RefreshCw, Sparkles, User } from 'lucide-react';
import type { ChatMessage } from '../../types';
import { cn } from '../../utils/cn';
import { formatTime } from '../../utils/date';

interface ChatMessageBubbleProps {
  message: ChatMessage;
  showTimestamp: boolean;
  isLastAssistant: boolean;
  isGenerating: boolean;
  agentName?: string;
  onRegenerate?: () => void;
}

/**
 * Safe inline markdown renderer (bold, italic, inline code) with no raw HTML injection.
 */
function renderInline(text: string): React.ReactNode[] {
  const tokens = text.split(/(\*\*[^*]+\*\*|`[^`]+`|\*[^*]+\*|_[^_]+_)/g);
  return tokens.map((token, idx) => {
    if (token.startsWith('**') && token.endsWith('**')) {
      return (
        <strong key={idx} className="font-semibold text-slate-900 dark:text-white">
          {token.slice(2, -2)}
        </strong>
      );
    }
    if (token.startsWith('`') && token.endsWith('`')) {
      return (
        <code
          key={idx}
          className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[12px] text-indigo-700 dark:bg-slate-800 dark:text-indigo-300"
        >
          {token.slice(1, -1)}
        </code>
      );
    }
    if (
      (token.startsWith('*') && token.endsWith('*')) ||
      (token.startsWith('_') && token.endsWith('_'))
    ) {
      return (
        <em key={idx} className="text-slate-500 italic dark:text-slate-400">
          {token.slice(1, -1)}
        </em>
      );
    }
    return <span key={idx}>{token}</span>;
  });
}

function FormattedContent({ content }: { content: string }) {
  const lines = content.split('\n');
  return (
    <div className="space-y-1.5 text-[13.5px] leading-relaxed">
      {lines.map((line, i) => {
        const trimmed = line.trim();
        if (!trimmed) return <div key={i} className="h-1" />;
        if (trimmed.startsWith('> ')) {
          return (
            <blockquote
              key={i}
              className="border-l-2 border-indigo-300 pl-3 text-slate-600 italic dark:border-indigo-500/50 dark:text-slate-300"
            >
              {renderInline(trimmed.slice(2))}
            </blockquote>
          );
        }
        if (trimmed.startsWith('- ') || trimmed.startsWith('• ')) {
          return (
            <div key={i} className="flex gap-2 pl-1">
              <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-indigo-400" />
              <div className="min-w-0 flex-1">{renderInline(trimmed.slice(2))}</div>
            </div>
          );
        }
        const orderedMatch = trimmed.match(/^(\d+)\.\s+(.*)$/);
        if (orderedMatch) {
          return (
            <div key={i} className="flex gap-2 pl-1">
              <span className="shrink-0 font-semibold text-indigo-600 dark:text-indigo-400">
                {orderedMatch[1]}.
              </span>
              <div className="min-w-0 flex-1">{renderInline(orderedMatch[2])}</div>
            </div>
          );
        }
        return <p key={i}>{renderInline(line)}</p>;
      })}
    </div>
  );
}

export function ChatMessageBubble({
  message,
  showTimestamp,
  isLastAssistant,
  isGenerating,
  agentName = 'NexusAI',
  onRegenerate,
}: ChatMessageBubbleProps) {
  const [copied, setCopied] = useState(false);
  const isUser = message.role === 'user';

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(message.content);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore clipboard failures in restricted environments
    }
  };

  return (
    <div className={cn('group flex items-start gap-3', isUser && 'flex-row-reverse')}>
      <div
        className={cn(
          'flex h-8 w-8 shrink-0 items-center justify-center rounded-xl',
          isUser
            ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900'
            : 'bg-indigo-50 text-indigo-600 dark:bg-indigo-500/15 dark:text-indigo-400'
        )}
      >
        {isUser ? <User className="h-4 w-4" /> : <Sparkles className="h-4 w-4" />}
      </div>

      <div className={cn('max-w-[85%] space-y-1 sm:max-w-[76%]', isUser && 'items-end flex flex-col')}>
        <div
          className={cn(
            'rounded-2xl px-4 py-3 shadow-xs',
            isUser
              ? 'rounded-tr-md bg-indigo-600 text-white dark:bg-indigo-500'
              : 'rounded-tl-md border border-slate-200/80 bg-white text-slate-700 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200'
          )}
        >
          {!isUser && (
            <div className="mb-1.5 flex items-center gap-2">
              <span className="text-[11px] font-semibold text-indigo-600 dark:text-indigo-400">
                {agentName}
              </span>
              <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[9px] font-medium text-slate-500 dark:bg-slate-800 dark:text-slate-400">
                Simulated
              </span>
            </div>
          )}

          {isUser ? (
            <p className="whitespace-pre-wrap text-[13.5px] leading-relaxed text-white">
              {message.content}
            </p>
          ) : (
            <FormattedContent content={message.content} />
          )}
        </div>

        <div
          className={cn(
            'flex items-center gap-2 px-1 text-[11px] text-slate-400',
            isUser && 'justify-end'
          )}
        >
          {showTimestamp && <span>{formatTime(message.timestamp)}</span>}
          {!isUser && (
            <div className="flex items-center gap-1 opacity-100 transition-opacity sm:opacity-0 sm:group-hover:opacity-100">
              <button
                type="button"
                onClick={handleCopy}
                title="Copy response"
                aria-label="Copy response"
                className="inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] text-slate-500 transition-colors hover:bg-slate-200/70 hover:text-slate-800 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-200 cursor-pointer"
              >
                {copied ? (
                  <>
                    <Check className="h-3 w-3 text-emerald-500" />
                    <span className="text-emerald-600 dark:text-emerald-400">Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3 w-3" />
                    <span>Copy</span>
                  </>
                )}
              </button>

              {isLastAssistant && onRegenerate && (
                <button
                  type="button"
                  disabled={isGenerating}
                  onClick={onRegenerate}
                  title="Regenerate response"
                  aria-label="Regenerate response"
                  className="inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] text-slate-500 transition-colors hover:bg-slate-200/70 hover:text-slate-800 disabled:opacity-50 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-200 cursor-pointer"
                >
                  <RefreshCw className="h-3 w-3" />
                  <span>Regenerate</span>
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
