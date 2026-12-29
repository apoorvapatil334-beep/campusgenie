import { auth } from '../config/firebase.ts';
import { getActiveMongoToken } from './mongoService.ts';
import type {
  CampusInfoCategory,
  CampusRagResponse,
  DocumentAccessScope,
  DocumentStorageProvider,
  GeneratedStudyMaterial,
  PdfAnalysisMode,
  StudyMode,
  SupportedLanguage,
  TonePreference,
  TranslationResult,
  TtsVoiceName,
  UserRole,
} from '../types/index.ts';
import type { CommunicationDraftResult, ScannedNoticeAnalysis } from '../types/smartCampus.ts';

async function getAuthHeaders(): Promise<Record<string, string>> {
  const mongoToken = getActiveMongoToken();
  if (mongoToken) {
    return {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${mongoToken}`,
    };
  }
  const currentUser = auth.currentUser;
  const token = currentUser ? await currentUser.getIdToken().catch(() => 'offline-guest-token') : 'offline-guest-token';
  return {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${token}`,
  };
}

async function parseErrorResponse(res: Response): Promise<string> {
  try {
    const data = await res.json();
    if (data && typeof data.error === 'string') {
      return data.error;
    }
  } catch {
    // Fallback to status text
  }
  return res.statusText || 'Request failed';
}

export async function verifyBackendSession(): Promise<{
  verified: boolean;
  user: { uid: string; email: string; emailVerified: boolean; isBootstrappedAdmin: boolean };
}> {
  const headers = await getAuthHeaders();
  const response = await fetch('/api/auth/session', { headers });
  if (!response.ok) {
    throw new Error(await parseErrorResponse(response));
  }
  return response.json();
}

export async function streamCampusChat(params: {
  message: string;
  history: Array<{ sender: 'user' | 'assistant'; text: string }>;
  role: UserRole;
  tone: TonePreference;
  language?: SupportedLanguage;
  autoDetectLanguage?: boolean;
  attachment?: {
    fileName: string;
    mimeType: string;
    base64Data: string;
  };
  onMeta?: (meta: { detectedLanguage: SupportedLanguage; targetLanguage: SupportedLanguage }) => void;
  onChunk: (text: string) => void;
  signal?: AbortSignal;
}): Promise<string> {
  const headers = await getAuthHeaders();
  const response = await fetch('/api/ai/chat', {
    method: 'POST',
    headers,
    body: JSON.stringify({
      message: params.message,
      history: params.history,
      role: params.role,
      tone: params.tone,
      language: params.language ?? 'en',
      autoDetectLanguage: params.autoDetectLanguage !== false,
      attachment: params.attachment,
    }),
    signal: params.signal,
  });

  if (!response.ok) {
    throw new Error(await parseErrorResponse(response));
  }

  const reader = response.body?.getReader();
  if (!reader) {
    throw new Error('Streaming response body unavailable.');
  }

  const decoder = new TextDecoder();
  let fullText = '';
  let buffer = '';

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split('\n');
    buffer = lines.pop() ?? '';

    for (const line of lines) {
      if (!line.startsWith('data: ')) continue;
      const payloadStr = line.slice(6).trim();
      if (!payloadStr) continue;
      const payload = JSON.parse(payloadStr) as {
        meta?: { detectedLanguage: SupportedLanguage; targetLanguage: SupportedLanguage };
        text?: string;
        done?: boolean;
        error?: string;
      };
      if (payload.error) {
        throw new Error(payload.error);
      }
      if (payload.meta) {
        params.onMeta?.(payload.meta);
      }
      if (payload.text) {
        fullText += payload.text;
        params.onChunk(fullText);
      }
    }
  }

  return fullText;
}

export async function translateCampusText(params: {
  text: string;
  targetLanguage: SupportedLanguage;
  sourceLanguage?: SupportedLanguage;
  kind?: 'academic' | 'announcement' | 'general';
}): Promise<TranslationResult> {
  const headers = await getAuthHeaders();
  const response = await fetch('/api/ai/translate', {
    method: 'POST',
    headers,
    body: JSON.stringify(params),
  });
  if (!response.ok) {
    throw new Error(await parseErrorResponse(response));
  }
  return (await response.json()) as TranslationResult;
}

