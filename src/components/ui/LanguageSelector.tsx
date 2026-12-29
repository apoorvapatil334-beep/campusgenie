import { Languages } from 'lucide-react';
import { SUPPORTED_LANGUAGES } from '../../config/languages.ts';
import type { SupportedLanguage } from '../../types/index.ts';

export function LanguageSelector({
  value,
  onChange,
  id = 'language-selector',
  label = 'Language',
  compact = false,
  showAutoDetect = false,
  autoDetect = true,
  onAutoDetectChange,
}: {
  value: SupportedLanguage;
  onChange: (lang: SupportedLanguage) => void;
  id?: string;
  label?: string;
  compact?: boolean;
  showAutoDetect?: boolean;
  autoDetect?: boolean;
  onAutoDetectChange?: (enabled: boolean) => void;
}) {
  return (
    <div className={compact ? 'flex items-center gap-2' : 'space-y-1.5'}>
      {!compact && (
        <label htmlFor={id} className="block text-xs font-medium text-slate-700 dark:text-slate-300">
          {label}
        </label>
      )}
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative inline-flex items-center">
          <Languages
            aria-hidden="true"
            className="h-3.5 w-3.5 text-slate-500 dark:text-slate-400 absolute left-2.5 pointer-events-none"
          />
          <select
            id={id}
            aria-label={label}
            value={value}
            onChange={(e) => onChange(e.target.value as SupportedLanguage)}
            className={`rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 pl-8 pr-3 text-slate-800 dark:text-slate-200 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20 ${
              compact ? 'py-1.5 text-xs' : 'py-2 text-sm w-full'
            }`}
          >
            {SUPPORTED_LANGUAGES.map((lang) => (
              <option key={lang.code} value={lang.code}>
                {lang.name === lang.nativeName ? lang.name : `${lang.name} (${lang.nativeName})`}
              </option>
            ))}
          </select>
        </div>

        {showAutoDetect && onAutoDetectChange && (
          <label className="inline-flex items-center gap-1.5 text-xs text-slate-600 dark:text-slate-300 cursor-pointer select-none whitespace-nowrap">
            <input
              type="checkbox"
              checked={autoDetect}
              onChange={(e) => onAutoDetectChange(e.target.checked)}
              className="rounded border-slate-300 dark:border-slate-700 text-blue-600 focus:ring-blue-500"
            />
            <span>Auto-detect input</span>
          </label>
        )}
      </div>
    </div>
  );
}
