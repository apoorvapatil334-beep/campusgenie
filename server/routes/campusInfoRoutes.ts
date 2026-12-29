import { Router } from 'express';
import { normalizeSupportedLanguage } from '../config/languages.js';
import { requireFirebaseAuth } from '../middleware/firebaseAuth.js';
import { createRateLimiter } from '../middleware/rateLimiter.js';
import {
  ExternalDocumentStorageAdapter,
  MongoCampusRetrieverAdapter,
  isScopePermittedForRole,
} from '../retrieval/mongoAdapter.js';
import { retrieveWithSemanticRerank } from '../retrieval/retriever.js';
import type {
  ApprovedKnowledgeDocument,
  CampusInfoCategory,
  CampusRole,
  DocumentAccessScope,
  DocumentStorageProvider,
} from '../retrieval/types.js';
import { answerCampusRagQuestion, extractApprovedDocumentPages } from '../services/gemini.js';

export const campusInfoRouter = Router();

const campusInfoLimiter = createRateLimiter({
  windowMs: 60_000,
  maxRequests: 40,
});

const VALID_CATEGORIES = new Set<CampusInfoCategory>([
  'college-details',
  'departments',
  'courses',
  'faculty',
  'academic-calendar',
  'timetable',
  'exam-schedules',
  'syllabus',
  'notices',
  'events',
  'library',
  'rules',
  'student-services',
  'contacts',
]);

const VALID_SCOPES = new Set<DocumentAccessScope>(['public', 'student', 'faculty', 'admin']);
const VALID_PROVIDERS = new Set<DocumentStorageProvider>(['firestore', 'mongodb', 'object-storage']);

campusInfoRouter.use('/campus-info', requireFirebaseAuth, campusInfoLimiter);

campusInfoRouter.get('/campus-info/retrieval-status', (_req, res) => {
  const mongo = new MongoCampusRetrieverAdapter();
  const storage = new ExternalDocumentStorageAdapter();

  res.json({
    ragPipeline: 'Hybrid BM25 + Gemini Embedding Reranker -> Grounded Gemini Synthesis',
    retrievers: [
      {
        name: 'Approved Campus Knowledge Base & Live Registries',
        active: true,
        type: 'firestore',
      },
      {
        name: mongo.providerName,
        active: mongo.isAvailable(),
        type: 'mongodb',
        details: mongo.isAvailable()
          ? `${mongo.getConnectionSummary().database}.${mongo.getConnectionSummary().collection}`
          : 'Ready — configure MONGODB_URI in server environment to stream additional collections',
      },
    ],
    storage: storage.getStatus(),
  });
});

campusInfoRouter.post('/campus-info/extract-document', async (req, res, next) => {
  try {
    const verifiedRole: CampusRole = req.authUser?.role ?? 'student';
    if (verifiedRole !== 'admin' && verifiedRole !== 'faculty') {
      return res.status(403).json({
        error: 'Only verified Faculty and Administrator accounts can index campus documents.',
      });
    }

    const {
      title = '',
      fileName = '',
      mimeType = '',
      base64Data = '',
      rawText = '',
    } = req.body ?? {};

    if (typeof title !== 'string' || !title.trim()) {
      return res.status(400).json({ error: 'Document title is required before indexing.' });
    }

    if (typeof base64Data === 'string' && base64Data.length > 16 * 1024 * 1024) {
      return res.status(400).json({ error: 'Document file exceeds the 12MB raw upload limit.' });
    }

    if (!base64Data && (typeof rawText !== 'string' || !rawText.trim())) {
      return res.status(400).json({ error: 'Upload a PDF/text file or enter document text.' });
    }

    const extracted = await extractApprovedDocumentPages({
      title: title.trim().slice(0, 180),
      fileName: typeof fileName === 'string' && fileName.trim() ? fileName.trim().slice(0, 180) : 'Campus_Document.txt',
      mimeType: typeof mimeType === 'string' ? mimeType.slice(0, 100) : 'text/plain',
      base64Data: typeof base64Data === 'string' && base64Data.length > 0 ? base64Data : undefined,
      rawText: typeof rawText === 'string' ? rawText.slice(0, 30000) : undefined,
    });

    res.json(extracted);
  } catch (err) {
    next(err);
  }
});

