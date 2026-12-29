import { Mic, MicOff, Send, Sparkles, Square, Trash2, Volume2 } from 'lucide-react';
import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Button } from '../components/ui/Button.tsx';
import { EmptyState } from '../components/ui/EmptyState.tsx';
import { SelectField } from '../components/ui/FormFields.tsx';
import { LanguageSelector } from '../components/ui/LanguageSelector.tsx';
import { Surface } from '../components/ui/Surface.tsx';
import { TranslateBlockButton } from '../components/ui/TranslateBlockButton.tsx';
import { VoicePlaybackControls } from '../components/ui/VoicePlaybackControls.tsx';
import { LANGUAGE_LABELS, SUPPORTED_LANGUAGES } from '../config/languages.ts';
import { useAuth } from '../hooks/useAuth.tsx';
import { useLanguage } from '../hooks/useLanguage.tsx';
import { useSpeechRecognition } from '../hooks/useSpeechRecognition.ts';
import {
  useSpeechSynthesis,
  type SpeechEnginePreference,
} from '../hooks/useSpeechSynthesis.ts';
import { generateVoiceReply } from '../services/aiService.ts';
import type { SupportedLanguage, TtsVoiceName } from '../types/index.ts';

interface VoiceTurn {
  id: string;
  transcript: string;
  reply: string;
  detectedLanguage?: SupportedLanguage;
  targetLanguage: SupportedLanguage;
  neuralAudioUrl?: string;
}

