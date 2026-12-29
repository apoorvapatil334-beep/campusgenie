import { Check, Copy, Paperclip, RotateCcw } from 'lucide-react';
import { useState } from 'react';
import { LANGUAGE_LABELS } from '../../config/languages.ts';
import type { SpeechPlaybackStatus } from '../../hooks/useSpeechSynthesis.ts';
import type { SupportedLanguage } from '../../types/index.ts';
import { CampusLogo } from '../layout/CampusLogo.tsx';
import { MarkdownContent } from '../ui/MarkdownContent.tsx';
import { TranslateBlockButton } from '../ui/TranslateBlockButton.tsx';
import { VoicePlaybackControls } from '../ui/VoicePlaybackControls.tsx';

export interface ChatBubbleItem {
  id: string;
  sender: 'user' | 'assistant';
  text: string;
  timestamp: string;
  attachmentName?: string;
  detectedLanguage?: SupportedLanguage;
  responseLanguage?: SupportedLanguage;
}

export interface BubbleSpeechControls {
  isActive: boolean;
  status: SpeechPlaybackStatus;
  onPlay: () => void;
  onPause: () => void;
  onResume: () => void;
  onStop: () => void;
}

export function ChatMessageBubble({
  message,
  isStreaming,
  canRegenerate,
  speechControls,
  onCopy,
  onRegenerate,
}: {
  message: ChatBubbleItem;
  isStreaming?: boolean;
  canRegenerate?: boolean;
  speechControls?: BubbleSpeechControls;
  onCopy: (text: string) => void;
  onRegenerate?: () => void;
}) {
  const [copied, setCopied] = useState(false);

  const handleCopyClick = () => {
    onCopy(message.text);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  };

  if (message.sender === 'user') {
    const detectedMeta = message.detectedLanguage ? LANGUAGE_LABELS[message.detectedLanguage] : null;
    return (
      <div className="flex justify-end">
        <div className="max-w-[85%] sm:max-w-[75%] space-y-1.5 flex flex-col items-end">
          <div className="rounded-2xl rounded-br-sm bg-gradient-to-br from-blue-600 to-violet-600 text-white px-4 py-3 shadow-xs">
            {message.attachmentName && (
              <div className="mb-2 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-white/15 text-xs text-blue-50">
                <Paperclip className="h-3 w-3 shrink-0" />
                <span className="truncate max-w-[220px]">{message.attachmentName}</span>
              </div>
            )}
            <p className="text-sm whitespace-pre-wrap leading-relaxed">{message.text}</p>
          </div>
          <span className="text-[11px] text-slate-400 dark:text-slate-500 font-mono tabular-nums px-1">
            You{detectedMeta ? ` · ${detectedMeta.name}` : ''} · {message.timestamp}
          </span>
        </div>
      </div>
    );
  }

  const responseMeta = message.responseLanguage ? LANGUAGE_LABELS[message.responseLanguage] : null;

  return (
    <div className="flex justify-start items-start gap-3">
      <div className="mt-0.5 hidden sm:block shrink-0">
        <CampusLogo size={26} />
      </div>
      <div className="max-w-[90%] sm:max-w-[80%] space-y-2 min-w-0">
        <div className="rounded-2xl rounded-tl-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 px-4 py-3.5 shadow-xs space-y-3">
          {message.text ? (
            <MarkdownContent content={message.text} />
          ) : (
            <div className="flex items-center gap-1.5 py-1.5" aria-label="CampusGenie is thinking">
              <span className="h-2 w-2 rounded-full bg-blue-600 dark:bg-blue-400 animate-bounce [animation-delay:-0.3s]" />
              <span className="h-2 w-2 rounded-full bg-indigo-600 dark:bg-indigo-400 animate-bounce [animation-delay:-0.15s]" />
              <span className="h-2 w-2 rounded-full bg-violet-600 dark:bg-violet-400 animate-bounce" />
              <span className="ml-2 text-xs text-slate-500 dark:text-slate-400">
                Thinking...
              </span>
            </div>
          )}

          {message.text && !isStreaming && (
            <div className="pt-2 border-t border-slate-100 dark:border-slate-800/80">
              <TranslateBlockButton sourceText={message.text} kind="academic" compact />
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 px-1">
          <span className="text-[11px] text-slate-400 dark:text-slate-500 font-mono tabular-nums">
            CampusGenie{responseMeta ? ` · ${responseMeta.name} (${responseMeta.nativeName})` : ''} · {message.timestamp}
          </span>

          {message.text && !isStreaming && (
            <div className="flex flex-wrap items-center gap-1.5">
              {speechControls && (
                <VoicePlaybackControls
                  isActive={speechControls.isActive}
                  status={speechControls.status}
                  onPlay={speechControls.onPlay}
                  onPause={speechControls.onPause}
                  onResume={speechControls.onResume}
                  onStop={speechControls.onStop}
                  compact
                  playLabel="Listen"
                />
              )}

              <button
                type="button"
                onClick={handleCopyClick}
                className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-medium text-slate-500 dark:text-slate-400 hover:text-blue-600 dark:hover:text-blue-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
              >
                {copied ? <Check className="h-3 w-3 text-emerald-600" /> : <Copy className="h-3 w-3" />}
                <span>{copied ? 'Copied' : 'Copy'}</span>
              </button>

              {canRegenerate && onRegenerate && (
                <button
                  type="button"
                  onClick={onRegenerate}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-medium text-slate-500 dark:text-slate-400 hover:text-violet-600 dark:hover:text-violet-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                >
                  <RotateCcw className="h-3 w-3" />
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
