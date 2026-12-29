import { Plus, Trash2, Volume2 } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { ChatComposer, type ComposerAttachment } from '../components/chat/ChatComposer.tsx';
import { ChatMessageBubble, type ChatBubbleItem } from '../components/chat/ChatMessageBubble.tsx';
import { ChatWelcomeState } from '../components/chat/ChatWelcomeState.tsx';
import { Button } from '../components/ui/Button.tsx';
import { LanguageSelector } from '../components/ui/LanguageSelector.tsx';
import { Surface } from '../components/ui/Surface.tsx';
import { ToastBanner, type ToastMessage } from '../components/ui/ToastBanner.tsx';
import { LANGUAGE_LABELS, detectLanguageSignalsClient } from '../config/languages.ts';
import { useAuth } from '../hooks/useAuth.tsx';
import { useLanguage } from '../hooks/useLanguage.tsx';
import { useSpeechSynthesis } from '../hooks/useSpeechSynthesis.ts';
import {
  createLocalChatSession,
  getLocalChatMessages,
  getLocalChatSessions,
  getOfflineChatbotReply,
  saveLocalChatMessages,
  type LocalChatMessage,
  type LocalChatSession,
} from '../services/offlineChatbot.ts';
import type { SupportedLanguage, TonePreference, UserRole } from '../types/index.ts';
import { formatTimestamp } from '../utils/formatters.ts';