export function VoiceAssistantPage() {
  const { user, isEmailVerified, profile } = useAuth();
  const { language, setLanguage, autoDetectInput, setAutoDetectInput } = useLanguage();

  const [voicePersona, setVoicePersona] = useState<TtsVoiceName>(profile?.voiceName || 'Kore');
  const [recognizedText, setRecognizedText] = useState('');
  const [autoSendOnStop, setAutoSendOnStop] = useState(false);
  const [autoSpeakReply, setAutoSpeakReply] = useState(true);
  const [isGenerating, setIsGenerating] = useState(false);
  const [turns, setTurns] = useState<VoiceTurn[]>([]);
  const [pageError, setPageError] = useState<string | null>(null);

  const stt = useSpeechRecognition();
  const tts = useSpeechSynthesis();

  useEffect(() => {
    if (profile?.voiceName) {
      setVoicePersona(profile.voiceName);
    }
  }, [profile]);

  const matchingBrowserVoices = useMemo(
    () => tts.getVoicesForLanguage(language),
    [language, tts],
  );

  // Sync selected browser voice URI when switching language if current selection doesn't match
  useEffect(() => {
    if (matchingBrowserVoices.length === 0) {
      if (tts.selectedVoiceURI) {
        tts.setSelectedVoiceURI('');
      }
      return;
    }
    const stillValid = matchingBrowserVoices.some(
      (v) => v.voiceURI === tts.selectedVoiceURI,
    );
    if (!stillValid) {
      tts.setSelectedVoiceURI(matchingBrowserVoices[0].voiceURI);
    }
  }, [matchingBrowserVoices, tts]);

  const submitVoiceQuery = async (rawPrompt: string) => {
    const clean = rawPrompt.trim();
    if (!clean || isGenerating) return;

    if (!user || !isEmailVerified) {
      setPageError('Please sign in with a verified CampusGenie account to ask the AI Voice Assistant.');
      return;
    }

    setPageError(null);
    tts.clearError();
    setIsGenerating(true);

    try {
      const voiceResult = await generateVoiceReply({
        transcript: clean,
        role: profile?.role || 'student',
        language,
        autoDetectLanguage: autoDetectInput,
      });

      const activeSpeechLang = voiceResult.targetLanguage || language;
      const turnId = `vt-${Date.now()}`;
      const newTurn: VoiceTurn = {
        id: turnId,
        transcript: clean,
        reply: voiceResult.reply,
        detectedLanguage: voiceResult.detectedLanguage,
        targetLanguage: activeSpeechLang,
      };

      setTurns((prev) => [newTurn, ...prev]);
      setRecognizedText('');

      if (autoSpeakReply) {
        const cachedUrl = await tts.speak({
          id: turnId,
          text: voiceResult.reply,
          language: activeSpeechLang,
          voicePersona,
          voiceURI: tts.selectedVoiceURI || undefined,
        });
        if (cachedUrl) {
          setTurns((prev) =>
            prev.map((item) =>
              item.id === turnId ? { ...item, neuralAudioUrl: cachedUrl } : item,
            ),
          );
        }
      }
    } catch (err) {
      setPageError(
        err instanceof Error
          ? err.message
          : 'Unable to generate a voice response right now. Please try again.',
      );
    } finally {
      setIsGenerating(false);
    }
  };

  const handleToggleListening = async () => {
    setPageError(null);
    stt.clearError();

    if (stt.isListening) {
      stt.stopListening();
      return;
    }

    await stt.startListening({
      language,
      autoDetectLanguage: autoDetectInput,
      currentText: recognizedText,
      onTranscriptUpdate: (updated) => {
        setRecognizedText(updated);
      },
      onFinalStop: (finalText) => {
        if (autoSendOnStop && finalText.trim()) {
          void submitVoiceQuery(finalText);
        }
      },
    });
  };

  const handleFormSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (stt.isListening) {
      stt.stopListening();
    }
    void submitVoiceQuery(recognizedText);
  };

  const handlePlayTurn = async (turn: VoiceTurn) => {
    const cachedUrl = await tts.speak({
      id: turn.id,
      text: turn.reply,
      language: turn.targetLanguage,
      voicePersona,
      voiceURI: tts.selectedVoiceURI || undefined,
      preSynthesizedUrl: turn.neuralAudioUrl,
    });
    if (cachedUrl && !turn.neuralAudioUrl) {
      setTurns((prev) =>
        prev.map((item) =>
          item.id === turn.id ? { ...item, neuralAudioUrl: cachedUrl } : item,
        ),
      );
    }
  };

  const activeTurn = turns.find((t) => t.id === tts.activeId) || null;
  const combinedError = pageError || stt.error || tts.error;
  const activeLangMeta = LANGUAGE_LABELS[language];

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Left: Voice Input, Editable Recognized Text & Voice Output Settings */}
      <Surface className="lg:col-span-5 space-y-5">
        <div>
          <h1 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
            AI Voice Assistant
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Speak naturally, review or edit recognized speech, and listen in your preferred campus language.
          </p>
        </div>

        {/* Language & Auto-detect */}
        <LanguageSelector
          id="voice-language"
          label="Spoken & Response Language"
          value={language}
          onChange={setLanguage}
          showAutoDetect
          autoDetect={autoDetectInput}
          onAutoDetectChange={setAutoDetectInput}
        />

        {/* Microphone Capture Pad */}
        <div className="p-5 rounded-xl bg-slate-50 dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800 flex flex-col items-center text-center">
          <button
            type="button"
            onClick={() => void handleToggleListening()}
            disabled={!stt.isVoiceInputSupported || stt.isTranscribingFallback || isGenerating}
            className={`h-20 w-20 rounded-full flex items-center justify-center transition-all cursor-pointer disabled:opacity-50 ${
              stt.isListening
                ? 'bg-red-600 hover:bg-red-700 text-white ring-4 ring-red-500/25'
                : 'bg-gradient-to-br from-blue-600 to-violet-600 hover:from-blue-700 hover:to-violet-700 text-white shadow-sm'
            }`}
            aria-label={stt.isListening ? 'Stop listening' : 'Start listening'}
          >
            {!stt.isVoiceInputSupported ? (
              <MicOff className="h-7 w-7" />
            ) : stt.isListening ? (
              <Square className="h-7 w-7" />
            ) : (
              <Mic className="h-8 w-8" />
            )}
          </button>

          <p className="mt-3.5 text-sm font-medium text-slate-900 dark:text-slate-100">
            {!stt.isVoiceInputSupported
              ? 'Voice input unavailable in this browser'
              : stt.isListening
                ? `Listening in ${activeLangMeta.name}... ${stt.listeningSeconds}s (Tap to stop)`
                : stt.isTranscribingFallback
                  ? 'Converting recorded audio to text...'
                  : isGenerating
                    ? 'Generating CampusGenie response...'
                    : 'Tap microphone to start listening'}
          </p>

          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {stt.isWebSpeechSupported
              ? 'Live Web Speech recognition active — recognized words appear below for editing.'
              : stt.isMediaRecorderSupported
                ? 'Web Speech API unavailable here — using audio recording fallback.'
                : 'Type your question directly in the text box below anytime.'}
          </p>

          {stt.permissionState === 'denied' && (
            <p className="mt-2 text-xs text-amber-700 dark:text-amber-300">
              Microphone permission is blocked in your browser. Enable mic access or edit/type text below.
            </p>
          )}
        </div>

        {/* Recognized Text Display & Editor */}
        <form onSubmit={handleFormSubmit} className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <label
              htmlFor="voice-recognized-text"
              className="text-xs font-medium text-slate-700 dark:text-slate-300"
            >
              Recognized Speech (Editable)
            </label>
            {recognizedText && (
              <button
                type="button"
                onClick={() => setRecognizedText('')}
                disabled={stt.isListening || isGenerating}
                className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-500 hover:text-red-600 dark:text-slate-400 dark:hover:text-red-400 cursor-pointer disabled:opacity-50"
              >
                <Trash2 className="h-3 w-3" />
                <span>Clear</span>
              </button>
            )}
          </div>

          <textarea
            id="voice-recognized-text"
            rows={4}
            value={recognizedText}
            onChange={(e) => setRecognizedText(e.target.value)}
            disabled={isGenerating}
            placeholder={`Speak in ${activeLangMeta.name} (${activeLangMeta.nativeName}) or type your campus question here...`}
            className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20 leading-relaxed"
          />

          {stt.interimTranscript && (
            <p className="text-xs text-blue-600 dark:text-blue-400 italic">
              Hearing: “{stt.interimTranscript}”
            </p>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3">
            <label className="inline-flex items-center gap-2 text-xs text-slate-600 dark:text-slate-400 cursor-pointer">
              <input
                type="checkbox"
                checked={autoSendOnStop}
                onChange={(e) => setAutoSendOnStop(e.target.checked)}
                className="h-3.5 w-3.5 rounded border-slate-300 text-blue-600 focus:ring-blue-600"
              />
              <span>Auto-send when I stop speaking</span>
            </label>

            <Button
              type="submit"
              variant="purple"
              disabled={!recognizedText.trim() || isGenerating || stt.isTranscribingFallback}
              loading={isGenerating}
            >
              <Send className="h-3.5 w-3.5" />
              <span>Ask CampusGenie</span>
            </Button>
          </div>
        </form>

        {/* Voice Output Configuration */}
        <div className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-3.5">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Voice Output Settings
            </p>
            <label className="inline-flex items-center gap-1.5 text-xs text-slate-600 dark:text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={autoSpeakReply}
                onChange={(e) => setAutoSpeakReply(e.target.checked)}
                className="h-3.5 w-3.5 rounded border-slate-300 text-blue-600 focus:ring-blue-600"
              />
              <span>Auto-speak replies</span>
            </label>
          </div>

          <SelectField
            id="voice-engine"
            label="Speech Playback Engine"
            value={tts.enginePreference}
            onChange={(e) =>
              tts.setEnginePreference(e.target.value as SpeechEnginePreference)
            }
          >
            <option value="auto">Auto (Browser Voice + Neural Fallback)</option>
            <option value="browser" disabled={!tts.isBrowserTtsSupported}>
              Browser Web Speech API {!tts.isBrowserTtsSupported ? '(Unsupported)' : ''}
            </option>
            <option value="neural">CampusGenie Neural Voice (All 5 Languages)</option>
          </SelectField>

          {tts.enginePreference !== 'neural' && tts.isBrowserTtsSupported && (
            <div className="space-y-1.5">
              <SelectField
                id="browser-voice-select"
                label={`Available ${activeLangMeta.name} Browser Voices`}
                value={tts.selectedVoiceURI}
                onChange={(e) => tts.setSelectedVoiceURI(e.target.value)}
                disabled={matchingBrowserVoices.length === 0}
              >
                {matchingBrowserVoices.length === 0 ? (
                  <option value="">
                    No OS/browser voice installed for {activeLangMeta.name} — Neural fallback ready
                  </option>
                ) : (
                  matchingBrowserVoices.map((v) => (
                    <option key={v.voiceURI} value={v.voiceURI}>
                      {v.name} ({v.lang})
                    </option>
                  ))
                )}
              </SelectField>

              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Detected browser voices:{' '}
                {SUPPORTED_LANGUAGES.map(
                  (l) => `${l.code.toUpperCase()} (${tts.languageVoiceCounts[l.code]})`,
                ).join(' · ')}
              </p>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <SelectField
              id="voice-persona"
              label="Neural Voice Persona"
              value={voicePersona}
              onChange={(e) => setVoicePersona(e.target.value as TtsVoiceName)}
            >
              <option value="Kore">Kore — Balanced</option>
              <option value="Puck">Puck — Bright</option>
              <option value="Charon">Charon — Steady</option>
              <option value="Fenrir">Fenrir — Deep</option>
              <option value="Zephyr">Zephyr — Warm</option>
            </SelectField>

            <SelectField
              id="voice-rate"
              label="Speech Speed"
              value={String(tts.rate)}
              onChange={(e) => tts.setRate(Number(e.target.value))}
            >
              <option value="0.85">0.85x (Slower)</option>
              <option value="1">1.0x (Normal)</option>
              <option value="1.15">1.15x (Brisk)</option>
              <option value="1.25">1.25x (Fast)</option>
            </SelectField>
          </div>
        </div>
      </Surface>

      {/* Right: Playback Status, Error Banner & Spoken Conversation History */}
      <div className="lg:col-span-7 space-y-4">
        {combinedError && (
          <div className="p-4 rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 text-xs text-red-700 dark:text-red-300 flex items-start justify-between gap-3">
            <span>{combinedError}</span>
            <button
              type="button"
              onClick={() => {
                setPageError(null);
                stt.clearError();
                tts.clearError();
              }}
              className="font-medium underline shrink-0 cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        )}

        {/* Active Playback Control Bar */}
        {activeTurn && tts.status !== 'idle' && (
          <Surface padding="sm" className="border-blue-300 dark:border-blue-800 bg-blue-50/60 dark:bg-blue-950/30">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-xs font-semibold text-blue-700 dark:text-blue-300">
                  {tts.status === 'loading'
                    ? 'Preparing spoken response...'
                    : tts.status === 'paused'
                      ? 'Playback Paused'
                      : 'Now Speaking'}
                  {` · ${LANGUAGE_LABELS[activeTurn.targetLanguage].name}`}
                </p>
                <p className="text-xs text-slate-600 dark:text-slate-300 truncate max-w-md">
                  {activeTurn.reply}
                </p>
              </div>
              <VoicePlaybackControls
                isActive
                status={tts.status}
                onPlay={() => void handlePlayTurn(activeTurn)}
                onPause={tts.pause}
                onResume={tts.resume}
                onStop={tts.stop}
                engineLabel={
                  tts.activeEngineUsed === 'browser'
                    ? 'Web Speech'
                    : tts.activeEngineUsed === 'neural'
                      ? 'Neural Voice'
                      : null
                }
              />
            </div>
          </Surface>
        )}

        {turns.length === 0 ? (
          <Surface>
            <EmptyState
              icon={<Volume2 className="h-5 w-5" />}
              title="Ready for Voice Conversation"
              description="Tap the microphone button to start listening in English, Kannada, Hindi, Tamil, or Telugu. Recognized speech appears in the editable box so you can refine it before asking CampusGenie."
            />
          </Surface>
        ) : (
          turns.map((turn) => {
            const isThisActive = tts.activeId === turn.id;
            return (
              <Surface key={turn.id} className="space-y-4">
                <div>
                  <p className="text-xs font-medium text-blue-600 dark:text-blue-400">
                    You Asked
                    {turn.detectedLanguage
                      ? ` · Detected: ${LANGUAGE_LABELS[turn.detectedLanguage].name}`
                      : ''}
                  </p>
                  <p className="mt-1 text-sm font-medium text-slate-900 dark:text-slate-100">
                    {turn.transcript}
                  </p>
                </div>

                <div className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-xs font-medium text-violet-700 dark:text-violet-400 inline-flex items-center gap-1.5">
                      <Sparkles className="h-3.5 w-3.5" />
                      <span>
                        CampusGenie · {LANGUAGE_LABELS[turn.targetLanguage].name} (
                        {LANGUAGE_LABELS[turn.targetLanguage].nativeName})
                      </span>
                    </p>

                    <VoicePlaybackControls
                      isActive={isThisActive}
                      status={tts.status}
                      onPlay={() => void handlePlayTurn(turn)}
                      onPause={tts.pause}
                      onResume={tts.resume}
                      onStop={tts.stop}
                      playLabel="Play"
                      engineLabel={
                        isThisActive && tts.activeEngineUsed === 'browser'
                          ? 'Web Speech'
                          : isThisActive && tts.activeEngineUsed === 'neural'
                            ? 'Neural Voice'
                            : null
                      }
                    />
                  </div>

                  <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed whitespace-pre-wrap">
                    {turn.reply}
                  </p>

                  <TranslateBlockButton
                    sourceText={turn.reply}
                    kind="general"
                    renderMarkdown={false}
                    compact
                  />
                </div>
              </Surface>
            );
          })
        )}
      </div>
    </div>
  );
}
