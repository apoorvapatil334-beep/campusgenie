import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { auth } from '../config/firebase.ts';
import { LANGUAGE_LABELS } from '../config/languages.ts';
import { synthesizeVoiceSpeech } from '../services/aiService.ts';
import type { SupportedLanguage, TtsVoiceName } from '../types/index.ts';

export type SpeechPlaybackStatus = 'idle' | 'loading' | 'playing' | 'paused';
export type SpeechEnginePreference = 'auto' | 'browser' | 'neural';

export function stripMarkdownForSpeech(markdown: string): string {
  return markdown
    .replace(/```[\s\S]*?```/g, ' Code block omitted. ')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/\[Source\s+\d+(?:,\s*Page[^\]]*)?\]/gi, '')
    .replace(/^#{1,6}\s+/gm, '')
    .replace(/(\*\*|__|\*|_|~~)/g, '')
    .replace(/^\s*[-*+]\s+/gm, '')
    .replace(/^\s*\d+\.\s+/gm, '')
    .replace(/\n{2,}/g, '. ')
    .replace(/\n/g, ' ')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

function splitSpeechChunks(text: string, maxLen = 220): string[] {
  const clean = text.trim();
  if (!clean) return [];
  if (clean.length <= maxLen) return [clean];

  const sentences = clean.split(/(?<=[.!?।॥])\s+/);
  const chunks: string[] = [];
  let buffer = '';

  for (const sentence of sentences) {
    if (!sentence) continue;
    if (sentence.length > maxLen) {
      if (buffer) {
        chunks.push(buffer.trim());
        buffer = '';
      }
      const words = sentence.split(/\s+/);
      let piece = '';
      for (const w of words) {
        if ((piece + ' ' + w).trim().length > maxLen) {
          if (piece) chunks.push(piece.trim());
          piece = w;
        } else {
          piece = (piece + ' ' + w).trim();
        }
      }
      if (piece) chunks.push(piece.trim());
      continue;
    }

    if ((buffer + ' ' + sentence).trim().length > maxLen) {
      if (buffer) chunks.push(buffer.trim());
      buffer = sentence;
    } else {
      buffer = (buffer + ' ' + sentence).trim();
    }
  }

  if (buffer) chunks.push(buffer.trim());
  return chunks;
}

const LANGUAGE_NAME_KEYWORDS: Record<SupportedLanguage, string[]> = {
  en: ['english', 'en-'],
  kn: ['kannada', 'kn-'],
  hi: ['hindi', 'hi-'],
  ta: ['tamil', 'ta-'],
  te: ['telugu', 'te-'],
};

export function matchVoicesForLanguage(
  voices: SpeechSynthesisVoice[],
  lang: SupportedLanguage,
): SpeechSynthesisVoice[] {
  const keywords = LANGUAGE_NAME_KEYWORDS[lang];
  return voices.filter((voice) => {
    const langTag = voice.lang.toLowerCase();
    const name = voice.name.toLowerCase();
    if (langTag === lang || langTag.startsWith(`${lang}-`) || langTag.startsWith(`${lang}_`)) {
      return true;
    }
    return keywords.some((kw) => name.includes(kw));
  });
}

export function useSpeechSynthesis() {
  const isBrowserTtsSupported =
    typeof window !== 'undefined' &&
    'speechSynthesis' in window &&
    typeof SpeechSynthesisUtterance !== 'undefined';

  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [enginePreference, setEnginePreference] = useState<SpeechEnginePreference>('auto');
  const [selectedVoiceURI, setSelectedVoiceURI] = useState<string>('');
  const [rate, setRate] = useState<number>(1);
  const [status, setStatus] = useState<SpeechPlaybackStatus>('idle');
  const [activeId, setActiveId] = useState<string | null>(null);
  const [activeEngineUsed, setActiveEngineUsed] = useState<'browser' | 'neural' | null>(null);
  const [error, setError] = useState<string | null>(null);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const activeUtteranceRef = useRef<SpeechSynthesisUtterance | null>(null);
  const playbackTokenRef = useRef(0);

  useEffect(() => {
    if (!isBrowserTtsSupported) return;

    const loadVoices = () => {
      const available = window.speechSynthesis.getVoices();
      if (available.length > 0) {
        setVoices(available);
      }
    };

    loadVoices();
    window.speechSynthesis.addEventListener?.('voiceschanged', loadVoices);
    const fallbackTimer = window.setTimeout(loadVoices, 300);

    return () => {
      window.speechSynthesis.removeEventListener?.('voiceschanged', loadVoices);
      window.clearTimeout(fallbackTimer);
    };
  }, [isBrowserTtsSupported]);

  const languageVoiceCounts = useMemo<Record<SupportedLanguage, number>>(
    () => ({
      en: matchVoicesForLanguage(voices, 'en').length,
      kn: matchVoicesForLanguage(voices, 'kn').length,
      hi: matchVoicesForLanguage(voices, 'hi').length,
      ta: matchVoicesForLanguage(voices, 'ta').length,
      te: matchVoicesForLanguage(voices, 'te').length,
    }),
    [voices],
  );

  const getVoicesForLanguage = useCallback(
    (lang: SupportedLanguage) => matchVoicesForLanguage(voices, lang),
    [voices],
  );

  const stop = useCallback(() => {
    playbackTokenRef.current += 1;
    if (isBrowserTtsSupported) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // Ignore browser cancel errors
      }
    }
    activeUtteranceRef.current = null;
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
      audioRef.current.onended = null;
      audioRef.current.onerror = null;
    }
    setStatus('idle');
    setActiveId(null);
    setActiveEngineUsed(null);
  }, [isBrowserTtsSupported]);

  useEffect(() => stop, [stop]);

  const pause = useCallback(() => {
    if (status !== 'playing') return;
    if (activeEngineUsed === 'browser' && isBrowserTtsSupported) {
      window.speechSynthesis.pause();
      setStatus('paused');
    } else if (activeEngineUsed === 'neural' && audioRef.current) {
      audioRef.current.pause();
      setStatus('paused');
    }
  }, [activeEngineUsed, isBrowserTtsSupported, status]);

  const resume = useCallback(() => {
    if (status !== 'paused') return;
    if (activeEngineUsed === 'browser' && isBrowserTtsSupported) {
      window.speechSynthesis.resume();
      setStatus('playing');
    } else if (activeEngineUsed === 'neural' && audioRef.current) {
      audioRef.current
        .play()
        .then(() => setStatus('playing'))
        .catch(() => setError('Audio playback could not resume automatically.'));
    }
  }, [activeEngineUsed, isBrowserTtsSupported, status]);

  const speakWithBrowser = useCallback(
    (params: {
      id: string;
      cleanText: string;
      language: SupportedLanguage;
      voiceURI?: string;
      token: number;
    }) => {
      if (!isBrowserTtsSupported) return false;

      const chunks = splitSpeechChunks(params.cleanText);
      if (chunks.length === 0) return false;

      const langMeta = LANGUAGE_LABELS[params.language] || LANGUAGE_LABELS.en;
      const langVoices = matchVoicesForLanguage(voices, params.language);
      const chosenVoice =
        (params.voiceURI ? voices.find((v) => v.voiceURI === params.voiceURI) : undefined) ||
        (selectedVoiceURI ? langVoices.find((v) => v.voiceURI === selectedVoiceURI) : undefined) ||
        langVoices.find((v) => v.lang.toLowerCase() === langMeta.bcp47.toLowerCase()) ||
        langVoices[0] ||
        null;

      window.speechSynthesis.cancel();
      setActiveEngineUsed('browser');
      setActiveId(params.id);
      setStatus('playing');

      let index = 0;
      const speakNextChunk = () => {
        if (playbackTokenRef.current !== params.token) return;
        if (index >= chunks.length) {
          activeUtteranceRef.current = null;
          setStatus('idle');
          setActiveId(null);
          setActiveEngineUsed(null);
          return;
        }

        const utterance = new SpeechSynthesisUtterance(chunks[index]);
        utterance.lang = chosenVoice?.lang || langMeta.bcp47;
        if (chosenVoice) {
          utterance.voice = chosenVoice;
        }
        utterance.rate = rate;

        utterance.onend = () => {
          if (playbackTokenRef.current !== params.token) return;
          index += 1;
          speakNextChunk();
        };

        utterance.onerror = (ev) => {
          if (playbackTokenRef.current !== params.token) return;
          if (ev.error === 'interrupted' || ev.error === 'canceled') return;
          activeUtteranceRef.current = null;
          setStatus('idle');
          setActiveId(null);
          setActiveEngineUsed(null);
          setError(`Browser speech synthesis could not play (${ev.error}).`);
        };

        activeUtteranceRef.current = utterance;
        window.speechSynthesis.speak(utterance);
      };

      speakNextChunk();
      return true;
    },
    [isBrowserTtsSupported, rate, selectedVoiceURI, voices],
  );

  const speakWithNeural = useCallback(
    async (params: {
      id: string;
      cleanText: string;
      language: SupportedLanguage;
      voicePersona: TtsVoiceName;
      preSynthesizedUrl?: string;
      token: number;
    }): Promise<string | null> => {
      setActiveId(params.id);
      setActiveEngineUsed('neural');
      setStatus('loading');

      try {
        let audioUrl = params.preSynthesizedUrl;
        if (!audioUrl) {
          const tts = await synthesizeVoiceSpeech({
            text: params.cleanText,
            voice: params.voicePersona,
            language: params.language,
          });
          audioUrl = `data:${tts.mimeType};base64,${tts.data}`;
        }

        if (playbackTokenRef.current !== params.token) {
          return audioUrl;
        }

        if (!audioRef.current) {
          audioRef.current = new Audio();
        }
        const audio = audioRef.current;
        audio.src = audioUrl;
        audio.playbackRate = rate;
        audio.onended = () => {
          if (playbackTokenRef.current !== params.token) return;
          setStatus('idle');
          setActiveId(null);
          setActiveEngineUsed(null);
        };
        audio.onerror = () => {
          if (playbackTokenRef.current !== params.token) return;
          setStatus('idle');
          setActiveId(null);
          setActiveEngineUsed(null);
          setError('Unable to play synthesized audio.');
        };

        await audio.play();
        if (playbackTokenRef.current === params.token) {
          setStatus('playing');
        }
        return audioUrl;
      } catch (err) {
        if (playbackTokenRef.current === params.token) {
          setStatus('idle');
          setActiveId(null);
          setActiveEngineUsed(null);
          setError(
            err instanceof Error
              ? err.message
              : 'Speech synthesis failed. Text response remains available.',
          );
        }
        return null;
      }
    },
    [rate],
  );

  const speak = useCallback(
    async (params: {
      id: string;
      text: string;
      language: SupportedLanguage;
      voicePersona?: TtsVoiceName;
      voiceURI?: string;
      preSynthesizedUrl?: string;
      forceEngine?: 'browser' | 'neural';
    }): Promise<string | null> => {
      setError(null);
      const cleanText = stripMarkdownForSpeech(params.text);
      if (!cleanText) return null;

      stop();
      const token = playbackTokenRef.current;
      const matchingVoices = matchVoicesForLanguage(voices, params.language);
      const chosenEngine = params.forceEngine || enginePreference;

      const shouldUseNeural =
        chosenEngine === 'neural' ||
        (chosenEngine === 'auto' &&
          Boolean(params.preSynthesizedUrl || (matchingVoices.length === 0 && auth.currentUser)) &&
          (!isBrowserTtsSupported || matchingVoices.length === 0));

      if (shouldUseNeural && (params.preSynthesizedUrl || auth.currentUser)) {
        return speakWithNeural({
          id: params.id,
          cleanText,
          language: params.language,
          voicePersona: params.voicePersona || 'Kore',
          preSynthesizedUrl: params.preSynthesizedUrl,
          token,
        });
      }

      if (isBrowserTtsSupported) {
        speakWithBrowser({
          id: params.id,
          cleanText,
          language: params.language,
          voiceURI: params.voiceURI,
          token,
        });
        return null;
      }

      if (auth.currentUser) {
        return speakWithNeural({
          id: params.id,
          cleanText,
          language: params.language,
          voicePersona: params.voicePersona || 'Kore',
          preSynthesizedUrl: params.preSynthesizedUrl,
          token,
        });
      }

      setError('Speech playback is unavailable in this browser. Sign in to use neural voice playback.');
      return null;
    },
    [
      enginePreference,
      isBrowserTtsSupported,
      speakWithBrowser,
      speakWithNeural,
      stop,
      voices,
    ],
  );

  const clearError = useCallback(() => setError(null), []);

  return useMemo(
    () => ({
      isBrowserTtsSupported,
      voices,
      languageVoiceCounts,
      getVoicesForLanguage,
      enginePreference,
      setEnginePreference,
      selectedVoiceURI,
      setSelectedVoiceURI,
      rate,
      setRate,
      status,
      activeId,
      activeEngineUsed,
      error,
      speak,
      pause,
      resume,
      stop,
      clearError,
    }),
    [
      isBrowserTtsSupported,
      voices,
      languageVoiceCounts,
      getVoicesForLanguage,
      enginePreference,
      setEnginePreference,
      selectedVoiceURI,
      setSelectedVoiceURI,
      rate,
      setRate,
      status,
      activeId,
      activeEngineUsed,
      error,
      speak,
      pause,
      resume,
      stop,
      clearError,
    ],
  );
}
