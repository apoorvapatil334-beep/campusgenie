import { Router } from 'express';
import { env } from '../config/env.js';
import { requireFirebaseAuth } from '../middleware/firebaseAuth.js';
import { createRateLimiter } from '../middleware/rateLimiter.js';
import { generateStudentPlannerTasks, parseFacultyStudyMaterial } from '../services/gemini.js';

export const dashboardRouter = Router();

const dashboardLimiter = createRateLimiter({
  windowMs: 60_000,
  maxRequests: 40,
});

dashboardRouter.use('/dashboard', requireFirebaseAuth, dashboardLimiter);

dashboardRouter.get('/dashboard/runtime', (req, res) => {
  const memory = process.memoryUsage();
  const uptimeSeconds = Math.floor(process.uptime());

  res.json({
    serverTime: new Date().toISOString(),
    uptimeSeconds,
    nodeVersion: process.version,
    memoryHeapMb: Math.round((memory.heapUsed / (1024 * 1024)) * 10) / 10,
    aiConfigured: Boolean(env.geminiApiKey),
    rateLimitPolicy: '30 AI req/min · 40 dashboard req/min per IP',
    authenticatedUid: req.authUser?.uid || '',
    isBootstrappedAdmin: Boolean(req.authUser?.isBootstrappedAdmin),
  });
});

dashboardRouter.post('/dashboard/materials/extract', async (req, res, next) => {
  try {
    const {
      fileName = '',
      mimeType = '',
      base64Data = '',
      notesText = '',
      title = '',
      courseCode = '',
    } = req.body ?? {};

    if (typeof title !== 'string' || !title.trim() || typeof courseCode !== 'string' || !courseCode.trim()) {
      return res.status(400).json({ error: 'Course code and material title are required.' });
    }

    if (typeof base64Data === 'string' && base64Data.length > 16 * 1024 * 1024) {
      return res.status(400).json({ error: 'Uploaded file exceeds the 12MB raw file limit.' });
    }

    if (!base64Data && (typeof notesText !== 'string' || !notesText.trim())) {
      return res.status(400).json({ error: 'Provide lecture notes or upload a PDF/text file.' });
    }

    const summary = await parseFacultyStudyMaterial({
      fileName: typeof fileName === 'string' ? fileName.slice(0, 180) : undefined,
      mimeType: typeof mimeType === 'string' ? mimeType.slice(0, 100) : undefined,
      base64Data: typeof base64Data === 'string' && base64Data.length > 0 ? base64Data : undefined,
      notesText: typeof notesText === 'string' ? notesText.slice(0, 10000) : undefined,
      title: title.trim().slice(0, 160),
      courseCode: courseCode.trim().slice(0, 32),
    });

    res.json({ summary });
  } catch (err) {
    next(err);
  }
});

dashboardRouter.post('/dashboard/study-planner/suggest', async (req, res, next) => {
  try {
    const { subject = '', focusNotes = '', targetDate = '' } = req.body ?? {};
    if (typeof subject !== 'string' || !subject.trim() || typeof focusNotes !== 'string' || !focusNotes.trim()) {
      return res.status(400).json({ error: 'Subject and study focus notes are required.' });
    }

    const tasks = await generateStudentPlannerTasks({
      subject: subject.trim().slice(0, 100),
      focusNotes: focusNotes.trim().slice(0, 1500),
      targetDate: typeof targetDate === 'string' ? targetDate.trim().slice(0, 40) : undefined,
    });

    res.json({ tasks });
  } catch (err) {
    next(err);
  }
});
