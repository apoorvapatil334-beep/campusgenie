import {
  AlertCircle,
  Building2,
  CheckCircle2,
  Clock,
  Database,
  ExternalLink,
  FileCheck2,
  FileUp,
  Lock,
  Mail,
  MapPin,
  Megaphone,
  Phone,
  Search,
  Send,
  ShieldCheck,
  Sparkles,
  Trash2,
} from 'lucide-react';
import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type ChangeEvent,
  type FormEvent,
} from 'react';
import { Link } from 'react-router-dom';
import { Button } from '../components/ui/Button.tsx';
import { SelectField, TextAreaField, TextField } from '../components/ui/FormFields.tsx';
import { LanguageSelector } from '../components/ui/LanguageSelector.tsx';
import { MarkdownContent } from '../components/ui/MarkdownContent.tsx';
import { SectionHeader, Surface } from '../components/ui/Surface.tsx';
import { TranslateBlockButton } from '../components/ui/TranslateBlockButton.tsx';
import { CAMPUS_ASSETS, CAMPUS_BUILDINGS, CAMPUS_QUICK_CONTACTS } from '../config/campusData.ts';
import { LANGUAGE_LABELS } from '../config/languages.ts';
import { ROUTES } from '../config/routes.ts';
import { useAuth } from '../hooks/useAuth.tsx';
import { useLanguage } from '../hooks/useLanguage.tsx';
import {
  askCampusInfoAssistant,
  extractApprovedCampusDocument,
  fetchRetrievalSystemStatus,
  type RetrievalSystemStatus,
} from '../services/aiService.ts';
import {
  createCampusKnowledgeDocument,
  deleteCampusKnowledgeDocument,
  getGlobalAppSettings,
  listAccessibleCampusDocuments,
  listDepartments,
  listPublishedExams,
  listPublishedNotices,
  listPublishedResources,
  listTimetableEntries,
  listUpcomingCampusEvents,
  logSystemActivity,
  publishCampusNotice,
  updateCampusKnowledgeDocumentApproval,
} from '../services/firestoreService.ts';
import type {
  AcademicResource,
  AppSettings,
  CampusBuilding,
  CampusDepartment,
  CampusEvent,
  CampusInfoCategory,
  CampusKnowledgeDocument,
  CampusNotice,
  CampusRagResponse,
  DocumentAccessScope,
  DocumentStorageProvider,
  ExamSchedule,
  NoticeCategory,
  TimetableEntry,
  UserRole,
} from '../types/index.ts';
import {
  CAMPUS_INFO_TOPICS,
  buildApprovedKnowledgeDocuments,
} from '../utils/campusKnowledgeBuilder.ts';
import { formatRoleLabel } from '../utils/formatters.ts';
import { sanitizeExternalUrl } from '../utils/validation.ts';

type CampusHubTab = 'assistant' | 'directory' | 'documents';
type BuildingFilter = 'all' | CampusBuilding['category'];

interface RagHistoryEntry {
  id: string;
  question: string;
  categoryFilter: CampusInfoCategory | 'all';
  response: CampusRagResponse;
  timestamp: string;
}

const SCOPE_LABELS: Record<DocumentAccessScope, string> = {
  public: 'Public Campus',
  student: 'Student & Above',
  faculty: 'Faculty & Admin',
  admin: 'Admin Only',
};

const FACULTY_AUTO_APPROVE_CATEGORIES = new Set<CampusInfoCategory>([
  'courses',
  'syllabus',
  'timetable',
  'exam-schedules',
]);