campusInfoRouter.post('/campus-info/ask', async (req, res, next) => {
  try {
    const {
      question = '',
      categoryFilter = 'all',
      documents = [],
      language = 'en',
      autoDetectLanguage = true,
    } = req.body ?? {};

    if (typeof question !== 'string' || !question.trim()) {
      return res.status(400).json({ error: 'Please enter a campus information question.' });
    }

    // Use server-verified role from Firebase token / profile, never req.body.role
    const effectiveRole: CampusRole = req.authUser?.role ?? 'student';

    const safeCategory: CampusInfoCategory | 'all' =
      categoryFilter !== 'all' && VALID_CATEGORIES.has(categoryFilter as CampusInfoCategory)
        ? (categoryFilter as CampusInfoCategory)
        : 'all';

    const sanitizedDocs: ApprovedKnowledgeDocument[] = [];
    if (Array.isArray(documents)) {
      for (const rawDoc of documents.slice(0, 120)) {
        if (!rawDoc || typeof rawDoc !== 'object') continue;
        const d = rawDoc as Record<string, unknown>;
        const scope = VALID_SCOPES.has(d.accessScope as DocumentAccessScope)
          ? (d.accessScope as DocumentAccessScope)
          : 'public';
        if (!isScopePermittedForRole(scope, effectiveRole)) continue;
        if (d.isApproved !== true) continue;

        const category = VALID_CATEGORIES.has(d.category as CampusInfoCategory)
          ? (d.category as CampusInfoCategory)
          : 'college-details';

        const provider = VALID_PROVIDERS.has(d.storageProvider as DocumentStorageProvider)
          ? (d.storageProvider as DocumentStorageProvider)
          : 'firestore';

        const content = typeof d.content === 'string' ? d.content.trim().slice(0, 30000) : '';
        if (!content) continue;

        sanitizedDocs.push({
          id: typeof d.id === 'string' ? d.id.slice(0, 128) : `doc-${sanitizedDocs.length + 1}`,
          title: typeof d.title === 'string' ? d.title.trim().slice(0, 180) : 'Campus Document',
          category,
          department:
            typeof d.department === 'string'
              ? d.department.trim().slice(0, 100)
              : 'Campus Administration',
          sourceFileName:
            typeof d.sourceFileName === 'string'
              ? d.sourceFileName.trim().slice(0, 180)
              : 'Campus_Document',
          storageProvider: provider,
          storageUri: typeof d.storageUri === 'string' ? d.storageUri.trim().slice(0, 500) : undefined,
          pageCount:
            typeof d.pageCount === 'number' && Number.isFinite(d.pageCount)
              ? Math.max(1, Math.min(500, Math.round(d.pageCount)))
              : 1,
          accessScope: scope,
          content,
          isApproved: true,
        });
      }
    }

    const { hits, retrievalMode, connectorsUsed } = await retrieveWithSemanticRerank({
      query: {
        queryText: question.trim().slice(0, 600),
        role: effectiveRole,
        categoryFilter: safeCategory,
        topK: 6,
      },
      approvedDocs: sanitizedDocs,
    });

    const numberedChunks = hits.map((hit, idx) => ({
      citationIndex: idx + 1,
      documentId: hit.chunk.documentId,
      title: hit.chunk.title,
      category: hit.chunk.category,
      sourceFileName: hit.chunk.sourceFileName,
      pageReference: hit.chunk.pageReference,
      accessScope: hit.chunk.accessScope,
      storageProvider: hit.chunk.storageProvider,
      storageUrl: hit.chunk.storageUrl,
      sectionTitle: hit.chunk.sectionTitle,
      text: hit.chunk.text,
    }));

    const ragResult = await answerCampusRagQuestion({
      question: question.trim().slice(0, 600),
      role: effectiveRole,
      chunks: numberedChunks,
      language: normalizeSupportedLanguage(language, 'en'),
      autoDetectLanguage: autoDetectLanguage !== false,
    });

    const citations = numberedChunks
      .filter((c) => ragResult.usedSourceIndices.includes(c.citationIndex))
      .map((c) => ({
        citationIndex: c.citationIndex,
        documentId: c.documentId,
        title: c.title,
        category: c.category,
        sourceFileName: c.sourceFileName,
        pageReference: c.pageReference,
        accessScope: c.accessScope,
        storageProvider: c.storageProvider,
        storageUrl: c.storageUrl,
        excerpt: c.text.slice(0, 320) + (c.text.length > 320 ? '...' : ''),
      }));

    res.json({
      answer: ragResult.answer,
      answeredFromSources: ragResult.answeredFromSources,
      missingInformationNotice: ragResult.missingInformationNotice,
      citations,
      retrievedChunkCount: numberedChunks.length,
      retrievalMode,
      connectorsUsed,
      detectedLanguage: ragResult.detectedLanguage,
      responseLanguage: ragResult.responseLanguage,
    });
  } catch (err) {
    next(err);
  }
});
