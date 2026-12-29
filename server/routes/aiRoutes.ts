import { Router } from 'express';
import { normalizeSupportedLanguage } from '../config/languages.js';
import { requireFirebaseAuth } from '../middleware/firebaseAuth.js';
import { createRateLimiter } from '../middleware/rateLimiter.js';
import {
  analyzePdfDocument,
  detectTextLanguage,
  draftCommunicationMessage,
  generateStudyMaterial,
  generateVoiceReply,
  scanNoticeImage,
  streamCampusChat,
  synthesizeSpeech,
  transcribeVoiceAudio,
  translateAcademicOrCampusContent,
  type CampusRole,
  type ChatHistoryTurn,
  type PdfAnalysisMode,
  type StudyMode,
  type TonePreference,
  type TtsVoiceName,
} from '../services/gemini.js';

export const aiRouter = Router();

const aiRateLimiter = createRateLimiter({
  windowMs: 60_000,
  maxRequests: 30,
});

function sanitizeHistory(raw: unknown): ChatHistoryTurn[] {
  if (!Array.isArray(raw)) return [];
  const cleaned: ChatHistoryTurn[] = [];
  for (const item of raw.slice(-40)) {
    if (
      item &&
      typeof item === 'object' &&
      ('sender' in item && (item.sender === 'user' || item.sender === 'assistant')) &&
      ('text' in item && typeof item.text === 'string' && item.text.trim().length > 0)
    ) {
      cleaned.push({
        sender: item.sender,
        text: item.text.slice(0, 8000),
      });
    }
  }
  return cleaned;
}

aiRouter.get('/health', (_req, res) => {
  res.json({
    status: 'ok',
    service: 'CampusGenie API',
    timestamp: new Date().toISOString(),
  });
});

aiRouter.get('/auth/session', requireFirebaseAuth, (req, res) => {
  res.json({
    verified: true,
    user: req.authUser,
  });
});

aiRouter.use('/ai', requireFirebaseAuth, aiRateLimiter);

aiRouter.post('/ai/chat', async (req, res, next) => {
  try {
    const {
      message,
      history = [],
      role = 'student',
      tone = 'academic',
      language = 'en',
      autoDetectLanguage = true,
      attachment,
    } = req.body ?? {};
    if (typeof message !== 'string' || !message.trim()) {
      return res.status(400).json({ error: 'A non-empty message is required.' });
    }
    if (message.length > 8000) {
      return res.status(400).json({ error: 'Message exceeds the 8,000 character limit.' });
    }

    let validAttachment:
      | { fileName: string; mimeType: string; base64Data: string }
      | undefined;

    if (attachment !== undefined && attachment !== null) {
      if (
        typeof attachment !== 'object' ||
        typeof attachment.base64Data !== 'string' ||
        typeof attachment.mimeType !== 'string' ||
        typeof attachment.fileName !== 'string'
      ) {
        return res.status(400).json({ error: 'Invalid attachment payload.' });
      }
      if (attachment.base64Data.length > 18 * 1024 * 1024) {
        return res.status(400).json({ error: 'Attachment payload exceeds maximum allowed size.' });
      }
      validAttachment = {
        fileName: attachment.fileName.slice(0, 180),
        mimeType: attachment.mimeType.slice(0, 100),
        base64Data: attachment.base64Data,
      };
    }

    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');

    const requestedRole = ['student', 'faculty', 'admin'].includes(role) ? role : 'student';
    const effectiveRole: CampusRole =
      requestedRole === 'admin' && !req.authUser?.isBootstrappedAdmin ? 'faculty' : (requestedRole as CampusRole);

    await streamCampusChat({
      message: message.trim(),
      history: sanitizeHistory(history),
      role: effectiveRole,
      tone: (['concise', 'academic', 'socratic'].includes(tone) ? tone : 'academic') as TonePreference,
      language: normalizeSupportedLanguage(language, 'en'),
      autoDetectLanguage: autoDetectLanguage !== false,
      attachment: validAttachment,
      onMeta: (meta) => {
        res.write(`data: ${JSON.stringify({ meta })}\n\n`);
      },
      onDelta: (chunk) => {
        res.write(`data: ${JSON.stringify({ text: chunk })}\n\n`);
      },
    });

    res.write(`data: ${JSON.stringify({ done: true })}\n\n`);
    res.end();
  } catch (err) {
    if (!res.headersSent) {
      next(err);
    } else {
      const message = err instanceof Error ? err.message : 'Streaming interrupted.';
      res.write(`data: ${JSON.stringify({ error: message })}\n\n`);
      res.end();
    }
  }
});