export function CampusInfoPage() {
  const { user, profile, isEmailVerified, isBootstrappedAdmin } = useAuth();
  const { language, setLanguage, autoDetectInput, setAutoDetectInput } = useLanguage();
  const effectiveRole: UserRole = isBootstrappedAdmin ? 'admin' : profile?.role || 'student';
  const canAuthorDocs = Boolean(
    user && isEmailVerified && (effectiveRole === 'admin' || effectiveRole === 'faculty'),
  );
  const canApproveDocs = Boolean(user && isEmailVerified && effectiveRole === 'admin');

  const [activeTab, setActiveTab] = useState<CampusHubTab>('assistant');
  const [quadImgFailed, setQuadImgFailed] = useState(false);

  // Directory & live registry states
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<BuildingFilter>('all');
  const [loadingData, setLoadingData] = useState(true);
  const [dataError, setDataError] = useState<string | null>(null);
  const [actionNotice, setActionNotice] = useState<string | null>(null);

  const [campusDocuments, setCampusDocuments] = useState<CampusKnowledgeDocument[]>([]);
  const [notices, setNotices] = useState<CampusNotice[]>([]);
  const [events, setEvents] = useState<CampusEvent[]>([]);
  const [departments, setDepartments] = useState<CampusDepartment[]>([]);
  const [exams, setExams] = useState<ExamSchedule[]>([]);
  const [resources, setResources] = useState<AcademicResource[]>([]);
  const [timetable, setTimetable] = useState<TimetableEntry[]>([]);
  const [appSettings, setAppSettings] = useState<AppSettings | null>(null);
  const [retrievalStatus, setRetrievalStatus] = useState<RetrievalSystemStatus | null>(null);

  // RAG Assistant State
  const [ragCategory, setRagCategory] = useState<CampusInfoCategory | 'all'>('all');
  const [ragQuestion, setRagQuestion] = useState('');
  const [askingRag, setAskingRag] = useState(false);
  const [ragError, setRagError] = useState<string | null>(null);
  const [ragHistory, setRagHistory] = useState<RagHistoryEntry[]>([]);

  // 14-Topic Explorer selection
  const [selectedTopic, setSelectedTopic] = useState<CampusInfoCategory>('college-details');

  // Notice Publisher Form
  const [showPublishNotice, setShowPublishNotice] = useState(false);
  const [title, setTitle] = useState('');
  const [noticeCategory, setNoticeCategory] = useState<NoticeCategory>('academic');
  const [department, setDepartment] = useState('Registrar Office');
  const [location, setLocation] = useState('Founders Hall');
  const [eventDate, setEventDate] = useState('Upcoming');
  const [body, setBody] = useState('');
  const [publishingNotice, setPublishingNotice] = useState(false);

  // Approved Knowledge Document Ingestion State
  const [docTitle, setDocTitle] = useState('');
  const [docCategory, setDocCategory] = useState<CampusInfoCategory>('rules');
  const [docDepartment, setDocDepartment] = useState(profile?.department || 'Academic Affairs');
  const [docAccessScope, setDocAccessScope] = useState<DocumentAccessScope>('public');
  const [docStorageProvider, setDocStorageProvider] = useState<DocumentStorageProvider>('firestore');
  const [docStorageUri, setDocStorageUri] = useState('');
  const [docFileName, setDocFileName] = useState('');
  const [docPageCount, setDocPageCount] = useState(1);
  const [docSummary, setDocSummary] = useState('');
  const [docContent, setDocContent] = useState('');
  const [selectedMimeType, setSelectedMimeType] = useState('');
  const [selectedBase64, setSelectedBase64] = useState('');
  const [extractingDoc, setExtractingDoc] = useState(false);
  const [savingDoc, setSavingDoc] = useState(false);
  const [docFilterCategory, setDocFilterCategory] = useState<CampusInfoCategory | 'all'>('all');

  useEffect(() => {
    if (profile?.department) {
      setDocDepartment(profile.department);
    }
  }, [profile?.department]);

  const loadAllKnowledge = useCallback(async () => {
    setLoadingData(true);
    setDataError(null);
    try {
      const verifiedUser = Boolean(user && isEmailVerified);

      const [noticesRes, eventsRes, docsRes] = await Promise.all([
        listPublishedNotices().catch(() => []),
        listUpcomingCampusEvents().catch(() => []),
        listAccessibleCampusDocuments({
          role: verifiedUser ? effectiveRole : null,
          uid: verifiedUser ? user?.uid : null,
          emailVerified: verifiedUser,
        }).catch(() => []),
      ]);

      setNotices(noticesRes);
      setEvents(eventsRes);
      setCampusDocuments(docsRes);

      if (verifiedUser && user) {
        const [deptRes, examRes, resList, ttList, settingsRes, statusRes] = await Promise.all([
          listDepartments().catch(() => []),
          listPublishedExams().catch(() => []),
          listPublishedResources().catch(() => []),
          listTimetableEntries(user.uid).catch(() => []),
          getGlobalAppSettings().catch(() => null),
          fetchRetrievalSystemStatus().catch(() => null),
        ]);
        setDepartments(deptRes);
        setExams(examRes);
        setResources(resList);
        setTimetable(ttList);
        setAppSettings(settingsRes);
        setRetrievalStatus(statusRes);
      } else {
        setDepartments([]);
        setExams([]);
        setResources([]);
        setTimetable([]);
        setRetrievalStatus(null);
      }
    } catch (err) {
      setDataError(err instanceof Error ? err.message : 'Unable to load campus knowledge base.');
    } finally {
      setLoadingData(false);
    }
  }, [effectiveRole, isEmailVerified, user]);

  useEffect(() => {
    void loadAllKnowledge();
  }, [loadAllKnowledge]);

  const knowledgeCorpus = useMemo(
    () =>
      buildApprovedKnowledgeDocuments({
        role: effectiveRole,
        campusDocuments,
        departments,
        notices,
        events,
        exams,
        resources,
        timetable,
        appSettings,
      }),
    [
      appSettings,
      campusDocuments,
      departments,
      effectiveRole,
      events,
      exams,
      notices,
      resources,
      timetable,
    ],
  );

  const approvedDocCount = useMemo(
    () => campusDocuments.filter((d) => d.isApproved).length,
    [campusDocuments],
  );

  const filteredBuildings = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return CAMPUS_BUILDINGS.filter((b) => {
      const matchesCat = categoryFilter === 'all' || b.category === categoryFilter;
      const matchesSearch =
        !q ||
        b.name.toLowerCase().includes(q) ||
        b.code.toLowerCase().includes(q) ||
        b.services.some((s) => s.toLowerCase().includes(q)) ||
        b.location.toLowerCase().includes(q);
      return matchesCat && matchesSearch;
    });
  }, [categoryFilter, searchQuery]);

  const filteredLibraryDocs = useMemo(() => {
    if (docFilterCategory === 'all') return campusDocuments;
    return campusDocuments.filter((d) => d.category === docFilterCategory);
  }, [campusDocuments, docFilterCategory]);

  const submitRagQuestion = async (questionText: string, topicOverride?: CampusInfoCategory | 'all') => {
    const trimmed = questionText.trim();
    if (!trimmed) return;
    if (!user || !isEmailVerified) {
      setRagError('Please sign in with a verified email account to query the AI Campus Information Assistant.');
      return;
    }

    const activeCategory = topicOverride ?? ragCategory;
    setAskingRag(true);
    setRagError(null);
    try {
      const response = await askCampusInfoAssistant({
        question: trimmed,
        categoryFilter: activeCategory,
        role: effectiveRole,
        documents: knowledgeCorpus,
        language,
        autoDetectLanguage: autoDetectInput,
      });

      const entry: RagHistoryEntry = {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        question: trimmed,
        categoryFilter: activeCategory,
        response,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      };
      setRagHistory((prev) => [entry, ...prev]);
      setRagQuestion('');
    } catch (err) {
      setRagError(err instanceof Error ? err.message : 'Unable to retrieve campus information right now.');
    } finally {
      setAskingRag(false);
    }
  };

  const handleAskSubmit = (e: FormEvent) => {
    e.preventDefault();
    void submitRagQuestion(ragQuestion);
  };

  const handlePublishNotice = async (e: FormEvent) => {
    e.preventDefault();
    if (!user || !title.trim() || !body.trim()) return;
    setPublishingNotice(true);
    setDataError(null);
    try {
      await publishCampusNotice({
        authorId: user.uid,
        title,
        category: noticeCategory,
        department,
        body,
        location,
        eventDate,
      });
      setTitle('');
      setBody('');
      setShowPublishNotice(false);
      setActionNotice('Campus notice published to live feed and RAG assistant.');
      await loadAllKnowledge();
    } catch (err) {
      setDataError(err instanceof Error ? err.message : 'Failed to publish notice.');
    } finally {
      setPublishingNotice(false);
    }
  };

  const handleDocumentFileSelect = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 10 * 1024 * 1024) {
      setDataError('Selected file exceeds the 10MB limit.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      const base64 = result.includes(',') ? result.split(',')[1] : '';
      setDocFileName(file.name);
      setSelectedMimeType(file.type || (file.name.endsWith('.pdf') ? 'application/pdf' : 'text/plain'));
      setSelectedBase64(base64);
      if (!docTitle.trim()) {
        setDocTitle(file.name.replace(/\.[^.]+$/, ''));
      }
      setActionNotice(`Loaded ${file.name}. Click "Index Pages with AI" to extract page numbers.`);
    };
    reader.readAsDataURL(file);
  };

  const handleExtractPagesWithAi = async () => {
    if (!docTitle.trim()) {
      setDataError('Enter a Document Title before indexing.');
      return;
    }
    if (!selectedBase64 && !docContent.trim()) {
      setDataError('Attach a PDF/text file or enter document text first.');
      return;
    }
    setExtractingDoc(true);
    setDataError(null);
    try {
      const result = await extractApprovedCampusDocument({
        title: docTitle,
        fileName: docFileName || `${docTitle.replace(/\s+/g, '_')}.txt`,
        mimeType: selectedMimeType || 'text/plain',
        base64Data: selectedBase64 || undefined,
        rawText: !selectedBase64 ? docContent : undefined,
      });
      setDocSummary(result.summary);
      setDocPageCount(result.pageCount);
      setDocContent(result.formattedPageText);
      setActionNotice(`Indexed ${result.pageCount} page${result.pageCount === 1 ? '' : 's'} with [Page N] anchors.`);
    } catch (err) {
      setDataError(err instanceof Error ? err.message : 'Unable to extract document pages.');
    } finally {
      setExtractingDoc(false);
    }
  };

  const handleSaveKnowledgeDoc = async (e: FormEvent) => {
    e.preventDefault();
    if (!user || !docTitle.trim() || !docContent.trim()) return;

    const enforcedScope: DocumentAccessScope =
      effectiveRole === 'admin'
        ? docAccessScope
        : docAccessScope === 'admin'
          ? 'faculty'
          : docAccessScope;

    const willAutoApprove =
      effectiveRole === 'admin' ||
      (effectiveRole === 'faculty' &&
        FACULTY_AUTO_APPROVE_CATEGORIES.has(docCategory) &&
        (enforcedScope === 'student' || enforcedScope === 'faculty'));

    setSavingDoc(true);
    setDataError(null);
    try {
      await createCampusKnowledgeDocument({
        title: docTitle,
        category: docCategory,
        department: docDepartment || profile?.department || 'Academic Affairs',
        sourceFileName: docFileName || `${docTitle.trim().replace(/\s+/g, '_')}.txt`,
        storageProvider: docStorageProvider,
        storageUri: docStorageUri,
        pageCount: docPageCount,
        accessScope: enforcedScope,
        summary: docSummary.trim() || docContent.trim().slice(0, 260),
        content: docContent.includes('[Page ') ? docContent : `[Page 1]\n${docContent}`,
        uploadedBy: user.uid,
        uploadedByName: profile?.displayName || user.displayName || 'Campus Staff',
        isApproved: willAutoApprove,
      });

      await logSystemActivity({
        actorId: user.uid,
        actorName: profile?.displayName || 'Campus Staff',
        actorRole: effectiveRole,
        action: willAutoApprove ? 'Published campus knowledge document' : 'Submitted campus document for approval',
        targetType: 'campusDocument',
        details: `${docCategory} · ${docTitle} (${enforcedScope})`,
      });

      setDocTitle('');
      setDocFileName('');
      setDocStorageUri('');
      setDocPageCount(1);
      setDocSummary('');
      setDocContent('');
      setSelectedBase64('');
      setSelectedMimeType('');
      setActionNotice(
        willAutoApprove
          ? 'Approved campus document indexed and available to the RAG assistant.'
          : 'Document submitted for Administrator approval before indexing.',
      );
      await loadAllKnowledge();
    } catch (err) {
      setDataError(err instanceof Error ? err.message : 'Unable to save campus knowledge document.');
    } finally {
      setSavingDoc(false);
    }
  };

  const handleToggleApproval = async (item: CampusKnowledgeDocument) => {
    try {
      await updateCampusKnowledgeDocumentApproval(item.id, !item.isApproved);
      setCampusDocuments((prev) =>
        prev.map((d) => (d.id === item.id ? { ...d, isApproved: !item.isApproved } : d)),
      );
    } catch (err) {
      setDataError(err instanceof Error ? err.message : 'Unable to update document approval.');
    }
  };

  const handleDeleteKnowledgeDoc = async (item: CampusKnowledgeDocument) => {
    try {
      await deleteCampusKnowledgeDocument(item.id);
      setCampusDocuments((prev) => prev.filter((d) => d.id !== item.id));
    } catch (err) {
      setDataError(err instanceof Error ? err.message : 'Unable to delete document.');
    }
  };

  const selectedTopicObj = useMemo(
    () => CAMPUS_INFO_TOPICS.find((t) => t.id === selectedTopic) || CAMPUS_INFO_TOPICS[0],
    [selectedTopic],
  );

  return (
    <div className="space-y-6">
      {/* Campus Banner Header */}
      <div className="relative rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800 h-52 sm:h-60 bg-slate-900">
        {!quadImgFailed ? (
          <img
            src={CAMPUS_ASSETS.QUAD_WALKWAY}
            alt="Campus academic quad and walkways"
            referrerPolicy="no-referrer"
            onError={() => setQuadImgFailed(true)}
            className="w-full h-full object-cover"
          />
        ) : (
          <div className="w-full h-full bg-gradient-to-r from-blue-900 to-violet-900" />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-950/50 to-transparent flex flex-col justify-end p-6 sm:p-8">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="text-xs font-medium text-blue-300">
                Retrieval-Augmented Campus Intelligence · Role: {user ? formatRoleLabel(effectiveRole) : 'Guest'}
              </p>
              <h1 className="mt-1 font-display text-2xl sm:text-3xl font-bold text-white">
                AI Campus Information Assistant
              </h1>
              <p className="mt-1.5 text-sm text-slate-200 max-w-2xl">
                Grounded answers with source &amp; page citations retrieved strictly from approved campus documents and live registries.
              </p>
            </div>
            <div className="grid grid-cols-2 gap-3 text-left bg-slate-950/70 border border-white/15 rounded-lg px-4 py-2.5">
              <div>
                <p className="text-[11px] text-slate-300">Approved Sources</p>
                <p className="font-mono text-base font-bold tabular-nums text-white">
                  {knowledgeCorpus.length}
                </p>
              </div>
              <div>
                <p className="text-[11px] text-slate-300">Uploaded Docs</p>
                <p className="font-mono text-base font-bold tabular-nums text-white">
                  {approvedDocCount}
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Mode Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg w-fit">
          {(
            [
              ['assistant', 'AI Campus Q&A (RAG)'],
              ['directory', '14-Topic Explorer & Notices'],
              ['documents', `Approved Documents (${campusDocuments.length})`],
            ] as Array<[CampusHubTab, string]>
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setActiveTab(key)}
              className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab === key
                  ? 'bg-white dark:bg-slate-900 text-blue-700 dark:text-blue-400 shadow-xs'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {retrievalStatus && (
          <div className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-2">
            <Database className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" />
            <span>
              Knowledge Base: Active & Grounded
            </span>
          </div>
        )}
      </div>

      {dataError && (
        <div className="p-4 rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 text-xs text-red-700 dark:text-red-300">
          {dataError}
        </div>
      )}

      {actionNotice && (
        <div className="p-4 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900 text-xs text-emerald-700 dark:text-emerald-300 flex items-center gap-2">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{actionNotice}</span>
        </div>
      )}

      {/* TAB 1: AI CAMPUS INFORMATION ASSISTANT (RAG) */}
      {activeTab === 'assistant' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left: RAG Query Workspace (8 cols) */}
          <div className="lg:col-span-8 space-y-6">
            <Surface padding="lg">
              <SectionHeader
                title="Ask Approved Campus Documents"
                subtitle="Every response cites retrieved college documents with page references and states missing information honestly."
                action={
                  <LanguageSelector
                    id="campus-rag-lang"
                    label="Answer Language"
                    value={language}
                    onChange={setLanguage}
                    compact
                    showAutoDetect
                    autoDetect={autoDetectInput}
                    onAutoDetectChange={setAutoDetectInput}
                  />
                }
              />

              {(!user || !isEmailVerified) && (
                <div className="mt-4 p-4 rounded-lg bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-900 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                  <div className="flex items-start gap-2.5 text-xs text-blue-900 dark:text-blue-200">
                    <Lock className="h-4 w-4 shrink-0 mt-0.5" />
                    <span>
                      Sign in with a verified account to run AI retrieval across role-scoped documents, timetables, exam schedules, and campus notices.
                    </span>
                  </div>
                  <Link to={ROUTES.LOGIN}>
                    <Button variant="primary" size="sm">Sign In</Button>
                  </Link>
                </div>
              )}

              <form onSubmit={handleAskSubmit} className="mt-4 space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <SelectField
                    id="rag-category"
                    label="Topic Filter (14 Areas)"
                    value={ragCategory}
                    onChange={(e) => setRagCategory(e.target.value as CampusInfoCategory | 'all')}
                  >
                    <option value="all">All 14 Campus Topics</option>
                    {CAMPUS_INFO_TOPICS.map((t) => (
                      <option key={t.id} value={t.id}>{t.label}</option>
                    ))}
                  </SelectField>

                  <div className="sm:col-span-2 flex flex-col justify-end">
                    <label htmlFor="rag-question" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                      Question
                    </label>
                    <div className="flex gap-2">
                      <input
                        id="rag-question"
                        type="text"
                        value={ragQuestion}
                        onChange={(e) => setRagQuestion(e.target.value)}
                        placeholder="Ask about rules, library hours, departments, syllabus, exams, or contacts..."
                        className="flex-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2 text-sm text-slate-900 dark:text-slate-100 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
                      />
                      <Button
                        type="submit"
                        variant="primary"
                        loading={askingRag}
                        disabled={!ragQuestion.trim() || !user || !isEmailVerified}
                      >
                        <Send className="h-4 w-4" />
                        <span>Ask AI</span>
                      </Button>
                    </div>
                  </div>
                </div>
              </form>

              {ragError && (
                <div className="mt-4 p-3 rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 text-xs text-red-700 dark:text-red-300">
                  {ragError}
                </div>
              )}

              {/* Grounded Quick Questions */}
              <div className="mt-5 pt-4 border-t border-slate-200 dark:border-slate-800">
                <p className="text-xs font-medium text-slate-500 dark:text-slate-400 mb-2.5">
                  Try Verified Campus Queries
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {[
                    { q: 'What are Northgate Central Library hours and services?', cat: 'library' as const },
                    { q: 'What are the phone numbers and locations for Financial Aid and Campus Safety?', cat: 'contacts' as const },
                    { q: 'Which academic departments and examination schedules are currently registered?', cat: 'all' as const },
                    { q: 'What rules or academic calendar deadlines are documented in our approved files?', cat: 'rules' as const },
                  ].map((item) => (
                    <button
                      key={item.q}
                      type="button"
                      disabled={askingRag || !user || !isEmailVerified}
                      onClick={() => {
                        setRagCategory(item.cat);
                        void submitRagQuestion(item.q, item.cat);
                      }}
                      className="text-left p-2.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 hover:border-blue-400 dark:hover:border-blue-700 text-xs text-slate-700 dark:text-slate-200 transition-colors cursor-pointer disabled:opacity-50"
                    >
                      {item.q}
                    </button>
                  ))}
                </div>
              </div>
            </Surface>

            {/* RAG Answers & Source References */}
            {ragHistory.length === 0 ? (
              <Surface>
                <div className="flex items-start gap-3">
                  <Sparkles className="h-5 w-5 text-violet-600 dark:text-violet-400 shrink-0 mt-0.5" />
                  <div className="space-y-1">
                    <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
                      Honest, Source-Verified Retrieval Ready
                    </h2>
                    <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                      Ask a question above. CampusGenie retrieves relevant excerpts strictly allowed for your role ({formatRoleLabel(effectiveRole)}), anchors answers with document titles and page numbers, and openly tells you whenever a detail is not in approved documents.
                    </p>
                  </div>
                </div>
              </Surface>
            ) : (
              <div className="space-y-5">
                {ragHistory.map((item) => (
                  <Surface key={item.id} className="space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-200 dark:border-slate-800">
                      <div>
                        <p className="text-xs text-blue-600 dark:text-blue-400 font-medium">
                          Query · {item.categoryFilter === 'all' ? 'All Topics' : item.categoryFilter} ·{' '}
                          <span className="font-mono tabular-nums">{item.timestamp}</span>
                        </p>
                        <h3 className="mt-0.5 font-display text-base font-semibold text-slate-900 dark:text-white">
                          {item.question}
                        </h3>
                      </div>
                      <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
                        {item.response.retrievedChunkCount} chunks ·{' '}
                        {item.response.retrievalMode === 'hybrid-semantic' ? 'Semantic + Lexical' : 'Lexical BM25'}
                        {item.response.responseLanguage
                          ? ` · ${LANGUAGE_LABELS[item.response.responseLanguage].name}`
                          : ''}
                      </span>
                    </div>

                    <MarkdownContent content={item.response.answer} />

                    <div className="pt-2 border-t border-slate-100 dark:border-slate-800">
                      <TranslateBlockButton sourceText={item.response.answer} kind="announcement" compact />
                    </div>

                    {(!item.response.answeredFromSources || item.response.missingInformationNotice) && (
                      <div className="p-3.5 rounded-lg bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900 flex items-start gap-2.5 text-xs text-amber-900 dark:text-amber-200">
                        <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                        <div>
                          <p className="font-semibold">Honest Coverage Note</p>
                          <p className="mt-0.5 leading-relaxed">
                            {item.response.missingInformationNotice ||
                              'Requested information was not found in approved documents accessible to your role. No unverified facts were generated.'}
                          </p>
                        </div>
                      </div>
                    )}

                    {/* Source & Page References */}
                    {item.response.citations.length > 0 && (
                      <div className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-2.5">
                        <p className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                          Verified Source &amp; Page References ({item.response.citations.length})
                        </p>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                          {item.response.citations.map((cite) => {
                            const safeUrl = cite.storageUrl ? sanitizeExternalUrl(cite.storageUrl) : '';
                            return (
                              <div
                                key={`${item.id}-${cite.citationIndex}-${cite.documentId}`}
                                className="p-3 rounded-lg bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 space-y-1.5"
                              >
                                <div className="flex items-center justify-between gap-2 text-xs">
                                  <span className="font-mono font-semibold text-blue-700 dark:text-blue-400">
                                    [Source {cite.citationIndex}] · {cite.pageReference}
                                  </span>
                                  <span className="text-[11px] text-slate-500 dark:text-slate-400">
                                    {SCOPE_LABELS[cite.accessScope]}
                                  </span>
                                </div>
                                <p className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                                  {cite.title}
                                </p>
                                <p className="text-[11px] font-mono text-slate-500 dark:text-slate-400 truncate">
                                  {cite.sourceFileName} · {cite.storageProvider}
                                </p>
                                <p className="text-xs text-slate-600 dark:text-slate-300 line-clamp-3 leading-relaxed">
                                  &ldquo;{cite.excerpt}&rdquo;
                                </p>
                                {safeUrl && (
                                  <a
                                    href={safeUrl}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="inline-flex items-center gap-1 text-[11px] font-medium text-blue-600 dark:text-blue-400 hover:underline pt-1"
                                  >
                                    <span>Open Document Storage Source</span>
                                    <ExternalLink className="h-3 w-3" />
                                  </a>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </Surface>
                ))}
              </div>
            )}
          </div>

          {/* Right: 14 Covered Topics + Modular Storage & Role Access Summary (4 cols) */}
          <div className="lg:col-span-4 space-y-6">
            <Surface>
              <SectionHeader
                title="Role-Scoped Retrieval Status"
                subtitle="Documents visible to your verified role."
              />
              <dl className="mt-3 divide-y divide-slate-200 dark:divide-slate-800 text-xs">
                <div className="py-2 flex justify-between gap-2">
                  <dt className="text-slate-500 dark:text-slate-400">Active Role</dt>
                  <dd className="font-semibold text-violet-700 dark:text-violet-400">
                    {user ? formatRoleLabel(effectiveRole) : 'Public Guest'}
                  </dd>
                </div>
                <div className="py-2 flex justify-between gap-2">
                  <dt className="text-slate-500 dark:text-slate-400">Knowledge Corpus</dt>
                  <dd className="font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100">
                    {knowledgeCorpus.length} active sources
                  </dd>
                </div>
                <div className="py-2 flex justify-between gap-2">
                  <dt className="text-slate-500 dark:text-slate-400">Approved Docs</dt>
                  <dd className="font-mono tabular-nums text-slate-900 dark:text-slate-100">
                    {approvedDocCount} files
                  </dd>
                </div>
                <div className="py-2 flex justify-between gap-2">
                  <dt className="text-slate-500 dark:text-slate-400">Knowledge Engine</dt>
                  <dd className="font-medium text-slate-900 dark:text-slate-100">
                    Offline Rule-Based
                  </dd>
                </div>
                <div className="py-2 flex justify-between gap-2">
                  <dt className="text-slate-500 dark:text-slate-400">Storage Backend</dt>
                  <dd className="text-right text-slate-700 dark:text-slate-300">
                    {retrievalStatus?.storage.target || 'Firestore & Direct PDF'}
                  </dd>
                </div>
              </dl>
            </Surface>

            <Surface>
              <SectionHeader
                title="14 Covered Campus Domains"
                subtitle="Select any topic to filter and ask grounded questions."
              />
              <div className="mt-3 grid grid-cols-1 gap-1.5">
                {CAMPUS_INFO_TOPICS.map((topic) => (
                  <button
                    key={topic.id}
                    type="button"
                    onClick={() => {
                      setRagCategory(topic.id);
                      setRagQuestion(topic.sampleQuestion);
                    }}
                    className={`w-full text-left px-3 py-2 rounded-lg text-xs transition-colors flex items-center justify-between gap-2 cursor-pointer ${
                      ragCategory === topic.id
                        ? 'bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 font-medium'
                        : 'hover:bg-slate-50 dark:hover:bg-slate-800/60 text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    <span>{topic.label}</span>
                    <span className="font-mono text-[11px] tabular-nums text-slate-400">
                      {knowledgeCorpus.filter((d) => d.category === topic.id).length}
                    </span>
                  </button>
                ))}
              </div>
            </Surface>
          </div>
        </div>
      )}

      {/* TAB 2: 14-TOPIC EXPLORER, NOTICES, FACILITIES & CONTACTS */}
      {activeTab === 'directory' && (
        <div className="space-y-8">
          {/* 14-Topic Live Knowledge Inspector */}
          <Surface>
            <SectionHeader
              title="Browse All 14 Campus Information Domains"
              subtitle="Inspect approved source documents and live records by category."
            />
            <div className="mt-4 flex flex-wrap gap-1.5">
              {CAMPUS_INFO_TOPICS.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setSelectedTopic(t.id)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md border transition-colors cursor-pointer ${
                    selectedTopic === t.id
                      ? 'border-blue-600 bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300'
                      : 'border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            <div className="mt-4 p-4 rounded-lg bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
                    {selectedTopicObj.label}
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">{selectedTopicObj.shortDesc}</p>
                </div>
                {user && isEmailVerified && (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      setRagCategory(selectedTopicObj.id);
                      setRagQuestion(selectedTopicObj.sampleQuestion);
                      setActiveTab('assistant');
                    }}
                  >
                    <Sparkles className="h-3.5 w-3.5" />
                    <span>Ask AI About {selectedTopicObj.label}</span>
                  </Button>
                )}
              </div>

              {(() => {
                const matchingDocs = knowledgeCorpus.filter((d) => d.category === selectedTopicObj.id);
                if (matchingDocs.length === 0) {
                  return (
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      No approved documents or live records exist in this category yet. Administrators and Faculty can upload approved documents under the Approved Documents tab.
                    </p>
                  );
                }
                return (
                  <div className="divide-y divide-slate-200 dark:divide-slate-800">
                    {matchingDocs.map((docItem) => (
                      <div key={docItem.id} className="py-3 space-y-1">
                        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                          <span className="font-semibold text-slate-900 dark:text-slate-100">
                            {docItem.title}
                          </span>
                          <span className="font-mono text-slate-500 dark:text-slate-400 tabular-nums">
                            {docItem.sourceFileName} · {docItem.pageCount} {docItem.pageCount === 1 ? 'page' : 'pages'} · {SCOPE_LABELS[docItem.accessScope]}
                          </span>
                        </div>
                        <p className="text-xs text-slate-600 dark:text-slate-300 whitespace-pre-line line-clamp-5">
                          {docItem.content.replace(/\[Page\s+\d+\]\s*/g, '')}
                        </p>
                      </div>
                    ))}
                  </div>
                );
              })()}
            </div>
          </Surface>

          {/* Live Campus Notices */}
          <section className="space-y-4">
            <SectionHeader
              title="Campus Notices & Announcements"
              subtitle="Official schedules, facility advisories, and academic calendar updates."
              action={
                canAuthorDocs ? (
                  <Button variant="purple" size="sm" onClick={() => setShowPublishNotice((v) => !v)}>
                    <Megaphone className="h-3.5 w-3.5" />
                    <span>{showPublishNotice ? 'Close Form' : 'Publish Notice'}</span>
                  </Button>
                ) : undefined
              }
            />

            {showPublishNotice && canAuthorDocs && (
              <Surface>
                <form onSubmit={handlePublishNotice} className="space-y-4">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <TextField
                      id="notice-title"
                      label="Notice Title"
                      required
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      placeholder="e.g., Spring Registration Window Opens"
                    />
                    <SelectField
                      id="notice-category"
                      label="Category"
                      value={noticeCategory}
                      onChange={(e) => setNoticeCategory(e.target.value as NoticeCategory)}
                    >
                      <option value="academic">Academic</option>
                      <option value="event">Event</option>
                      <option value="facility">Facility</option>
                      <option value="advisory">Advisory</option>
                    </SelectField>
                    <TextField
                      id="notice-dept"
                      label="Issuing Department"
                      required
                      value={department}
                      onChange={(e) => setDepartment(e.target.value)}
                    />
                    <TextField
                      id="notice-location"
                      label="Location"
                      value={location}
                      onChange={(e) => setLocation(e.target.value)}
                    />
                    <TextField
                      id="notice-date"
                      label="Effective Date / Window"
                      value={eventDate}
                      onChange={(e) => setEventDate(e.target.value)}
                    />
                  </div>
                  <TextAreaField
                    id="notice-body"
                    label="Announcement Details"
                    rows={3}
                    required
                    value={body}
                    onChange={(e) => setBody(e.target.value)}
                    placeholder="Provide concise operational or academic instructions..."
                  />
                  <div className="flex justify-end gap-3">
                    <Button type="button" variant="outline" onClick={() => setShowPublishNotice(false)}>
                      Cancel
                    </Button>
                    <Button type="submit" variant="primary" loading={publishingNotice}>
                      Publish to Campus Feed
                    </Button>
                  </div>
                </form>
              </Surface>
            )}

            {loadingData ? (
              <Surface>
                <p className="text-sm text-slate-500 dark:text-slate-400">Loading campus announcements...</p>
              </Surface>
            ) : notices.length === 0 ? (
              <Surface>
                <p className="text-sm text-slate-600 dark:text-slate-300">
                  No active campus notices have been posted yet. Academic buildings and support desks are operating on standard hours below.
                </p>
              </Surface>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {notices.map((n) => (
                  <Surface key={n.id} className="space-y-3">
                    <div>
                      <p className="text-xs text-blue-600 dark:text-blue-400 font-medium">
                        {n.category.charAt(0).toUpperCase() + n.category.slice(1)} · {n.department} · {n.eventDate}
                      </p>
                      <h3 className="mt-2 font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                        {n.title}
                      </h3>
                      <p className="mt-2 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                        {n.body}
                      </p>
                      {n.location && (
                        <p className="mt-3 text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                          <MapPin className="h-3.5 w-3.5" />
                          <span>{n.location}</span>
                        </p>
                      )}
                    </div>
                    <div className="pt-2 border-t border-slate-100 dark:border-slate-800">
                      <TranslateBlockButton
                        sourceText={`${n.title}\n\n${n.body}`}
                        kind="announcement"
                        renderMarkdown={false}
                        compact
                      />
                    </div>
                  </Surface>
                ))}
              </div>
            )}
          </section>

          {/* Facility Search & Filter */}
          <section className="space-y-4">
            <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
              <div className="relative flex-1 max-w-md">
                <Search className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search buildings, codes, or campus services..."
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 pl-10 pr-4 py-2 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
                />
              </div>

              <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg">
                {(
                  [
                    ['all', 'All Facilities'],
                    ['library', 'Library'],
                    ['academic', 'Academic'],
                    ['administration', 'Administration'],
                    ['student-life', 'Student Life'],
                  ] as Array<[BuildingFilter, string]>
                ).map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setCategoryFilter(key)}
                    className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      categoryFilter === key
                        ? 'bg-white dark:bg-slate-900 text-blue-700 dark:text-blue-400 shadow-xs'
                        : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {filteredBuildings.map((b) => (
                <Surface key={b.id} className="flex flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
                      <span className="font-mono tabular-nums font-medium text-violet-700 dark:text-violet-400">
                        {b.code}
                      </span>
                      <span>{b.category.replace('-', ' ')}</span>
                    </div>
                    <h3 className="mt-2 font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                      {b.name}
                    </h3>
                    <div className="mt-3 space-y-1.5 text-xs text-slate-600 dark:text-slate-300">
                      <p className="flex items-start gap-2">
                        <MapPin className="h-3.5 w-3.5 mt-0.5 text-slate-400 shrink-0" />
                        <span>{b.location}</span>
                      </p>
                      <p className="flex items-start gap-2">
                        <Clock className="h-3.5 w-3.5 mt-0.5 text-slate-400 shrink-0" />
                        <span>{b.hours}</span>
                      </p>
                      <p className="flex items-start gap-2">
                        <Mail className="h-3.5 w-3.5 mt-0.5 text-slate-400 shrink-0" />
                        <span>{b.contactEmail}</span>
                      </p>
                    </div>
                  </div>

                  <div className="mt-4 pt-3 border-t border-slate-200 dark:border-slate-800">
                    <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                      {b.services.join(' · ')}
                    </p>
                  </div>
                </Surface>
              ))}
            </div>
          </section>

          {/* Essential Contacts Table */}
          <Surface padding="none">
            <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center gap-2.5">
              <Building2 className="h-4 w-4 text-blue-600 dark:text-blue-400" />
              <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                Key Student &amp; Faculty Support Offices
              </h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 dark:bg-slate-950/60 text-xs text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800">
                  <tr>
                    <th className="px-6 py-3 font-medium">Office</th>
                    <th className="px-6 py-3 font-medium">Location</th>
                    <th className="px-6 py-3 font-medium">Operating Hours</th>
                    <th className="px-6 py-3 font-medium text-right">Phone</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                  {CAMPUS_QUICK_CONTACTS.map((c) => (
                    <tr key={c.office} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                      <td className="px-6 py-3.5 font-medium text-slate-900 dark:text-slate-100">{c.office}</td>
                      <td className="px-6 py-3.5 text-slate-600 dark:text-slate-300">{c.location}</td>
                      <td className="px-6 py-3.5 text-slate-600 dark:text-slate-300">{c.hours}</td>
                      <td className="px-6 py-3.5 text-right font-mono tabular-nums text-blue-700 dark:text-blue-400">
                        <span className="inline-flex items-center gap-1.5">
                          <Phone className="h-3.5 w-3.5" />
                          {c.phone}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Surface>
        </div>
      )}

      {/* TAB 3: APPROVED DOCUMENTS & ROLE-BASED DOCUMENT INGESTION */}
      {activeTab === 'documents' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Document Repository (Admin/Faculty can upload; Everyone sees role-permitted docs) */}
          <div className={canAuthorDocs ? 'lg:col-span-7 space-y-6' : 'lg:col-span-12 space-y-6'}>
            <Surface>
              <SectionHeader
                title="Approved College Document Repository"
                subtitle="Role-scoped official documents, handbooks, calendars, syllabi, and rules indexed for RAG retrieval."
                action={
                  <select
                    aria-label="Filter approved documents by topic"
                    value={docFilterCategory}
                    onChange={(e) => setDocFilterCategory(e.target.value as CampusInfoCategory | 'all')}
                    className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-1.5 text-xs text-slate-800 dark:text-slate-200"
                  >
                    <option value="all">All Categories</option>
                    {CAMPUS_INFO_TOPICS.map((t) => (
                      <option key={t.id} value={t.id}>{t.label}</option>
                    ))}
                  </select>
                }
              />

              {filteredLibraryDocs.length === 0 ? (
                <div className="mt-4 p-6 rounded-lg bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 text-sm text-slate-600 dark:text-slate-300">
                  No uploaded college documents match this filter for your role ({formatRoleLabel(effectiveRole)}).
                  {canAuthorDocs
                    ? ' Use the Upload & Index panel to add an official PDF handbook, academic calendar, rulebook, or syllabus.'
                    : ' Campus directory buildings, contacts, notices, and live schedules remain searchable in AI Campus Q&A.'}
                </div>
              ) : (
                <div className="mt-4 divide-y divide-slate-200 dark:divide-slate-800">
                  {filteredLibraryDocs.map((docItem) => {
                    const safeUrl = docItem.storageUri ? sanitizeExternalUrl(docItem.storageUri) : '';
                    const canDelete = canApproveDocs || docItem.uploadedBy === user?.uid;

                    return (
                      <div key={docItem.id} className="py-4 space-y-2">
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0">
                            <p className="text-xs font-medium text-blue-600 dark:text-blue-400">
                              {docItem.category} · {docItem.department} · {SCOPE_LABELS[docItem.accessScope]} ·{' '}
                              {docItem.isApproved ? 'Approved' : 'Pending Admin Review'}
                            </p>
                            <h3 className="mt-0.5 font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                              {docItem.title}
                            </h3>
                            <p className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
                              {docItem.sourceFileName} · {docItem.pageCount} {docItem.pageCount === 1 ? 'page' : 'pages'} · {docItem.storageProvider} · By {docItem.uploadedByName}
                            </p>
                          </div>

                          <div className="flex items-center gap-2 shrink-0">
                            {canApproveDocs && (
                              <button
                                type="button"
                                onClick={() => void handleToggleApproval(docItem)}
                                className={`px-2.5 py-1 text-xs font-medium rounded-md border cursor-pointer ${
                                  docItem.isApproved
                                    ? 'border-emerald-300 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300'
                                    : 'border-amber-300 dark:border-amber-800 text-amber-700 dark:text-amber-300'
                                }`}
                              >
                                {docItem.isApproved ? 'Approved' : 'Approve'}
                              </button>
                            )}
                            {canDelete && (
                              <button
                                type="button"
                                onClick={() => void handleDeleteKnowledgeDoc(docItem)}
                                aria-label={`Delete ${docItem.title}`}
                                className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 cursor-pointer"
                              >
                                <Trash2 className="h-4 w-4" />
                              </button>
                            )}
                          </div>
                        </div>

                        <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                          {docItem.summary}
                        </p>

                        {safeUrl && (
                          <a
                            href={safeUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline"
                          >
                            <span>View Stored Document</span>
                            <ExternalLink className="h-3 w-3" />
                          </a>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </Surface>
          </div>

          {/* Ingestion Studio (Authorized Faculty & Administrators Only) */}
          {canAuthorDocs && (
            <Surface className="lg:col-span-5">
              <SectionHeader
                title="Upload & Index Approved Document"
                subtitle="Ingest official PDFs or text policies with automatic page references and role access control."
              />

              <form onSubmit={handleSaveKnowledgeDoc} className="mt-4 space-y-3.5">
                <TextField
                  id="kb-title"
                  label="Document Title"
                  required
                  value={docTitle}
                  onChange={(e) => setDocTitle(e.target.value)}
                  placeholder="2026 Academic Calendar & Exam Rules"
                />

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <SelectField
                    id="kb-category"
                    label="Campus Topic"
                    value={docCategory}
                    onChange={(e) => setDocCategory(e.target.value as CampusInfoCategory)}
                  >
                    {CAMPUS_INFO_TOPICS.map((t) => (
                      <option key={t.id} value={t.id}>{t.label}</option>
                    ))}
                  </SelectField>

                  <TextField
                    id="kb-dept"
                    label="Issuing Department"
                    required
                    value={docDepartment}
                    onChange={(e) => setDocDepartment(e.target.value)}
                  />

                  <SelectField
                    id="kb-scope"
                    label="Role Access Scope"
                    value={docAccessScope}
                    onChange={(e) => setDocAccessScope(e.target.value as DocumentAccessScope)}
                  >
                    <option value="public">Public Campus</option>
                    <option value="student">Student &amp; Above</option>
                    <option value="faculty">Faculty &amp; Admin Only</option>
                    {effectiveRole === 'admin' && <option value="admin">Administrators Only</option>}
                  </SelectField>

                  <SelectField
                    id="kb-storage"
                    label="Storage Adapter"
                    value={docStorageProvider}
                    onChange={(e) => setDocStorageProvider(e.target.value as DocumentStorageProvider)}
                  >
                    <option value="firestore">Campus Knowledge Base</option>
                    <option value="object-storage">External Document Storage URL</option>
                  </SelectField>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
                  <div className="sm:col-span-2 space-y-1.5">
                    <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                      Attach Official PDF / Text File
                    </label>
                    <label className="flex items-center justify-between gap-2 rounded-lg border border-dashed border-slate-300 dark:border-slate-700 px-3 py-2 text-xs text-slate-600 dark:text-slate-300 hover:border-blue-500 cursor-pointer">
                      <span className="inline-flex items-center gap-2 truncate">
                        <FileUp className="h-4 w-4 text-blue-600 shrink-0" />
                        <span className="truncate">{docFileName || 'Choose .pdf, .txt, or .md'}</span>
                      </span>
                      <input
                        type="file"
                        accept=".pdf,.txt,.md,application/pdf,text/plain,text/markdown"
                        onChange={handleDocumentFileSelect}
                        className="sr-only"
                      />
                    </label>
                  </div>

                  <TextField
                    id="kb-pages"
                    type="number"
                    min={1}
                    max={500}
                    label="Page Count"
                    value={String(docPageCount)}
                    onChange={(e) => setDocPageCount(Math.max(1, Number(e.target.value) || 1))}
                  />
                </div>

                <TextField
                  id="kb-uri"
                  type="url"
                  label="External Storage URL (Optional)"
                  value={docStorageUri}
                  onChange={(e) => setDocStorageUri(e.target.value)}
                  placeholder="https://storage.university.edu/handbook.pdf"
                />

                <TextAreaField
                  id="kb-content"
                  label="Page-Delimited Document Content ([Page N] anchors)"
                  rows={6}
                  required
                  value={docContent}
                  onChange={(e) => setDocContent(e.target.value)}
                  placeholder="[Page 1]&#10;Enter or extract official policy text, calendar dates, rules, or syllabus sections..."
                />

                <TextAreaField
                  id="kb-summary"
                  label="Executive Summary (Optional — Auto-filled on Extract)"
                  rows={2}
                  value={docSummary}
                  onChange={(e) => setDocSummary(e.target.value)}
                />

                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    loading={extractingDoc}
                    onClick={() => void handleExtractPagesWithAi()}
                  >
                    <Sparkles className="h-3.5 w-3.5" />
                    <span>Index Pages with AI</span>
                  </Button>

                  <Button type="submit" variant="primary" loading={savingDoc}>
                    <FileCheck2 className="h-4 w-4" />
                    <span>{effectiveRole === 'admin' ? 'Approve & Publish' : 'Save Document'}</span>
                  </Button>
                </div>

                <div className="pt-2 border-t border-slate-200 dark:border-slate-800 flex items-start gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                  <ShieldCheck className="h-4 w-4 text-violet-600 dark:text-violet-400 shrink-0" />
                  <span>
                    {effectiveRole === 'admin'
                      ? 'Administrator uploads are immediately approved and strictly scoped by the selected Role Access level.'
                      : 'Faculty course, syllabus, timetable, and exam uploads index immediately; institutional policies enter Admin Review.'}
                  </span>
                </div>
              </form>
            </Surface>
          )}
        </div>
      )}
    </div>
  );
}
