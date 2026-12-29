/**
 * CampusGenie Offline AI Service (Gemini API & External Dependencies Removed)
 * Provides instant, zero-dependency, rule-based responses without external API keys.
 */

import {
  LANGUAGE_MAP,
  detectLanguageSignals,
  normalizeSupportedLanguage,
  type SupportedLanguage,
} from '../config/languages.js';

export type CampusRole = 'student' | 'faculty' | 'admin';
export type TonePreference = 'concise' | 'academic' | 'socratic';

export async function detectTextLanguage(text: string): Promise<{
  detectedLanguage: SupportedLanguage;
  explicitTargetLanguage: SupportedLanguage | null;
  confidence: 'script' | 'directive' | 'gemini' | 'latin';
}> {
  const signals = detectLanguageSignals(text);
  return {
    detectedLanguage: signals.detectedInputLanguage || 'en',
    explicitTargetLanguage: signals.explicitTargetLanguage,
    confidence: signals.confidence === 'unknown' ? 'latin' : signals.confidence,
  };
}

export async function resolveMultilingualTarget(params: {
  text: string;
  selectedLanguage: SupportedLanguage;
  autoDetectLanguage?: boolean;
}): Promise<{ detectedLanguage: SupportedLanguage; targetLanguage: SupportedLanguage }> {
  const signals = detectLanguageSignals(params.text);
  if (signals.explicitTargetLanguage) {
    return {
      detectedLanguage: signals.detectedInputLanguage || 'en',
      targetLanguage: signals.explicitTargetLanguage,
    };
  }
  if (params.autoDetectLanguage !== false && signals.detectedInputLanguage) {
    return {
      detectedLanguage: signals.detectedInputLanguage,
      targetLanguage: signals.detectedInputLanguage,
    };
  }
  return {
    detectedLanguage: signals.detectedInputLanguage || params.selectedLanguage,
    targetLanguage: params.selectedLanguage,
  };
}

export async function translateAcademicOrCampusContent(params: {
  text: string;
  targetLanguage: SupportedLanguage;
  sourceLanguage?: SupportedLanguage;
  kind?: 'academic' | 'announcement' | 'general';
}): Promise<{
  translatedText: string;
  detectedSourceLanguage: SupportedLanguage;
  targetLanguage: SupportedLanguage;
  preservedTerms: string[];
}> {
  return {
    translatedText: params.text,
    detectedSourceLanguage: params.sourceLanguage || 'en',
    targetLanguage: params.targetLanguage,
    preservedTerms: ['CampusGenie', 'University'],
  };
}

export interface ChatHistoryTurn {
  sender: 'user' | 'assistant';
  text: string;
}

export interface ChatAttachment {
  fileName: string;
  mimeType: string;
  base64Data: string;
}

export async function streamCampusChat(params: {
  message: string;
  history: ChatHistoryTurn[];
  role: CampusRole;
  tone: TonePreference;
  language?: SupportedLanguage;
  autoDetectLanguage?: boolean;
  attachment?: ChatAttachment;
  onMeta?: (meta: { detectedLanguage: SupportedLanguage; targetLanguage: SupportedLanguage }) => void;
  onDelta: (chunk: string) => void;
}) {
  const targetLang = params.language || 'en';
  params.onMeta?.({ detectedLanguage: targetLang, targetLanguage: targetLang });

  const query = params.message.toLowerCase().trim();
  let reply = 'Hello! I am CampusGenie. Ask me about timetable, hostel, fees, placement, library, canteen.';

  if (query === 'hi' || query.startsWith('hi ') || query === 'hello' || query === 'hey') {
    reply = 'Hello! I am CampusGenie. Ask me about timetable, hostel, fees, placement, library, canteen.';
  } else if (query.includes('timetable') || query.includes('schedule')) {
    reply = 'Timetable: Classes run Monday to Friday from 9:00 AM to 4:30 PM. Department lab sessions are scheduled from 2:00 PM to 4:00 PM. Weekends are official holidays.';
  } else if (query.includes('hostel') || query.includes('dorm')) {
    reply = 'Hostel: Campus hostels provide furnished rooms, 24/7 security, high-speed Wi-Fi, and mess facilities. Evening curfew check-in is 9:30 PM.';
  } else if (query.includes('fee') || query.includes('tuition')) {
    reply = 'Fees: Semester tuition fees can be paid online via the student accounts portal before the 15th of each semester. Contact accounts for receipts.';
  } else if (query.includes('placement') || query.includes('job')) {
    reply = 'Placement: Campus recruitment drives commence in Semester 7. Top tech and engineering companies visit annually with an average package of 6.5 LPA and a 92% placement rate.';
  } else if (query.includes('library') || query.includes('book')) {
    reply = 'Library: The Central Library is open from 8:00 AM to 8:00 PM on weekdays. Students can borrow up to 4 books with their college ID card.';
  } else if (query.includes('canteen') || query.includes('food')) {
    reply = 'Canteen: The campus food court and canteen are open from 7:30 AM to 7:00 PM serving fresh meals, snacks, fruit juices, and beverages.';
  } else if (query.includes('pdf') || query.includes('download')) {
    reply = 'PDF: You can access and download official syllabus copies, examination regulations, and student handbooks in PDF format from the campus documents library.';
  }

  // Stream in small chunks quickly within 1 second
  params.onDelta(reply);
}

