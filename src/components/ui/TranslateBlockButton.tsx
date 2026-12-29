import { Languages, Loader2, RotateCcw } from 'lucide-react';
import { useState } from 'react';
import { LANGUAGE_LABELS, SUPPORTED_LANGUAGES } from '../../config/languages.ts';
import { useAuth } from '../../hooks/useAuth.tsx';
import { useLanguage } from '../../hooks/useLanguage.tsx';
import { translateCampusText } from '../../services/aiService.ts';
import type { SupportedLanguage, TranslationResult } from '../../types/index.ts';
import { MarkdownContent } from './MarkdownContent.tsx';

export function TranslateBlockButton({
  sourceText,
  kind = 'general',
  renderMarkdown = true,
  compact = false,
  onTranslated,
}: {
  sourceText: string;
  kind?: 'academic' | 'announcement' | 'general';
  renderMarkdown?: boolean;
  compact?: boolean;
  onTranslated?: (result: TranslationResult | null) => void;
}) {
  const { user, isEmailVerified } = useAuth();
  const { language: preferredLanguage } = useLanguage();

  const [targetLang, setTargetLang] = useState<SupportedLanguage>(
    preferredLanguage === 'en' ? 'kn' : preferredLanguage,
  );
  const [cache, setCache] = useState<Partial<Record<SupportedLanguage, TranslationResult>>>({});
  const [activeLang, setActiveLang] = useState<SupportedLanguage | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const activeTranslation = activeLang ? cache[activeLang] : undefined;

  const handleTranslate = async (langToUse: SupportedLanguage) => {
    if (!sourceText.trim()) return;
    if (!user || !isEmailVerified) {
      setError('Sign in with a verified account to translate content.');
      return;
    }

    setTargetLang(langToUse);
    setError(null);

    if (cache[langToUse]) {
      setActiveLang(langToUse);
      onTranslated?.(cache[langToUse] ?? null);
      return;
    }

    setLoading(true);
    try {
      const result = await translateCampusText({
        text: sourceText,
        targetLanguage: langToUse,
        kind,
      });
      setCache((prev) => ({ ...prev, [langToUse]: result }));
      setActiveLang(langToUse);
      onTranslated?.(result);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to translate content right now.');
    } finally {
      setLoading(false);
    }
  };

  const handleReset = () => {
    setActiveLang(null);
    setError(null);
    onTranslated?.(null);
  };

  return (
    <div className="space-y-2.5">
      <div className="flex flex-wrap items-center gap-2">
        <div className="inline-flex items-center gap-1.5">
          <select
            aria-label="Choose target translation language"
            value={targetLang}
            onChange={(e) => {
              const next = e.target.value as SupportedLanguage;
              setTargetLang(next);
              if (activeLang) {
                void handleTranslate(next);
              }
            }}
            className="rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2 py-1 text-[11px] text-slate-700 dark:text-slate-200 focus:border-blue-600 focus:outline-none"
          >
            {SUPPORTED_LANGUAGES.map((l) => (
              <option key={l.code} value={l.code}>
                {l.name} ({l.nativeName})
              </option>
            ))}
          </select>

          <button
            type="button"
            disabled={loading}
            onClick={() => void handleTranslate(targetLang)}
            className={`inline-flex items-center gap-1 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:border-blue-500 hover:text-blue-600 dark:hover:text-blue-400 transition-colors cursor-pointer disabled:opacity-50 ${
              compact ? 'px-2 py-1 text-[11px]' : 'px-2.5 py-1 text-xs font-medium'
            }`}
          >
            {loading ? <Loader2 className="h-3 w-3 animate-spin" /> : <Languages className="h-3 w-3" />}
            <span>{activeLang === targetLang ? 'Translated' : 'Translate'}</span>
          </button>

          {activeTranslation && (
            <button
              type="button"
              onClick={handleReset}
              className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-medium text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            >
              <RotateCcw className="h-3 w-3" />
              <span>Original</span>
            </button>
          )}
        </div>
      </div>

      {error && <p className="text-[11px] text-red-600 dark:text-red-400">{error}</p>}

      {activeTranslation && (
        <div className="p-3.5 rounded-lg bg-slate-50 dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400">
            <span className="font-medium text-blue-700 dark:text-blue-400">
              {LANGUAGE_LABELS[activeTranslation.targetLanguage].name} ({LANGUAGE_LABELS[activeTranslation.targetLanguage].nativeName}) Translation
            </span>
            {activeTranslation.preservedTerms.length > 0 && (
              <span className="truncate">
                Preserved terms: {activeTranslation.preservedTerms.slice(0, 4).join(' · ')}
              </span>
            )}
          </div>
          {renderMarkdown ? (
            <MarkdownContent content={activeTranslation.translatedText} />
          ) : (
            <p className="text-sm text-slate-700 dark:text-slate-200 whitespace-pre-wrap leading-relaxed">
              {activeTranslation.translatedText}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