export async function detectTextLanguage(text: string): Promise<{
  detectedLanguage: SupportedLanguage;
  explicitTargetLanguage: SupportedLanguage | null;
  confidence: string;
}> {
  const headers = await getAuthHeaders();
  const response = await fetch('/api/ai/detect-language', {
    method: 'POST',
    headers,
    body: JSON.stringify({ text }),
  });
  if (!response.ok) {
    throw new Error(await parseErrorResponse(response));
  }
  return (await response.json()) as {
    detectedLanguage: SupportedLanguage;
    explicitTargetLanguage: SupportedLanguage | null;
    confidence: string;
  };
}

export async function generateStudyMaterial(params: {
  topic: string;
  subject: string;
  mode: StudyMode;
  notes?: string;
  difficulty: 'introductory' | 'intermediate' | 'advanced';
  language?: SupportedLanguage;
}): Promise<GeneratedStudyMaterial> {
  const headers = await getAuthHeaders();
  const response = await fetch('/api/ai/study', {
    method: 'POST',
    headers,
    body: JSON.stringify(params),
  });

  if (!response.ok) {
    throw new Error(await parseErrorResponse(response));
  }

  const data = (await response.json()) as { result: GeneratedStudyMaterial };
  return data.result;
}

export async function analyzePdfDocument(params: {
  base64Data: string;
  fileName: string;
  mode: PdfAnalysisMode;
  question?: string;
  language?: SupportedLanguage;
}): Promise<string> {
  const headers = await getAuthHeaders();
  const response = await fetch('/api/ai/pdf-analyze', {
    method: 'POST',
    headers,
    body: JSON.stringify(params),
  });

  if (!response.ok) {
    throw new Error(await parseErrorResponse(response));
  }

  const data = (await response.json()) as { analysis: string };
  return data.analysis;
}

export async function transcribeVoiceAudio(params: {
  base64Audio: string;
  mimeType: string;
  language?: SupportedLanguage;
}): Promise<string> {
  const headers = await getAuthHeaders();
  const response = await fetch('/api/ai/voice/transcribe', {
    method: 'POST',
    headers,
    body: JSON.stringify(params),
  });

  if (!response.ok) {
    throw new Error(await parseErrorResponse(response));
  }

  const data = (await response.json()) as { transcript: string };
  return data.transcript;
}

export async function generateVoiceReply(params: {
  transcript: string;
  role: UserRole;
  language?: SupportedLanguage;
  autoDetectLanguage?: boolean;
}): Promise<{
  reply: string;
  detectedLanguage?: SupportedLanguage;
  targetLanguage?: SupportedLanguage;
}> {
  const headers = await getAuthHeaders();
  const response = await fetch('/api/ai/voice/respond', {
    method: 'POST',
    headers,
    body: JSON.stringify(params),
  });

  if (!response.ok) {
    throw new Error(await parseErrorResponse(response));
  }

  return (await response.json()) as {
    reply: string;
    detectedLanguage?: SupportedLanguage;
    targetLanguage?: SupportedLanguage;
  };
}

export async function synthesizeVoiceSpeech(params: {
  text: string;
  voice: TtsVoiceName;
  language?: SupportedLanguage;
}): Promise<{ data: string; mimeType: string }> {
  const headers = await getAuthHeaders();
  const response = await fetch('/api/ai/voice/tts', {
    method: 'POST',
    headers,
    body: JSON.stringify(params),
  });

  if (!response.ok) {
    throw new Error(await parseErrorResponse(response));
  }

  return (await response.json()) as { data: string; mimeType: string };
}

export interface DashboardRuntimeInfo {
  serverTime: string;
  uptimeSeconds: number;
  nodeVersion: string;
  memoryHeapMb: number;
  aiConfigured: boolean;
  rateLimitPolicy: string;
  authenticatedUid: string;
  isBootstrappedAdmin: boolean;
}

export async function fetchDashboardRuntime(): Promise<DashboardRuntimeInfo> {
  const headers = await getAuthHeaders();
  const response = await fetch('/api/dashboard/runtime', { headers });
  if (!response.ok) {
    throw new Error(await parseErrorResponse(response));
  }
  return (await response.json()) as DashboardRuntimeInfo;
}

