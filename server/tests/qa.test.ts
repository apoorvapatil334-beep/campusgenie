import { strict as assert } from 'assert';
import { normalizeSupportedLanguage, detectLanguageSignals } from '../config/languages.js';
import { stripMarkdownForSpeech } from '../../src/hooks/useSpeechSynthesis.ts';
import { detectLanguageSignalsClient } from '../../src/config/languages.ts';
import { getOfflineChatbotReply } from '../../src/services/offlineChatbot.ts';

console.log('[CampusGenie QA Test Suite] Starting automated verification...');

// Test 1: Language Normalization & Signals
assert.equal(normalizeSupportedLanguage('kannada'), 'kn');
assert.equal(normalizeSupportedLanguage('हिंदी'), 'hi');
assert.equal(normalizeSupportedLanguage('invalid', 'en'), 'en');

const signal = detectLanguageSignals('Explain in Kannada please');
assert.equal(signal.explicitTargetLanguage, 'kn');
console.log('✓ Test 1: Language Normalization & Signals passed');

// Test 2: Speech Markdown Stripping
const rawMarkdown = '### Summary\nThis is **bold** code `print()`. [Source 1, Page 2].';
const stripped = stripMarkdownForSpeech(rawMarkdown);
assert.equal(stripped.includes('###'), false);
assert.equal(stripped.includes('**'), false);
assert.equal(stripped.includes('[Source 1'), false);
console.log('✓ Test 2: Speech Markdown Stripping passed');

// Test 3: Client Language Detection
const clientDet = detectLanguageSignalsClient('ಕೃತಕ ಬುದ್ಧಿಮತ್ತೆ ಎಂದರೇನು?');
assert.equal(clientDet.detectedInputLanguage, 'kn');
console.log('✓ Test 3: Client Language Detection passed');

// Test 4: Offline Rule-Based Chatbot Replies
const hiReply = getOfflineChatbotReply('hi');
assert.equal(
  hiReply,
  'Hello! I am CampusGenie. Ask me about timetable, hostel, fees, placement, library, canteen.',
);

assert.ok(getOfflineChatbotReply('timetable').includes('Timetable:'));
assert.ok(getOfflineChatbotReply('hostel').includes('Hostel:'));
assert.ok(getOfflineChatbotReply('fees').includes('Fees:'));
assert.ok(getOfflineChatbotReply('placement').includes('Placement:'));
assert.ok(getOfflineChatbotReply('library').includes('Library:'));
assert.ok(getOfflineChatbotReply('canteen').includes('Canteen:'));
assert.ok(getOfflineChatbotReply('pdf').includes('PDF:'));
console.log('✓ Test 4: Offline Rule-Based Chatbot strict keyword testing passed');

console.log('[CampusGenie QA Test Suite] All automated tests passed successfully!');
