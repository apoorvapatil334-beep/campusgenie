import type { SupportedLanguage } from '../types/index.ts';

export interface LanguageOption {
  code: SupportedLanguage;
  name: string;
  nativeName: string;
  bcp47: string;
  samplePrompt: string;
}

export const SUPPORTED_LANGUAGES: LanguageOption[] = [
  {
    code: 'en',
    name: 'English',
    nativeName: 'English',
    bcp47: 'en-US',
    samplePrompt: 'Explain artificial intelligence and how machine learning works.',
  },
  {
    code: 'kn',
    name: 'Kannada',
    nativeName: 'ಕನ್ನಡ',
    bcp47: 'kn-IN',
    samplePrompt: 'ಕೃತಕ ಬುದ್ಧಿಮತ್ತೆ (Artificial Intelligence) ಎಂದರೇನು? ಸರಳವಾಗಿ ವಿವರಿಸಿ.',
  },
  {
    code: 'hi',
    name: 'Hindi',
    nativeName: 'हिन्दी',
    bcp47: 'hi-IN',
    samplePrompt: 'आर्टिफिशियल इंटेलिजेंस (Artificial Intelligence) क्या है? सरल भाषा में समझाएं।',
  },
  {
    code: 'ta',
    name: 'Tamil',
    nativeName: 'தமிழ்',
    bcp47: 'ta-IN',
    samplePrompt: 'செயற்கை நுண்ணறிவு (Artificial Intelligence) என்றால் என்ன? எளிமையாக விளக்கவும்.',
  },
  {
    code: 'te',
    name: 'Telugu',
    nativeName: 'తెలుగు',
    bcp47: 'te-IN',
    samplePrompt: 'ఆర్టిఫిషియల్ ఇంటెలిజెన్స్ (Artificial Intelligence) అంటే ఏమిటి? సులభంగా వివరించండి.',
  },
];

export const LANGUAGE_LABELS: Record<SupportedLanguage, LanguageOption> = {
  en: SUPPORTED_LANGUAGES[0],
  kn: SUPPORTED_LANGUAGES[1],
  hi: SUPPORTED_LANGUAGES[2],
  ta: SUPPORTED_LANGUAGES[3],
  te: SUPPORTED_LANGUAGES[4],
};

export function normalizeSupportedLanguage(value: unknown, fallback: SupportedLanguage = 'en'): SupportedLanguage {
  if (value === 'en' || value === 'kn' || value === 'hi' || value === 'ta' || value === 'te') {
    return value;
  }
  return fallback;
}

export function detectLanguageSignalsClient(text: string): {
  detectedInputLanguage: SupportedLanguage | null;
  explicitTargetLanguage: SupportedLanguage | null;
} {
  const trimmed = text.trim();
  if (!trimmed) {
    return { detectedInputLanguage: null, explicitTargetLanguage: null };
  }

  let explicitTargetLanguage: SupportedLanguage | null = null;
  if (/\b(?:in|to|into|use|reply in|explain in|translate(?: this| it)?(?: into| to)?|answer in)\s+kannada\b|ಕನ್ನಡದಲ್ಲಿ/i.test(trimmed)) {
    explicitTargetLanguage = 'kn';
  } else if (/\b(?:in|to|into|use|reply in|explain in|translate(?: this| it)?(?: into| to)?|answer in)\s+hindi\b|हिंदी में|हिन्दी में/i.test(trimmed)) {
    explicitTargetLanguage = 'hi';
  } else if (/\b(?:in|to|into|use|reply in|explain in|translate(?: this| it)?(?: into| to)?|answer in)\s+tamil\b|தமிழில்/i.test(trimmed)) {
    explicitTargetLanguage = 'ta';
  } else if (/\b(?:in|to|into|use|reply in|explain in|translate(?: this| it)?(?: into| to)?|answer in)\s+telugu\b|తెలుగులో/i.test(trimmed)) {
    explicitTargetLanguage = 'te';
  } else if (/\b(?:in|to|into|use|reply in|explain in|translate(?: this| it)?(?: into| to)?|answer in)\s+english\b/i.test(trimmed)) {
    explicitTargetLanguage = 'en';
  }

  const knCount = (trimmed.match(/[\u0C80-\u0CFF]/g) || []).length;
  const hiCount = (trimmed.match(/[\u0900-\u097F]/g) || []).length;
  const taCount = (trimmed.match(/[\u0B80-\u0BFF]/g) || []).length;
  const teCount = (trimmed.match(/[\u0C00-\u0C7F]/g) || []).length;
  const latinCount = (trimmed.match(/[A-Za-z]/g) || []).length;

  const ranked: Array<{ lang: SupportedLanguage; count: number }> = [
    { lang: 'kn', count: knCount },
    { lang: 'hi', count: hiCount },
    { lang: 'ta', count: taCount },
    { lang: 'te', count: teCount },
  ];
  ranked.sort((a, b) => b.count - a.count);

  if (ranked[0].count >= 2) {
    return { detectedInputLanguage: ranked[0].lang, explicitTargetLanguage };
  }
  if (latinCount >= 3) {
    return { detectedInputLanguage: 'en', explicitTargetLanguage };
  }
  return { detectedInputLanguage: null, explicitTargetLanguage };
}