export async function extractFacultyMaterialSummary(params: {
  title: string;
  courseCode: string;
  fileName?: string;
  mimeType?: string;
  base64Data?: string;
  notesText?: string;
}): Promise<string> {
  const headers = await getAuthHeaders();
  const response = await fetch('/api/dashboard/materials/extract', {
    method: 'POST',
    headers,
    body: JSON.stringify(params),
  });
  if (!response.ok) {
    throw new Error(await parseErrorResponse(response));
  }
  const data = (await response.json()) as { summary: string };
  return data.summary;
}

export async function suggestStudentStudyTasks(params: {
  subject: string;
  focusNotes: string;
  targetDate?: string;
}): Promise<
  Array<{
    title: string;
    subject: string;
    dueDate: string;
    priority: 'low' | 'medium' | 'high';
    notes: string;
  }>
> {
  const headers = await getAuthHeaders();
  const response = await fetch('/api/dashboard/study-planner/suggest', {
    method: 'POST',
    headers,
    body: JSON.stringify(params),
  });
  if (!response.ok) {
    throw new Error(await parseErrorResponse(response));
  }
  const data = (await response.json()) as {
    tasks: Array<{
      title: string;
      subject: string;
      dueDate: string;
      priority: 'low' | 'medium' | 'high';
      notes: string;
    }>;
  };
  return data.tasks;
}

export interface RetrievalSystemStatus {
  ragPipeline: string;
  retrievers: Array<{
    name: string;
    active: boolean;
    type: string;
    details?: string;
  }>;
  storage: {
    adapter: string;
    configured: boolean;
    target: string;
  };
}

export interface ApprovedDocumentPayload {
  id: string;
  title: string;
  category: CampusInfoCategory;
  department: string;
  sourceFileName: string;
  storageProvider: DocumentStorageProvider;
  storageUri?: string;
  pageCount: number;
  accessScope: DocumentAccessScope;
  content: string;
  isApproved: boolean;
}

export async function fetchRetrievalSystemStatus(): Promise<RetrievalSystemStatus> {
  const headers = await getAuthHeaders();
  const response = await fetch('/api/campus-info/retrieval-status', { headers });
  if (!response.ok) {
    throw new Error(await parseErrorResponse(response));
  }
  return (await response.json()) as RetrievalSystemStatus;
}

export async function extractApprovedCampusDocument(params: {
  title: string;
  fileName: string;
  mimeType: string;
  base64Data?: string;
  rawText?: string;
}): Promise<{ summary: string; pageCount: number; formattedPageText: string }> {
  const headers = await getAuthHeaders();
  const response = await fetch('/api/campus-info/extract-document', {
    method: 'POST',
    headers,
    body: JSON.stringify(params),
  });
  if (!response.ok) {
    throw new Error(await parseErrorResponse(response));
  }
  return (await response.json()) as {
    summary: string;
    pageCount: number;
    formattedPageText: string;
  };
}

export async function askCampusInfoAssistant(params: {
  question: string;
  categoryFilter: CampusInfoCategory | 'all';
  role: UserRole;
  documents: ApprovedDocumentPayload[];
  language?: SupportedLanguage;
  autoDetectLanguage?: boolean;
}): Promise<CampusRagResponse> {
  const headers = await getAuthHeaders();
  const response = await fetch('/api/campus-info/ask', {
    method: 'POST',
    headers,
    body: JSON.stringify(params),
  });
  if (!response.ok) {
    throw new Error(await parseErrorResponse(response));
  }
  return (await response.json()) as CampusRagResponse;
}

export async function scanNoticeImage(params: {
  base64Image: string;
  mimeType: string;
  language?: SupportedLanguage;
}): Promise<ScannedNoticeAnalysis> {
  const headers = await getAuthHeaders();
  const response = await fetch('/api/ai/scan-notice', {
    method: 'POST',
    headers,
    body: JSON.stringify(params),
  });
  if (!response.ok) {
    throw new Error(await parseErrorResponse(response));
  }
  return (await response.json()) as ScannedNoticeAnalysis;
}

export async function draftCommunication(params: {
  purpose: string;
  recipientRole: string;
  tone: string;
  keyPoints: string;
  language?: SupportedLanguage;
}): Promise<CommunicationDraftResult> {
  const headers = await getAuthHeaders();
  const response = await fetch('/api/ai/draft-comm', {
    method: 'POST',
    headers,
    body: JSON.stringify(params),
  });
  if (!response.ok) {
    throw new Error(await parseErrorResponse(response));
  }
  return (await response.json()) as CommunicationDraftResult;
}



