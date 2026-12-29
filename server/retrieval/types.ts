export type CampusRole = 'student' | 'faculty' | 'admin';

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

export interface ApprovedKnowledgeDocument {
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

export interface DocumentChunk {
  chunkId: string;
  documentId: string;
  title: string;
  category: CampusInfoCategory;
  department: string;
  sourceFileName: string;
  storageProvider: DocumentStorageProvider;
  storageUrl?: string;
  accessScope: DocumentAccessScope;
  pageStart: number;
  pageEnd: number;
  pageReference: string;
  sectionTitle: string;
  text: string;
}

export interface RetrievalQuery {
  queryText: string;
  role: CampusRole;
  categoryFilter?: CampusInfoCategory | 'all';
  topK?: number;
}

export interface RetrievalHit {
  chunk: DocumentChunk;
  score: number;
  matchedTerms: string[];
}

export interface DocumentRetrieverProvider {
  readonly providerName: string;
  isAvailable(): boolean;
  retrieve(query: RetrievalQuery, inMemoryDocs?: ApprovedKnowledgeDocument[]): Promise<RetrievalHit[]>;
}

export interface DocumentStorageAdapter {
  readonly adapterName: string;
  getStatus(): {
    adapter: string;
    configured: boolean;
    target: string;
  };
  normalizeDocumentUrl(storageProvider: DocumentStorageProvider, rawUri?: string): string | undefined;
}