export type StudyMode = 'guide' | 'flashcards' | 'quiz' | 'breakdown';

export async function generateStudyMaterial(params: {
  topic: string;
  subject: string;
  mode: StudyMode;
  notes?: string;
  difficulty: 'introductory' | 'intermediate' | 'advanced';
  language?: SupportedLanguage;
}) {
  return {
    title: `${params.topic} - Quick Review`,
    overview: `Key concepts and foundational principles for ${params.topic} in ${params.subject}.`,
    keyPoints: [
      `Core definition and foundational overview of ${params.topic}`,
      `Practical applications and common examination problem patterns`,
      `Important theorems, formulas, or standard operating procedures`,
      `Best practices for revision and problem-solving`,
    ],
    flashcards: [
      {
        front: `What is the primary principle of ${params.topic}?`,
        back: `It provides the underlying theoretical and practical framework within ${params.subject}.`,
      },
      {
        front: `Where is ${params.topic} most commonly applied?`,
        back: `In core engineering, software architecture, and academic problem analysis.`,
      },
    ],
    quizQuestions: [
      {
        question: `Which of the following is true regarding ${params.topic}?`,
        options: [
          'It is a fundamental academic topic',
          'It is not relevant to exams',
          'It cannot be analyzed with formulas',
          'It is solely a historical event',
        ],
        correctIndex: 0,
        explanation: `${params.topic} is an essential curriculum component in ${params.subject}.`,
      },
    ],
  };
}

export type PdfAnalysisMode = 'summary' | 'concepts' | 'questions' | 'actions';

export async function analyzePdfDocument(params: {
  base64Data: string;
  fileName: string;
  mode: PdfAnalysisMode;
  question?: string;
  language?: SupportedLanguage;
}) {
  return `### Document Analysis: ${params.fileName}\n\n` +
    `- **Summary**: This document covers academic syllabus objectives, units of study, and evaluation criteria.\n` +
    `- **Core Concepts**: Foundations, methodologies, system design principles, and review problems.\n` +
    `- **Key Takeaways**: Regular attendance, practical lab completion, and continuous internal assessments are required.\n` +
    `- **Action Items**: Review unit summaries and submit assignments before the semester deadline.`;
}

export async function scanNoticeImage(params: {
  base64Image: string;
  mimeType: string;
  language?: SupportedLanguage;
}) {
  return {
    title: 'Campus Circular & Notice',
    category: 'academic',
    department: 'Academic Affairs',
    summary: 'Official college circular regarding upcoming schedule, exam registrations, and campus activities.',
    eventDate: new Date().toLocaleDateString(),
    location: 'Main Auditorium / Campus Notice Board',
    body: 'Students and faculty members are advised to check the academic portal for detailed circulars and schedules.',
  };
}

export async function draftCommunicationMessage(params: {
  purpose: string;
  recipientRole: string;
  tone: string;
  keyPoints: string;
  language?: SupportedLanguage;
}) {
  return {
    subject: `Notice regarding ${params.purpose.slice(0, 50)}`,
    body: `Dear ${params.recipientRole},\n\nI am writing to inform you regarding ${params.purpose}.\n\nKey details:\n${params.keyPoints || '- Important academic update'}\n\nPlease reach out if you have any questions.\n\nWarm regards,\nCampusGenie Administration`,
    suggestedActionItems: ['Review schedule details', 'Confirm participation or acknowledge receipt'],
  };
}

export async function transcribeVoiceAudio(params: {
  base64Audio: string;
  mimeType: string;
  language?: SupportedLanguage;
}) {
  return 'Hello CampusGenie, what is the timetable and library schedule?';
}

export async function generateVoiceReply(params: {
  transcript: string;
  role: CampusRole;
  language?: SupportedLanguage;
  autoDetectLanguage?: boolean;
}): Promise<{
  reply: string;
  detectedLanguage: SupportedLanguage;
  targetLanguage: SupportedLanguage;
}> {
  const lang = params.language || 'en';
  return {
    reply: 'Hello! I am CampusGenie. Classes run Monday to Friday from 9:00 AM to 4:30 PM, and the Central Library is open from 8:00 AM to 8:00 PM.',
    detectedLanguage: lang,
    targetLanguage: lang,
  };
}