aiRouter.post('/ai/detect-language', async (req, res, next) => {
  try {
    const { text } = req.body ?? {};
    if (typeof text !== 'string' || !text.trim()) {
      return res.status(400).json({ error: 'Text is required for language detection.' });
    }
    const detection = await detectTextLanguage(text.trim().slice(0, 2000));
    res.json(detection);
  } catch (err) {
    next(err);
  }
});

aiRouter.post('/ai/translate', async (req, res, next) => {
  try {
    const { text, targetLanguage, sourceLanguage, kind = 'general' } = req.body ?? {};
    if (typeof text !== 'string' || !text.trim()) {
      return res.status(400).json({ error: 'Text to translate is required.' });
    }
    if (text.length > 15000) {
      return res.status(400).json({ error: 'Text exceeds the 15,000 character limit.' });
    }
    if (!targetLanguage) {
      return res.status(400).json({ error: 'Target language is required.' });
    }

    const safeTarget = normalizeSupportedLanguage(targetLanguage, 'en');
    const safeSource = sourceLanguage ? normalizeSupportedLanguage(sourceLanguage, 'en') : undefined;
    const safeKind = ['academic', 'announcement', 'general'].includes(kind)
      ? (kind as 'academic' | 'announcement' | 'general')
      : 'general';

    const translation = await translateAcademicOrCampusContent({
      text: text.trim(),
      targetLanguage: safeTarget,
      sourceLanguage: safeSource,
      kind: safeKind,
    });

    res.json(translation);
  } catch (err) {
    next(err);
  }
});

aiRouter.post('/ai/study', async (req, res, next) => {
  try {
    const {
      topic,
      subject = 'General Studies',
      mode = 'guide',
      notes = '',
      difficulty = 'intermediate',
      language = 'en',
    } = req.body ?? {};

    if (typeof topic !== 'string' || !topic.trim()) {
      return res.status(400).json({ error: 'Study topic is required.' });
    }

    const validModes: StudyMode[] = ['guide', 'flashcards', 'quiz', 'breakdown'];
    const validDiff = ['introductory', 'intermediate', 'advanced'] as const;

    const result = await generateStudyMaterial({
      topic: topic.trim().slice(0, 300),
      subject: String(subject).trim().slice(0, 120) || 'General Studies',
      mode: validModes.includes(mode) ? mode : 'guide',
      notes: typeof notes === 'string' ? notes.slice(0, 8000) : '',
      difficulty: validDiff.includes(difficulty) ? difficulty : 'intermediate',
      language: normalizeSupportedLanguage(language, 'en'),
    });

    res.json({ result });
  } catch (err) {
    next(err);
  }
});

aiRouter.post('/ai/pdf-analyze', async (req, res, next) => {
  try {
    const {
      base64Data,
      fileName = 'document.pdf',
      mode = 'summary',
      question = '',
      language = 'en',
    } = req.body ?? {};

    if (typeof base64Data !== 'string' || base64Data.length < 16) {
      return res.status(400).json({ error: 'A valid base64-encoded PDF file is required.' });
    }

    const validModes: PdfAnalysisMode[] = ['summary', 'concepts', 'questions', 'actions'];
    const analysis = await analyzePdfDocument({
      base64Data,
      fileName: String(fileName).slice(0, 180),
      mode: validModes.includes(mode) ? mode : 'summary',
      question: typeof question === 'string' ? question.slice(0, 1000) : undefined,
      language: normalizeSupportedLanguage(language, 'en'),
    });

    res.json({ analysis });
  } catch (err) {
    next(err);
  }
});

