export type UserRole = 'student' | 'faculty' | 'admin';
export type TonePreference = 'concise' | 'academic' | 'socratic';
export type TtsVoiceName = 'Kore' | 'Puck' | 'Charon' | 'Fenrir' | 'Zephyr';
export type ThemeMode = 'light' | 'dark';
export type SupportedLanguage = 'en' | 'kn' | 'hi' | 'ta' | 'te';

export interface UserProfile {
  uid: string;
  displayName: string;
  role: UserRole;
  institution: string;
  department: string;
  photoUrl: string;
  preferredTone: TonePreference;
  voiceName: TtsVoiceName;
  theme: ThemeMode;
  preferredLanguage?: SupportedLanguage;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface UserPrivateInfo {
  uid: string;
  email: string;
  campusId: string;
  updatedAt?: unknown;
}

export interface ChatSession {
  id: string;
  userId: string;
  title: string;
  roleContext: UserRole;
  lastMessagePreview: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ChatMessage {
  id: string;
  userId: string;
  sender: 'user' | 'assistant';
  text: string;
  createdAt?: unknown;
}

export type StudyMode = 'guide' | 'flashcards' | 'quiz' | 'breakdown';

export interface FlashcardItem {
  front: string;
  back: string;
}

export interface QuizQuestion {
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

export interface GeneratedStudyMaterial {
  title: string;
  overview: string;
  keyPoints: string[];
  flashcards: FlashcardItem[];
  quizQuestions: QuizQuestion[];
}

export interface StudySetRecord {
  id: string;
  userId: string;
  title: string;
  subject: string;
  mode: StudyMode;
  summary: string;
  createdAt?: unknown;
}

export type PdfAnalysisMode = 'summary' | 'concepts' | 'questions' | 'actions';

export interface PdfAnalysisRecord {
  id: string;
  userId: string;
  fileName: string;
  mode: PdfAnalysisMode;
  resultText: string;
  createdAt?: unknown;
}

export type DayOfWeek = 'Mon' | 'Tue' | 'Wed' | 'Thu' | 'Fri' | 'Sat';

export interface TimetableEntry {
  id: string;
  userId: string;
  courseCode: string;
  courseTitle: string;
  dayOfWeek: DayOfWeek;
  startTime: string;
  endTime: string;
  room: string;
  instructor: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface AttendanceRecord {
  id: string;
  userId: string;
  courseCode: string;
  courseTitle: string;
  attendedClasses: number;
  totalClasses: number;
  updatedAt?: unknown;
}

export type TaskPriority = 'low' | 'medium' | 'high';
export type TaskStatus = 'todo' | 'in-progress' | 'completed';

export interface StudyPlannerTask {
  id: string;
  userId: string;
  title: string;
  subject: string;
  dueDate: string;
  priority: TaskPriority;
  status: TaskStatus;
  notes: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type NoticeCategory = 'academic' | 'event' | 'facility' | 'advisory';

export interface CampusNotice {
  id: string;
  title: string;
  category: NoticeCategory;
  department: string;
  body: string;
  location: string;
  eventDate: string;
  authorId: string;
  isPublished: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type EventCategory = 'academic' | 'workshop' | 'seminar' | 'cultural' | 'career';
export type EventStatus = 'upcoming' | 'ongoing' | 'completed' | 'cancelled';

export interface CampusEvent {
  id: string;
  title: string;
  department: string;
  category: EventCategory;
  eventDate: string;
  timeWindow: string;
  location: string;
  organizer: string;
  description: string;
  status: EventStatus;
  authorId: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ExamSchedule {
  id: string;
  courseCode: string;
  courseTitle: string;
  department: string;
  examDate: string;
  timeWindow: string;
  room: string;
  instructions: string;
  authorId: string;
  authorName: string;
  isPublished: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type ResourceType = 'pdf-notes' | 'lecture-notes' | 'syllabus' | 'reference-link';

export interface AcademicResource {
  id: string;
  title: string;
  courseCode: string;
  department: string;
  resourceType: ResourceType;
  fileName: string;
  summary: string;
  externalUrl: string;
  authorId: string;
  authorName: string;
  isPublished: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type QueryStatus = 'open' | 'answered' | 'resolved';

export interface StudentQuery {
  id: string;
  studentId: string;
  studentName: string;
  department: string;
  subject: string;
  message: string;
  status: QueryStatus;
  facultyReply: string;
  repliedById: string;
  repliedByName: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface CampusDepartment {
  id: string;
  name: string;
  code: string;
  headName: string;
  officeLocation: string;
  contactDesk: string;
  description: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface SystemActivityLog {
  id: string;
  actorId: string;
  actorName: string;
  actorRole: UserRole;
  action: string;
  targetType: string;
  details: string;
  createdAt?: unknown;
}

export interface AppSettings {
  institutionName: string;
  academicTerm: string;
  allowStudentRegistration: boolean;
  defaultAiTone: TonePreference;
  campusBannerMessage: string;
  updatedBy: string;
  updatedAt?: unknown;
}

export interface CampusBuilding {
  id: string;
  name: string;
  code: string;
  category: 'academic' | 'library' | 'administration' | 'student-life';
  hours: string;
  location: string;
  services: string[];
  contactEmail: string;
}

export type CampusInfoCategory =
  | 'college-details'
  | 'departments'
  | 'courses'
  | 'faculty'
  | 'academic-calendar'
  | 'timetable'
  | 'exam-schedules'
  | 'syllabus'
  | 'notices'
  | 'events'
  | 'library'
  | 'rules'
  | 'student-services'
  | 'contacts';

export type DocumentStorageProvider = 'firestore' | 'mongodb' | 'object-storage';
export type DocumentAccessScope = 'public' | 'student' | 'faculty' | 'admin';

export interface CampusKnowledgeDocument {
  id: string;
  title: string;
  category: CampusInfoCategory;
  department: string;
  sourceFileName: string;
  storageProvider: DocumentStorageProvider;
  storageUri: string;
  pageCount: number;
  accessScope: DocumentAccessScope;
  summary: string;
  content: string;
  uploadedBy: string;
  uploadedByName: string;
  isApproved: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface RagSourceCitation {
  citationIndex: number;
  documentId: string;
  title: string;
  category: string;
  sourceFileName: string;
  pageReference: string;
  accessScope: DocumentAccessScope;
  storageProvider: DocumentStorageProvider;
  storageUrl?: string;
  excerpt: string;
}

export interface CampusRagResponse {
  answer: string;
  answeredFromSources: boolean;
  missingInformationNotice?: string;
  citations: RagSourceCitation[];
  retrievedChunkCount: number;
  retrievalMode: 'hybrid-semantic' | 'lexical-bm25';
  connectorsUsed: string[];
  detectedLanguage?: SupportedLanguage;
  responseLanguage?: SupportedLanguage;
}

export interface TranslationResult {
  translatedText: string;
  detectedSourceLanguage: SupportedLanguage;
  targetLanguage: SupportedLanguage;
  preservedTerms: string[];
}