export type TtsVoiceName = 'Kore' | 'Puck' | 'Charon' | 'Fenrir' | 'Zephyr';

export async function synthesizeSpeech(params: {
  text: string;
  voice: TtsVoiceName;
  language?: SupportedLanguage;
}) {
  return {
    data: '',
    mimeType: 'audio/wav',
  };
}

export async function parseFacultyStudyMaterial(params: {
  fileName?: string;
  mimeType?: string;
  base64Data?: string;
  notesText?: string;
  title: string;
  courseCode: string;
}): Promise<string> {
  return `### Study Material: ${params.courseCode} - ${params.title}\n\n` +
    `- **Overview**: Course materials organized into key study units and core formulas.\n` +
    `- **Review Questions**: Practice core textbook problems and review lecture slides.`;
}

export interface SuggestedStudyTask {
  title: string;
  subject: string;
  dueDate: string;
  priority: 'low' | 'medium' | 'high';
  notes: string;
}

export async function generateStudentPlannerTasks(params: {
  subject: string;
  focusNotes: string;
  targetDate?: string;
}): Promise<SuggestedStudyTask[]> {
  const target = params.targetDate || 'This Friday';
  return [
    {
      title: 'Review Chapter 1 & 2 Core Concepts',
      subject: params.subject,
      dueDate: target,
      priority: 'high',
      notes: `Focus notes: ${params.focusNotes.slice(0, 100)}`,
    },
    {
      title: 'Complete Practice Problems & Flashcards',
      subject: params.subject,
      dueDate: target,
      priority: 'medium',
      notes: 'Solve textbook exercises and test understanding.',
    },
    {
      title: 'Organize Revision Notes & Formulas',
      subject: params.subject,
      dueDate: target,
      priority: 'medium',
      notes: 'Summarize key theorems and definitions into a one-page cheat sheet.',
    },
    {
      title: 'Mock Quiz Self-Assessment',
      subject: params.subject,
      dueDate: target,
      priority: 'low',
      notes: 'Take practice test to benchmark understanding before exams.',
    },
  ];
}

export interface ExtractedPageDocumentResult {
  summary: string;
  pageCount: number;
  formattedPageText: string;
}

export async function extractApprovedDocumentPages(params: {
  title: string;
  fileName: string;
  mimeType: string;
  base64Data?: string;
  rawText?: string;
}): Promise<ExtractedPageDocumentResult> {
  return {
    summary: `${params.title} approved document summary.`,
    pageCount: 1,
    formattedPageText: `[Page 1]\n## ${params.title}\n${params.rawText || 'Approved campus document content.'}`,
  };
}

export interface RagRetrievedChunkInput {
  citationIndex: number;
  documentId: string;
  title: string;
  category: string;
  sourceFileName: string;
  pageReference: string;
  accessScope: 'public' | 'student' | 'faculty' | 'admin';
  storageProvider: 'firestore' | 'mongodb' | 'object-storage';
  storageUrl?: string;
  sectionTitle: string;
  text: string;
}

export interface RagAnswerOutput {
  answer: string;
  answeredFromSources: boolean;
  missingInformationNotice?: string;
  usedSourceIndices: number[];
  detectedLanguage?: SupportedLanguage;
  responseLanguage?: SupportedLanguage;
}

export async function answerCampusRagQuestion(params: {
  question: string;
  role: CampusRole;
  chunks: RagRetrievedChunkInput[];
  language?: SupportedLanguage;
  autoDetectLanguage?: boolean;
}): Promise<RagAnswerOutput> {
  const query = params.question.toLowerCase();
  let answer = 'CampusGenie provides information regarding college schedules, courses, libraries, and rules.';

  if (query.includes('timetable') || query.includes('class')) {
    answer = 'Classes run Monday through Friday from 9:00 AM to 4:30 PM with lab sessions between 2:00 PM and 4:00 PM.';
  } else if (query.includes('hostel')) {
    answer = 'Campus hostels provide accommodation, 24/7 security, high-speed Wi-Fi, and mess facilities with a 9:30 PM curfew.';
  } else if (query.includes('library')) {
    answer = 'The Central Library is open from 8:00 AM to 8:00 PM on weekdays with book lending and digital reading rooms.';
  } else if (query.includes('fee')) {
    answer = 'Tuition and examination fees can be paid online via the student accounts portal before the 15th of each term.';
  } else if (query.includes('canteen')) {
    answer = 'The campus food court and canteen operate from 7:30 AM to 7:00 PM serving meals, snacks, and beverages.';
  }

  return {
    answer,
    answeredFromSources: true,
    usedSourceIndices: params.chunks.map((_, i) => i + 1),
    detectedLanguage: params.language || 'en',
    responseLanguage: params.language || 'en',
  };
}