aiRouter.post('/ai/voice/transcribe', async (req, res, next) => {
  try {
    const { base64Audio, mimeType = 'audio/webm', language } = req.body ?? {};
    if (typeof base64Audio !== 'string' || base64Audio.length < 16) {
      return res.status(400).json({ error: 'Recorded audio payload is required.' });
    }

    const transcript = await transcribeVoiceAudio({
      base64Audio,
      mimeType: String(mimeType),
      language: language ? normalizeSupportedLanguage(language, 'en') : undefined,
    });

    res.json({ transcript });
  } catch (err) {
    next(err);
  }
});

aiRouter.post('/ai/voice/respond', async (req, res, next) => {
  try {
    const { transcript, role = 'student', language = 'en', autoDetectLanguage = true } = req.body ?? {};
    if (typeof transcript !== 'string' || !transcript.trim()) {
      return res.status(400).json({ error: 'Transcript or text prompt is required.' });
    }

    const requestedRole = ['student', 'faculty', 'admin'].includes(role) ? role : 'student';
    const effectiveRole: CampusRole =
      requestedRole === 'admin' && !req.authUser?.isBootstrappedAdmin ? 'faculty' : (requestedRole as CampusRole);

    const voiceResult = await generateVoiceReply({
      transcript: transcript.trim().slice(0, 4000),
      role: effectiveRole,
      language: normalizeSupportedLanguage(language, 'en'),
      autoDetectLanguage: autoDetectLanguage !== false,
    });

    res.json(voiceResult);
  } catch (err) {
    next(err);
  }
});

aiRouter.post('/ai/voice/tts', async (req, res, next) => {
  try {
    const { text, voice = 'Kore', language = 'en' } = req.body ?? {};
    if (typeof text !== 'string' || !text.trim()) {
      return res.status(400).json({ error: 'Text for speech synthesis is required.' });
    }

    const validVoices: TtsVoiceName[] = ['Kore', 'Puck', 'Charon', 'Fenrir', 'Zephyr'];
    const audio = await synthesizeSpeech({
      text: text.trim(),
      voice: validVoices.includes(voice) ? voice : 'Kore',
      language: normalizeSupportedLanguage(language, 'en'),
    });

    res.json(audio);
  } catch (err) {
    next(err);
  }
});

aiRouter.post('/ai/scan-notice', async (req, res, next) => {
  try {
    const { base64Image, mimeType = 'image/jpeg', language = 'en' } = req.body ?? {};
    if (typeof base64Image !== 'string' || base64Image.length < 16) {
      return res.status(400).json({ error: 'Notice image payload is required.' });
    }
    const result = await scanNoticeImage({
      base64Image,
      mimeType: String(mimeType),
      language: normalizeSupportedLanguage(language, 'en'),
    });
    res.json(result);
  } catch (err) {
    next(err);
  }
});

aiRouter.post('/ai/draft-comm', async (req, res, next) => {
  try {
    const { purpose, recipientRole = 'Student Body', tone = 'Professional', keyPoints = '', language = 'en' } = req.body ?? {};
    if (typeof purpose !== 'string' || !purpose.trim()) {
      return res.status(400).json({ error: 'Communication purpose is required.' });
    }
    const result = await draftCommunicationMessage({
      purpose: purpose.trim().slice(0, 500),
      recipientRole: String(recipientRole).slice(0, 100),
      tone: String(tone).slice(0, 80),
      keyPoints: typeof keyPoints === 'string' ? keyPoints.slice(0, 2000) : '',
      language: normalizeSupportedLanguage(language, 'en'),
    });
    res.json(result);
  } catch (err) {
    next(err);
  }
});
