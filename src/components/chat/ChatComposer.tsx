import { FileText, Mic, MicOff, Paperclip, Send, Square, X } from 'lucide-react';
import { useEffect, useRef, type ChangeEvent, type FormEvent } from 'react';
import { LANGUAGE_LABELS } from '../../config/languages.ts';
import { useSpeechRecognition } from '../../hooks/useSpeechRecognition.ts';
import type { SupportedLanguage } from '../../types/index.ts';
import { fileToBase64, formatFileSize } from '../../utils/formatters.ts';
import { Button } from '../ui/Button.tsx';

export interface ComposerAttachment {
  fileName: string;
  mimeType: string;
  size: number;
  base64Data: string;
}

export function ChatComposer({
  value,
  onChange,
  attachment,
  onAttachmentChange,
  isStreaming,
  language,
  autoDetectLanguage = true,
  onSend,
  onStop,
  onNotify,
}: {
  value: string;
  onChange: (next: string) => void;
  attachment: ComposerAttachment | null;
  onAttachmentChange: (next: ComposerAttachment | null) => void;
  isStreaming: boolean;
  language: SupportedLanguage;
  autoDetectLanguage?: boolean;
  onSend: () => void;
  onStop: () => void;
  onNotify: (type: 'success' | 'error' | 'info', text: string) => void;
}) {
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const stt = useSpeechRecognition();

  // Auto-resize multiline textarea up to 140px
  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 140)}px`;
  }, [value]);

  // Surface speech recognition errors cleanly via toast without blocking text input
  useEffect(() => {
    if (stt.error) {
      onNotify('error', stt.error);
      stt.clearError();
    }
  }, [stt, onNotify]);

  const handleFilePick = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    if (file.size > 12 * 1024 * 1024) {
      onNotify('error', 'Attachment exceeds the 12 MB limit.');
      return;
    }

    const allowed =
      file.type === 'application/pdf' ||
      file.type.startsWith('image/') ||
      file.type.startsWith('text/') ||
      file.name.endsWith('.md') ||
      file.name.endsWith('.csv');

    if (!allowed) {
      onNotify('error', 'Supported attachments: PDF, images (PNG/JPG/WebP), TXT, MD, or CSV.');
      return;
    }

    try {
      const base64Data = await fileToBase64(file);
      onAttachmentChange({
        fileName: file.name,
        mimeType: file.type || 'text/plain',
        size: file.size,
        base64Data,
      });
      onNotify('info', `Attached ${file.name}`);
    } catch {
      onNotify('error', 'Could not read the selected file.');
    }
  };

  const toggleMicrophone = async () => {
    if (stt.isListening) {
      stt.stopListening();
      textareaRef.current?.focus();
      return;
    }

    if (!stt.isVoiceInputSupported) {
      onNotify(
        'info',
        'Voice input is not supported in this browser. You can continue typing your question normally.',
      );
      return;
    }

    await stt.startListening({
      language,
      autoDetectLanguage,
      currentText: value,
      onTranscriptUpdate: (nextText) => {
        onChange(nextText);
      },
      onFinalStop: () => {
        onNotify('success', 'Speech captured in composer — edit if needed and press Send.');
        textareaRef.current?.focus();
      },
    });
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!value.trim() || isStreaming) return;
    if (stt.isListening) {
      stt.stopListening();
    }
    onSend();
  };

  const activeLangMeta = LANGUAGE_LABELS[language];

  return (
    <form
      onSubmit={handleSubmit}
      className="p-3 sm:p-4 border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 rounded-b-xl space-y-2.5"
    >
      {stt.isListening && (
        <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 text-xs text-red-700 dark:text-red-300">
          <div className="flex items-center gap-2 min-w-0">
            <span className="h-2 w-2 rounded-full bg-red-600 animate-pulse shrink-0" />
            <span className="font-medium shrink-0">
              Listening in {activeLangMeta.name} ({stt.listeningSeconds}s)
            </span>
            {stt.interimTranscript && (
              <span className="truncate italic text-red-600/80 dark:text-red-300/80">
                “{stt.interimTranscript}”
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={() => stt.stopListening()}
            className="font-semibold underline hover:no-underline cursor-pointer shrink-0"
          >
            Stop listening
          </button>
        </div>
      )}

      {attachment && (
        <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-900 text-xs">
          <div className="flex items-center gap-2 min-w-0 text-blue-800 dark:text-blue-200">
            <FileText className="h-3.5 w-3.5 shrink-0" />
            <span className="font-medium truncate">{attachment.fileName}</span>
            <span className="text-blue-600/80 dark:text-blue-300/80 tabular-nums shrink-0">
              ({formatFileSize(attachment.size)})
            </span>
          </div>
          <button
            type="button"
            onClick={() => onAttachmentChange(null)}
            aria-label="Remove attachment"
            className="p-1 rounded text-blue-700 dark:text-blue-300 hover:bg-blue-100 dark:hover:bg-blue-900/50 cursor-pointer"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      <div className="flex items-end gap-2">
        <input
          ref={fileInputRef}
          type="file"
          accept=".pdf,image/*,.txt,.md,.csv"
          onChange={handleFilePick}
          className="sr-only"
        />

        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          disabled={isStreaming}
          title="Attach PDF, image, or text document"
          aria-label="Attach file"
          className="p-2.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-blue-600 dark:hover:text-blue-400 transition-colors cursor-pointer disabled:opacity-50 shrink-0"
        >
          <Paperclip className="h-4 w-4" />
        </button>

        <button
          type="button"
          onClick={() => void toggleMicrophone()}
          disabled={isStreaming || stt.isTranscribingFallback}
          title={
            !stt.isVoiceInputSupported
              ? 'Voice input unsupported in this browser (type normally)'
              : stt.isListening
                ? 'Stop listening'
                : `Voice to text (${activeLangMeta.name})`
          }
          aria-label={stt.isListening ? 'Stop listening' : 'Start voice input'}
          className={`p-2.5 rounded-lg border transition-colors cursor-pointer disabled:opacity-50 shrink-0 ${
            stt.isListening
              ? 'border-red-500 bg-red-600 text-white hover:bg-red-700'
              : !stt.isVoiceInputSupported || stt.permissionState === 'denied'
                ? 'border-slate-200 dark:border-slate-700 text-slate-400 dark:text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800'
                : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-violet-600 dark:hover:text-violet-400'
          }`}
        >
          {!stt.isVoiceInputSupported || stt.permissionState === 'denied' ? (
            <MicOff className="h-4 w-4" />
          ) : (
            <Mic className="h-4 w-4" />
          )}
        </button>

        <textarea
          ref={textareaRef}
          rows={1}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault();
              if (value.trim() && !isStreaming) {
                if (stt.isListening) stt.stopListening();
                onSend();
              }
            }
          }}
          placeholder={
            stt.isListening
              ? `Listening in ${activeLangMeta.name}... edit or tap Stop when finished`
              : stt.isTranscribingFallback
                ? 'Transcribing recorded audio...'
                : 'Message CampusGenie (Shift+Enter for new line)...'
          }
          className="flex-1 resize-none rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50/60 dark:bg-slate-950 px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:bg-white dark:focus:bg-slate-950 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20 transition-colors leading-relaxed"
        />

        {isStreaming ? (
          <Button type="button" variant="danger" onClick={onStop} className="py-2.5">
            <Square className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Stop</span>
          </Button>
        ) : (
          <Button
            type="submit"
            disabled={!value.trim() || stt.isTranscribingFallback}
            className="py-2.5 bg-gradient-to-r from-blue-600 to-violet-600 hover:from-blue-700 hover:to-violet-700 text-white border-0"
          >
            <Send className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Send</span>
          </Button>
        )}
      </div>
    </form>
  );
}
