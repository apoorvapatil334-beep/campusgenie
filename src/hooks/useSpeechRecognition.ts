import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { LANGUAGE_LABELS } from '../config/languages.ts';
import { auth } from '../config/firebase.ts';
import { transcribeVoiceAudio } from '../services/aiService.ts';
import type { SupportedLanguage } from '../types/index.ts';
import { fileToBase64 } from '../utils/formatters.ts';

interface SpeechRecognitionAlternativeLike {
  transcript: string;
  confidence?: number;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  length: number;
  [index: number]: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: {
    length: number;
    [index: number]: SpeechRecognitionResultLike;
  };
}

interface SpeechRecognitionErrorEventLike {
  error: string;
  message?: string;
}

interface SpeechRecognitionInstanceLike {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  maxAlternatives: number;
  onstart: (() => void) | null;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

type SpeechRecognitionConstructorLike = new () => SpeechRecognitionInstanceLike;

export type MicPermissionState = 'granted' | 'denied' | 'prompt' | 'unsupported' | 'unknown';

function getSpeechRecognitionCtor(): SpeechRecognitionConstructorLike | null {
  if (typeof window === 'undefined') return null;
  const win = window as unknown as {
    SpeechRecognition?: SpeechRecognitionConstructorLike;
    webkitSpeechRecognition?: SpeechRecognitionConstructorLike;
  };
  return win.SpeechRecognition || win.webkitSpeechRecognition || null;
}

function hasMediaRecorderSupport(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof navigator !== 'undefined' &&
    Boolean(navigator.mediaDevices?.getUserMedia) &&
    typeof window.MediaRecorder !== 'undefined'
  );
}

function combineTranscriptParts(base: string, finalized: string, interim: string): string {
  const spoken = [finalized.trim(), interim.trim()].filter(Boolean).join(' ').trim();
  if (!base.trim()) return spoken;
  if (!spoken) return base;
  return `${base.trimEnd()} ${spoken}`;
}

