export type SupportedLanguage = 'en' | 'kn' | 'hi' | 'ta' | 'te';

export interface LanguageMetadata {
  code: SupportedLanguage;
  name: string;
  nativeName: string;
  bcp47: string;
  sampleGreeting: string;
}

export const SUPPORTED_LANGUAGES: LanguageMetadata[] = [
  {
    code: 'en',
    name: 'English',
    nativeName: 'English',
    bcp47: 'en-US',
    sampleGreeting: 'Explain artificial intelligence in simple terms.',
  },
  {
    code: 'kn',
    name: 'Kannada',
    nativeName: 'ಕನ್ನಡ',
    bcp47: 'kn-IN',
    sampleGreeting: 'ಕೃತಕ ಬುದ್ಧಿಮತ್ತೆ (Artificial Intelligence) ಎಂದರೇನು?',
  },
  {
    code: 'hi',
    name: 'Hindi',
    nativeName: 'हिन्दी',
    bcp47: 'hi-IN',
    sampleGreeting: 'आर्टिफिशियल इंटेलिजेंस (Artificial Intelligence) को सरल भाषा में समझाएं।',
  },
  {
    code: 'ta',
    name: 'Tamil',
    nativeName: 'தமிழ்',
    bcp47: 'ta-IN',
    sampleGreeting: 'செயற்கை நுண்ணறிவு (Artificial Intelligence) பற்றி எளிமையாக விளக்கவும்.',
  },
  {
    code: 'te',
    name: 'Telugu',
    nativeName: 'తెలుగు',
    bcp47: 'te-IN',
    sampleGreeting: 'ఆర్టిఫిషియల్ ఇంటెలిజెన్స్ (Artificial Intelligence) గురించి సులభంగా వివరించండి.',
  },
];

export const LANGUAGE_MAP: Record<SupportedLanguage, LanguageMetadata> = {
  en: SUPPORTED_LANGUAGES[0],
  kn: SUPPORTED_LANGUAGES[1],
  hi: SUPPORTED_LANGUAGES[2],
  ta: SUPPORTED_LANGUAGES[3],
  te: SUPPORTED_LANGUAGES[4],
};

export function normalizeSupportedLanguage(value: unknown, fallback: SupportedLanguage = 'en'): SupportedLanguage {
  if (typeof value === 'string') {
    const lower = value.trim().toLowerCase();
    if (lower === 'en' || lower === 'kn' || lower === 'hi' || lower === 'ta' || lower === 'te') {
      return lower;
    }
    if (lower.includes('kannada') || lower.includes('ಕನ್ನಡ')) return 'kn';
    if (lower.includes('hindi') || lower.includes('हिन्दी') || lower.includes('हिंदी')) return 'hi';
    if (lower.includes('tamil') || lower.includes('தமிழ்')) return 'ta';
    if (lower.includes('telugu') || lower.includes('తెలుగు')) return 'te';
    if (lower.includes('english')) return 'en';
  }
  return fallback;
}

export interface DetectedLanguageInfo {
  detectedInputLanguage: SupportedLanguage | null;
  explicitTargetLanguage: SupportedLanguage | null;
  confidence: 'script' | 'directive' | 'latin' | 'unknown';
}

const REQUEST_PATTERNS: Array<{ lang: SupportedLanguage; regex: RegExp }> = [
  {
    lang: 'kn',
    regex: /\b(?:in|to|into|use|reply in|explain in|translate(?: this| it)?(?: into| to)?|answer in)\s+kannada\b|ಕನ್ನಡದಲ್ಲಿ/i,
  },
  {
    lang: 'hi',
    regex: /\b(?:in|to|into|use|reply in|explain in|translate(?: this| it)?(?: into| to)?|answer in)\s+hindi\b|हिंदी में|हिन्दी में/i,
  },
  {
    lang: 'ta',
    regex: /\b(?:in|to|into|use|reply in|explain in|translate(?: this| it)?(?: into| to)?|answer in)\s+tamil\b|தமிழில்/i,
  },
  {
    lang: 'te',
    regex: /\b(?:in|to|into|use|reply in|explain in|translate(?: this| it)?(?: into| to)?|answer in)\s+telugu\b|తెలుగులో/i,
  },
  {
    lang: 'en',
    regex: /\b(?:in|to|into|use|reply in|explain in|translate(?: this| it)?(?: into| to)?|answer in)\s+english\b/i,
  },
];

export function detectLanguageSignals(text: string): DetectedLanguageInfo {
  const trimmed = text.trim();
  if (!trimmed) {
    return { detectedInputLanguage: null, explicitTargetLanguage: null, confidence: 'unknown' };
  }

  let explicitTargetLanguage: SupportedLanguage | null = null;
  for (const rule of REQUEST_PATTERNS) {
    if (rule.regex.test(trimmed)) {
      explicitTargetLanguage = rule.lang;
      break;
    }
  }

  const knCount = (trimmed.match(/[\u0C80-\u0CFF]/g) || []).length;
  const hiCount = (trimmed.match(/[\u0900-\u097F]/g) || []).length;
  const taCount = (trimmed.match(/[\u0B80-\u0BFF]/g) || []).length;
  const teCount = (trimmed.match(/[\u0C00-\u0C7F]/g) || []).length;
  const latinCount = (trimmed.match(/[A-Za-z]/g) || []).length;

  const counts: Array<{ lang: SupportedLanguage; count: number }> = [
    { lang: 'kn', count: knCount },
    { lang: 'hi', count: hiCount },
    { lang: 'ta', count: taCount },
    { lang: 'te', count: teCount },
  ];
  counts.sort((a, b) => b.count - a.count);

  if (counts[0].count >= 2) {
    return {
      detectedInputLanguage: counts[0].lang,
      explicitTargetLanguage,
      confidence: 'script',
    };
  }

  if (explicitTargetLanguage) {
    return {
      detectedInputLanguage: latinCount >= 2 ? 'en' : null,
      explicitTargetLanguage,
      confidence: 'directive',
    };
  }

  if (latinCount >= 3) {
    return {
      detectedInputLanguage: 'en',
      explicitTargetLanguage: null,
      confidence: 'latin',
    };
  }

  return {
    detectedInputLanguage: null,
    explicitTargetLanguage: null,
    confidence: 'unknown',
  };
}