function formatCurrentTime(): string {
  return new Date().toLocaleTimeString(undefined, {
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function ChatbotPage() {
  const { profile } = useAuth();
  const { language, setLanguage, autoDetectInput, setAutoDetectInput } = useLanguage();
  const [searchParams, setSearchParams] = useSearchParams();

  const [role, setRole] = useState<UserRole>(profile?.role || 'student');
  const [tone, setTone] = useState<TonePreference>(profile?.preferredTone || 'academic');
  const [sessions, setSessions] = useState<LocalChatSession[]>([]);
  const [activeSessionId, setActiveSessionId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatBubbleItem[]>([]);
  const [input, setInput] = useState('');
  const [attachment, setAttachment] = useState<ComposerAttachment | null>(null);
  const [isThinking, setIsThinking] = useState(false);
  const [autoSpeak, setAutoSpeak] = useState(false);
  const [toast, setToast] = useState<ToastMessage | null>(null);

  const tts = useSpeechSynthesis();
  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const timerRef = useRef<number | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const notify = useCallback(
    (
      type: 'success' | 'error' | 'info',
      text: string,
      action?: { actionLabel: string; onAction: () => void },
    ) => {
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
      setToast({
        id: `${Date.now()}`,
        type,
        text,
        actionLabel: action?.actionLabel,
        onAction: action?.onAction,
      });
      if (!action) {
        toastTimerRef.current = window.setTimeout(() => setToast(null), 3000);
      }
    },
    [],
  );

  useEffect(() => {
    if (profile) {
      setRole(profile.role);
      setTone(profile.preferredTone);
    }
  }, [profile]);

  const handleSelectSession = useCallback((sessionId: string) => {
    if (timerRef.current) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    setIsThinking(false);
    setActiveSessionId(sessionId);
    const loaded = getLocalChatMessages(sessionId);
    setMessages(
      loaded.map((m) => ({
        id: m.id,
        sender: m.sender,
        text: m.text,
        timestamp: m.timestamp,
      })),
    );
  }, []);

  const handleNewChat = useCallback(() => {
    if (timerRef.current) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    setIsThinking(false);
    tts.stop();
    setActiveSessionId(null);
    setMessages([]);
    setAttachment(null);
    setToast(null);
    setSearchParams({}, { replace: true });
  }, [tts.stop, setSearchParams]);

  // Clear any pending reply or toast timer on unmount
  useEffect(() => {
    return () => {
      if (timerRef.current) window.clearTimeout(timerRef.current);
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    };
  }, []);

  // Initial load once on mount
  useEffect(() => {
    const list = getLocalChatSessions();
    setSessions(list);
    const sessionParam = searchParams.get('session');
    const targetId = sessionParam || (list.length > 0 ? list[0].id : null);
    if (targetId) {
      setActiveSessionId(targetId);
      const savedMsgs = getLocalChatMessages(targetId);
      setMessages(
        savedMsgs.map((m) => ({
          id: m.id,
          sender: m.sender,
          text: m.text,
          timestamp: m.timestamp,
        })),
      );
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Handle URL navigation changes (?session= or ?new=)
  const sessionParam = searchParams.get('session');
  const newParam = searchParams.get('new');

  useEffect(() => {
    if (newParam) {
      handleNewChat();
    } else if (sessionParam && sessionParam !== activeSessionId) {
      handleSelectSession(sessionParam);
    }
  }, [sessionParam, newParam, activeSessionId, handleNewChat, handleSelectSession]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isThinking]);

  const handleLanguageChange = (nextLang: SupportedLanguage) => {
    setLanguage(nextLang);
    const label = LANGUAGE_LABELS[nextLang];
    if (messages.length > 0) {
      notify('info', `Language set to ${label.name} (${label.nativeName}).`);
    }
  };

  const sendPrompt = (promptText: string) => {
    const trimmed = promptText.trim();
    if (!trimmed || isThinking) return;

    const currentAttachment = attachment;
    setInput('');
    setAttachment(null);

    const nowTime = formatCurrentTime();
    const userMsgId = `u-${Date.now()}`;
    const assistantMsgId = `a-${Date.now() + 1}`;
    const localSignals = detectLanguageSignalsClient(trimmed);

    // Ensure session exists in localStorage
    let currentSessionId = activeSessionId;
    if (!currentSessionId) {
      const newSess = createLocalChatSession(trimmed.slice(0, 50), role);
      currentSessionId = newSess.id;
      setActiveSessionId(currentSessionId);
      setSessions(getLocalChatSessions());
    }

    const updatedUserList: ChatBubbleItem[] = [
      ...messages,
      {
        id: userMsgId,
        sender: 'user',
        text: trimmed,
        timestamp: nowTime,
        attachmentName: currentAttachment?.fileName,
        detectedLanguage: localSignals.detectedInputLanguage ?? undefined,
      },
      {
        id: assistantMsgId,
        sender: 'assistant',
        text: '', // Empty text triggers Thinking animation
        timestamp: nowTime,
        responseLanguage: localSignals.explicitTargetLanguage ?? language,
      },
    ];

    setMessages(updatedUserList);
    setIsThinking(true);

    // Rule-based offline reply computed immediately
    const replyText = getOfflineChatbotReply(trimmed);

    // Exactly 1000ms thinking delay (never more than 1 second)
    if (timerRef.current) window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(() => {
      setMessages((prev) => {
        const completed = prev.map((m) =>
          m.id === assistantMsgId ? { ...m, text: replyText } : m,
        );

        // Save to localStorage only
        const persistentItems: LocalChatMessage[] = completed.map((c) => ({
          id: c.id,
          sessionId: currentSessionId!,
          sender: c.sender,
          text: c.text,
          timestamp: c.timestamp,
        }));
        saveLocalChatMessages(currentSessionId!, persistentItems);

        return completed;
      });

      setIsThinking(false);
      timerRef.current = null;

      if (autoSpeak && replyText) {
        void tts.speak({
          id: assistantMsgId,
          text: replyText,
          language,
        });
      }
    }, 1000);
  };

  const handleRegenerate = (assistantIndex: number) => {
    if (isThinking) return;
    const precedingUserMsg = [...messages.slice(0, assistantIndex)]
      .reverse()
      .find((m) => m.sender === 'user');
    if (!precedingUserMsg) return;

    const replyText = getOfflineChatbotReply(precedingUserMsg.text);
    setIsThinking(true);

    setMessages((prev) =>
      prev.map((m, idx) =>
        idx === assistantIndex ? { ...m, text: '', timestamp: formatCurrentTime() } : m,
      ),
    );

    if (timerRef.current) window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(() => {
      setMessages((prev) => {
        const updated = prev.map((m, idx) =>
          idx === assistantIndex ? { ...m, text: replyText } : m,
        );
        if (activeSessionId) {
          saveLocalChatMessages(
            activeSessionId,
            updated.map((u) => ({
              id: u.id,
              sessionId: activeSessionId,
              sender: u.sender,
              text: u.text,
              timestamp: u.timestamp,
            })),
          );
        }
        return updated;
      });
      setIsThinking(false);
      timerRef.current = null;
      notify('info', 'Response regenerated.');
    }, 1000);
  };

  const handleClearConversation = () => {
    if (timerRef.current) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    setIsThinking(false);
    tts.stop();
    if (activeSessionId) {
      saveLocalChatMessages(activeSessionId, []);
    }
    setMessages([]);
    setAttachment(null);
    notify('info', 'Conversation cleared.');
  };

  const handleCopyResponse = (text: string) => {
    navigator.clipboard
      .writeText(text)
      .then(() => notify('success', 'Response copied to clipboard.'))
      .catch(() => notify('error', 'Clipboard access denied.'));
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Offline Local Sessions Drawer (Desktop) */}
      <Surface padding="sm" className="hidden lg:flex lg:col-span-3 flex-col space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
              Offline Threads
            </h2>
            <span className="px-1.5 py-0.5 rounded text-[10px] font-semibold bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
              Local
            </span>
          </div>
          <Button size="sm" variant="outline" onClick={handleNewChat}>
            <Plus className="h-3.5 w-3.5" />
            <span>New</span>
          </Button>
        </div>

        {sessions.length === 0 ? (
          <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
            All conversations are saved offline in your browser's localStorage.
          </p>
        ) : (
          <ul className="space-y-1 max-h-[520px] overflow-y-auto">
            {sessions.map((s) => (
              <li key={s.id}>
                <button
                  type="button"
                  onClick={() => {
                    handleSelectSession(s.id);
                    setSearchParams({ session: s.id }, { replace: true });
                  }}
                  className={`w-full text-left px-3 py-2.5 rounded-lg transition-colors cursor-pointer ${
                    activeSessionId === s.id
                      ? 'bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300'
                      : 'hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300'
                  }`}
                >
                  <p className="text-xs font-medium truncate">{s.title}</p>
                  <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400 truncate">
                    {formatTimestamp(s.updatedAt)}
                  </p>
                </button>
              </li>
            ))}
          </ul>
        )}
      </Surface>

      {/* Main Chat Workspace */}
      <Surface padding="none" className="lg:col-span-9 flex flex-col min-h-[650px] h-[calc(100vh-11rem)]">
        {/* Chat Action Header */}
        <div className="px-4 sm:px-5 py-3 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg">
            {(['student', 'faculty', 'admin'] as UserRole[]).map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => setRole(r)}
                className={`px-3 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  role === r
                    ? 'bg-white dark:bg-slate-900 text-blue-700 dark:text-blue-400 shadow-xs'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {r === 'admin' ? 'Administrator' : r.charAt(0).toUpperCase() + r.slice(1)}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <LanguageSelector
              id="chat-language"
              label="Response Language"
              value={language}
              onChange={handleLanguageChange}
              compact
              showAutoDetect
              autoDetect={autoDetectInput}
              onAutoDetectChange={setAutoDetectInput}
            />

            <div className="flex items-center gap-2">
              <label htmlFor="chat-tone" className="text-xs font-medium text-slate-500 dark:text-slate-400 hidden sm:inline">
                Tone
              </label>
              <select
                id="chat-tone"
                value={tone}
                onChange={(e) => setTone(e.target.value as TonePreference)}
                className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-1.5 text-xs text-slate-800 dark:text-slate-200"
              >
                <option value="academic">Academic</option>
                <option value="concise">Concise</option>
                <option value="socratic">Socratic</option>
              </select>
            </div>

            <button
              type="button"
              onClick={() => {
                const next = !autoSpeak;
                setAutoSpeak(next);
                if (!next) tts.stop();
                notify('info', next ? 'Auto-speak enabled for replies.' : 'Auto-speak turned off.');
              }}
              aria-pressed={autoSpeak}
              title="Automatically read responses aloud"
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-medium transition-colors cursor-pointer ${
                autoSpeak
                  ? 'border-blue-500 bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300'
                  : 'border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-600 dark:text-slate-300 hover:border-blue-400'
              }`}
            >
              <Volume2 className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Auto-speak</span>
            </button>

            {messages.length > 0 && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={handleClearConversation}
                title="Clear conversation"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Clear</span>
              </Button>
            )}
          </div>
        </div>

        {/* Toast Notification Slot */}
        {toast && (
          <div className="px-4 sm:px-5 pt-3">
            <ToastBanner toast={toast} onDismiss={() => setToast(null)} />
          </div>
        )}

        {/* Scrollable Conversation Area */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-5 bg-slate-50/40 dark:bg-slate-950/30">
          {messages.length === 0 ? (
            <ChatWelcomeState role={role} language={language} onSelectPrompt={(p) => sendPrompt(p)} />
          ) : (
            messages.map((msg, idx) => {
              const isLastAssistant =
                msg.sender === 'assistant' && idx === messages.length - 1;
              return (
                <ChatMessageBubble
                  key={msg.id}
                  message={msg}
                  isStreaming={isThinking && isLastAssistant}
                  canRegenerate={msg.sender === 'assistant' && idx > 0}
                  speechControls={
                    msg.sender === 'assistant'
                      ? {
                          isActive: tts.activeId === msg.id,
                          status: tts.status,
                          onPlay: () =>
                            void tts.speak({
                              id: msg.id,
                              text: msg.text,
                              language: msg.responseLanguage || language,
                            }),
                          onPause: tts.pause,
                          onResume: tts.resume,
                          onStop: tts.stop,
                        }
                      : undefined
                  }
                  onCopy={handleCopyResponse}
                  onRegenerate={() => handleRegenerate(idx)}
                />
              );
            })
          )}
          <div ref={messagesEndRef} />
        </div>

        {/* Multiline Composer */}
        <ChatComposer
          value={input}
          onChange={setInput}
          attachment={attachment}
          onAttachmentChange={setAttachment}
          isStreaming={isThinking}
          language={language}
          autoDetectLanguage={autoDetectInput}
          onSend={() => sendPrompt(input)}
          onStop={() => {
            if (timerRef.current) {
              window.clearTimeout(timerRef.current);
              timerRef.current = null;
            }
            setIsThinking(false);
            notify('info', 'Generation stopped.');
          }}
          onNotify={notify}
        />
      </Surface>
    </div>
  );
}