export function useSpeechRecognition() {
  const isWebSpeechSupported = Boolean(getSpeechRecognitionCtor());
  const isMediaRecorderSupported = hasMediaRecorderSupport();
  const isVoiceInputSupported = isWebSpeechSupported || isMediaRecorderSupported;

  const [isListening, setIsListening] = useState(false);
  const [isTranscribingFallback, setIsTranscribingFallback] = useState(false);
  const [activeEngine, setActiveEngine] = useState<'web-speech' | 'media-fallback' | null>(null);
  const [interimTranscript, setInterimTranscript] = useState('');
  const [listeningSeconds, setListeningSeconds] = useState(0);
  const [permissionState, setPermissionState] = useState<MicPermissionState>(
    isVoiceInputSupported ? 'unknown' : 'unsupported',
  );
  const [error, setError] = useState<string | null>(null);

  const recognitionRef = useRef<SpeechRecognitionInstanceLike | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<number | null>(null);
  const manualStopRef = useRef(false);
  const baseTextRef = useRef('');
  const finalizedTextRef = useRef('');
  const latestCombinedRef = useRef('');
  const onStopCallbackRef = useRef<((finalText: string) => void) | undefined>(undefined);

  useEffect(() => {
    if (!isVoiceInputSupported) {
      setPermissionState('unsupported');
      return;
    }

    let cancelled = false;
    if (navigator.permissions?.query) {
      navigator.permissions
        .query({ name: 'microphone' as PermissionName })
        .then((status) => {
          if (cancelled) return;
          setPermissionState(status.state as MicPermissionState);
          status.onchange = () => {
            if (!cancelled) {
              setPermissionState(status.state as MicPermissionState);
            }
          };
        })
        .catch(() => {
          // Safari and some browsers do not allow querying microphone permission
        });
    }

    return () => {
      cancelled = true;
    };
  }, [isVoiceInputSupported]);

  const stopTimer = useCallback(() => {
    if (timerRef.current) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    setListeningSeconds(0);
  }, []);

  const cleanup = useCallback(() => {
    stopTimer();
    if (recognitionRef.current) {
      try {
        recognitionRef.current.onstart = null;
        recognitionRef.current.onresult = null;
        recognitionRef.current.onerror = null;
        recognitionRef.current.onend = null;
        recognitionRef.current.abort();
      } catch {
        // Ignore cleanup errors
      }
      recognitionRef.current = null;
    }
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      try {
        mediaRecorderRef.current.stop();
      } catch {
        // Ignore cleanup errors
      }
    }
    mediaRecorderRef.current = null;
  }, [stopTimer]);

  useEffect(() => cleanup, [cleanup]);

  const startTimer = useCallback(() => {
    stopTimer();
    timerRef.current = window.setInterval(() => {
      setListeningSeconds((s) => s + 1);
    }, 1000);
  }, [stopTimer]);

  const startMediaFallback = useCallback(
    async (params: {
      language: SupportedLanguage;
      autoDetectLanguage?: boolean;
      currentText: string;
      onTranscriptUpdate: (text: string) => void;
      onFinalStop?: (finalText: string) => void;
    }) => {
      if (!hasMediaRecorderSupport()) {
        setError('Voice input is not supported in this browser. You can continue typing normally.');
        return;
      }

      if (!auth.currentUser) {
        setError(
          'Your browser does not support Web Speech recognition. Sign in to use server audio transcription, or type your message directly.',
        );
        return;
      }

      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        setPermissionState('granted');
        const preferredMime = MediaRecorder.isTypeSupported('audio/webm') ? 'audio/webm' : 'audio/mp4';
        const recorder = new MediaRecorder(stream, { mimeType: preferredMime });
        audioChunksRef.current = [];
        baseTextRef.current = params.currentText;
        latestCombinedRef.current = params.currentText;
        onStopCallbackRef.current = params.onFinalStop;

        recorder.ondataavailable = (event) => {
          if (event.data.size > 0) {
            audioChunksRef.current.push(event.data);
          }
        };

        recorder.onstop = async () => {
          stream.getTracks().forEach((track) => track.stop());
          stopTimer();
          setIsListening(false);
          setActiveEngine(null);

          const blob = new Blob(audioChunksRef.current, { type: preferredMime });
          if (blob.size < 100) {
            setError('Recording was too short. Please speak clearly and try again.');
            return;
          }

          setIsTranscribingFallback(true);
          try {
            const base64Audio = await fileToBase64(blob);
            const transcript = await transcribeVoiceAudio({
              base64Audio,
              mimeType: preferredMime,
              language: params.autoDetectLanguage ? undefined : params.language,
            });
            if (!transcript) {
              setError('No speech detected in the recording. Please try again or type your query.');
              return;
            }
            const combined = combineTranscriptParts(baseTextRef.current, transcript, '');
            latestCombinedRef.current = combined;
            params.onTranscriptUpdate(combined);
            onStopCallbackRef.current?.(combined);
          } catch (err) {
            setError(
              err instanceof Error
                ? err.message
                : 'Speech transcription failed. Text input remains available.',
            );
          } finally {
            setIsTranscribingFallback(false);
          }
        };

        mediaRecorderRef.current = recorder;
        recorder.start();
        setActiveEngine('media-fallback');
        setIsListening(true);
        startTimer();
      } catch (err) {
        const name = err instanceof Error ? err.name : '';
        if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
          setPermissionState('denied');
          setError(
            'Microphone access was denied. Enable microphone permissions in your browser settings or type your message below.',
          );
        } else if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
          setError('No microphone device was detected. You can continue using text chat normally.');
        } else {
          setError(
            err instanceof Error
              ? `Microphone unavailable: ${err.message}. Text input remains active.`
              : 'Unable to access microphone. Text input remains active.',
          );
        }
      }
    },
    [startTimer, stopTimer],
  );

  const startListening = useCallback(
    async (params: {
      language: SupportedLanguage;
      autoDetectLanguage?: boolean;
      currentText: string;
      onTranscriptUpdate: (text: string) => void;
      onFinalStop?: (finalText: string) => void;
    }) => {
      if (isListening || isTranscribingFallback) return;
      setError(null);
      setInterimTranscript('');
      manualStopRef.current = false;
      baseTextRef.current = params.currentText;
      finalizedTextRef.current = '';
      latestCombinedRef.current = params.currentText;
      onStopCallbackRef.current = params.onFinalStop;

      const SpeechRecognitionCtor = getSpeechRecognitionCtor();
      if (!SpeechRecognitionCtor) {
        await startMediaFallback(params);
        return;
      }

      try {
        const recognition = new SpeechRecognitionCtor();
        const langMeta = LANGUAGE_LABELS[params.language] || LANGUAGE_LABELS.en;
        recognition.lang = langMeta.bcp47;
        recognition.continuous = true;
        recognition.interimResults = true;
        recognition.maxAlternatives = 1;

        recognition.onstart = () => {
          setPermissionState('granted');
          setActiveEngine('web-speech');
          setIsListening(true);
          startTimer();
        };

        recognition.onresult = (event) => {
          let newFinal = '';
          let newInterim = '';

          for (let i = event.resultIndex; i < event.results.length; i += 1) {
            const result = event.results[i];
            const piece = result[0]?.transcript || '';
            if (result.isFinal) {
              newFinal += `${piece} `;
            } else {
              newInterim += piece;
            }
          }

          if (newFinal) {
            finalizedTextRef.current = `${finalizedTextRef.current} ${newFinal}`.trim();
          }

          setInterimTranscript(newInterim.trim());
          const combined = combineTranscriptParts(
            baseTextRef.current,
            finalizedTextRef.current,
            newInterim,
          );
          latestCombinedRef.current = combined;
          params.onTranscriptUpdate(combined);
        };

        recognition.onerror = (event) => {
          const code = event.error;
          if (code === 'aborted' && manualStopRef.current) {
            return;
          }

          if (code === 'not-allowed' || code === 'service-not-allowed') {
            setPermissionState('denied');
            setError(
              'Microphone or browser speech recognition permission was denied. Allow microphone access in browser settings or continue typing.',
            );
          } else if (code === 'audio-capture') {
            setError('No working microphone was found. You can continue using text chat normally.');
          } else if (code === 'no-speech') {
            setError('No speech was detected. Tap the microphone again and speak clearly.');
          } else if (code === 'network') {
            setError(
              'Browser speech recognition service is unreachable offline or blocked. Type directly or retry.',
            );
          } else {
            setError(`Voice recognition stopped (${code}). You can edit text and continue chatting.`);
          }
        };

        recognition.onend = () => {
          stopTimer();
          setIsListening(false);
          setActiveEngine(null);
          setInterimTranscript('');
          recognitionRef.current = null;

          const finalized = combineTranscriptParts(
            baseTextRef.current,
            finalizedTextRef.current,
            '',
          );
          if (finalized !== latestCombinedRef.current) {
            latestCombinedRef.current = finalized;
            params.onTranscriptUpdate(finalized);
          }
          if (manualStopRef.current && latestCombinedRef.current.trim()) {
            onStopCallbackRef.current?.(latestCombinedRef.current);
          }
        };

        recognitionRef.current = recognition;
        recognition.start();
      } catch (err) {
        stopTimer();
        setIsListening(false);
        setActiveEngine(null);
        setError(
          err instanceof Error
            ? `Could not start voice recognition: ${err.message}`
            : 'Voice recognition could not start. Text chat remains available.',
        );
      }
    },
    [isListening, isTranscribingFallback, startMediaFallback, startTimer, stopTimer],
  );

  const stopListening = useCallback(() => {
    manualStopRef.current = true;
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        setIsListening(false);
        stopTimer();
      }
    }
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      try {
        mediaRecorderRef.current.stop();
      } catch {
        setIsListening(false);
        stopTimer();
      }
    }
  }, [stopTimer]);

  const clearError = useCallback(() => setError(null), []);

  return useMemo(
    () => ({
      isWebSpeechSupported,
      isMediaRecorderSupported,
      isVoiceInputSupported,
      isListening,
      isTranscribingFallback,
      activeEngine,
      interimTranscript,
      listeningSeconds,
      permissionState,
      error,
      startListening,
      stopListening,
      clearError,
    }),
    [
      isWebSpeechSupported,
      isMediaRecorderSupported,
      isVoiceInputSupported,
      isListening,
      isTranscribingFallback,
      activeEngine,
      interimTranscript,
      listeningSeconds,
      permissionState,
      error,
      startListening,
      stopListening,
      clearError,
    ],
  );
}
