import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { normalizeSupportedLanguage } from '../config/languages.ts';
import type { SupportedLanguage } from '../types/index.ts';
import { useAuth } from './useAuth.tsx';

const LANGUAGE_STORAGE_KEY = 'campusgenie_language';
const AUTO_DETECT_STORAGE_KEY = 'campusgenie_auto_detect_lang';

interface LanguageContextValue {
  language: SupportedLanguage;
  autoDetectInput: boolean;
  setLanguage: (lang: SupportedLanguage) => void;
  setAutoDetectInput: (enabled: boolean) => void;
  setDefaultLanguage: (lang: SupportedLanguage) => Promise<void>;
}

const LanguageContext = createContext<LanguageContextValue | null>(null);

export function LanguageProvider({ children }: { children: ReactNode }) {
  const { user, profile, isEmailVerified, savePreferences } = useAuth();

  const [language, setLanguageState] = useState<SupportedLanguage>(() => {
    try {
      const saved = localStorage.getItem(LANGUAGE_STORAGE_KEY);
      return normalizeSupportedLanguage(saved, 'en');
    } catch {
      return 'en';
    }
  });

  const [autoDetectInput, setAutoDetectInputState] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem(AUTO_DETECT_STORAGE_KEY);
      return saved === null ? true : saved === 'true';
    } catch {
      return true;
    }
  });

  // Sync saved Firestore default language when profile loads
  useEffect(() => {
    if (profile?.preferredLanguage) {
      const normalized = normalizeSupportedLanguage(profile.preferredLanguage, 'en');
      setLanguageState(normalized);
      try {
        localStorage.setItem(LANGUAGE_STORAGE_KEY, normalized);
      } catch {
        // Ignore storage write errors
      }
    }
  }, [profile?.preferredLanguage]);

  const setLanguage = useCallback((lang: SupportedLanguage) => {
    const normalized = normalizeSupportedLanguage(lang, 'en');
    setLanguageState(normalized);
    try {
      localStorage.setItem(LANGUAGE_STORAGE_KEY, normalized);
    } catch {
      // Ignore storage write errors
    }
  }, []);

  const setAutoDetectInput = useCallback((enabled: boolean) => {
    setAutoDetectInputState(enabled);
    try {
      localStorage.setItem(AUTO_DETECT_STORAGE_KEY, String(enabled));
    } catch {
      // Ignore storage write errors
    }
  }, []);

  const setDefaultLanguage = useCallback(
    async (lang: SupportedLanguage) => {
      const normalized = normalizeSupportedLanguage(lang, 'en');
      setLanguage(normalized);
      if (user && isEmailVerified) {
        await savePreferences({ preferredLanguage: normalized });
      }
    },
    [isEmailVerified, savePreferences, setLanguage, user],
  );

  const value = useMemo<LanguageContextValue>(
    () => ({
      language,
      autoDetectInput,
      setLanguage,
      setAutoDetectInput,
      setDefaultLanguage,
    }),
    [autoDetectInput, language, setAutoDetectInput, setDefaultLanguage, setLanguage],
  );

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

export function useLanguage(): LanguageContextValue {
  const ctx = useContext(LanguageContext);
  if (!ctx) {
    throw new Error('useLanguage must be used inside a LanguageProvider');
  }
  return ctx;
}
