import {
  BookOpen,
  CheckCircle2,
  Eye,
  EyeOff,
  FileText,
  FileUp,
  Megaphone,
  MessageSquare,
  Mic,
  Send,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useState, type ChangeEvent, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { Button } from '../../components/ui/Button.tsx';
import { SelectField, TextAreaField, TextField } from '../../components/ui/FormFields.tsx';
import { MongoStatusBanner } from '../../components/ui/MongoStatusBanner.tsx';
import { SectionHeader, Surface } from '../../components/ui/Surface.tsx';
import { TranslateBlockButton } from '../../components/ui/TranslateBlockButton.tsx';
import { ROUTES } from '../../config/routes.ts';
import { useAuth } from '../../hooks/useAuth.tsx';
import { extractFacultyMaterialSummary, fetchDashboardRuntime } from '../../services/aiService.ts';
import {
  createMongoNotice,
  fetchMongoNotices,
  fetchMongoTimetable,
  type MongoTimetableItem,
} from '../../services/mongoService.ts';
import {
  createAcademicResource,
  createExamSchedule,
  deleteAcademicResource,
  deleteCampusNotice,
  deleteExamSchedule,
  listAuthorExams,
  listAuthorNotices,
  listAuthorResources,
  listStudentQueriesForFaculty,
  logSystemActivity,
  publishCampusNotice,
  replyToStudentQuery,
  updateAcademicResourceStatus,
  updateNoticePublishedState,
} from '../../services/firestoreService.ts';
import type {
  AcademicResource,
  CampusNotice,
  ExamSchedule,
  NoticeCategory,
  ResourceType,
  StudentQuery,
} from '../../types/index.ts';

type FacultyTab = 'materials' | 'communication' | 'notices' | 'exams';

export function FacultyDashboardPage() {
  const { user, profile, privateInfo, authProvider } = useAuth();
  const [activeTab, setActiveTab] = useState<FacultyTab>('materials');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [avatarFailed, setAvatarFailed] = useState(false);

  const [resources, setResources] = useState<AcademicResource[]>([]);
  const [notices, setNotices] = useState<CampusNotice[]>([]);
  const [exams, setExams] = useState<ExamSchedule[]>([]);
  const [queries, setQueries] = useState<StudentQuery[]>([]);
  const [mongoTimetable, setMongoTimetable] = useState<MongoTimetableItem[]>([]);
  const [aiReady, setAiReady] = useState(false);

  // Material & Notes / PDF Upload State
  const [resTitle, setResTitle] = useState('');
  const [resCourseCode, setResCourseCode] = useState('');
  const [resDepartment, setResDepartment] = useState(profile?.department || 'Computer Science & Engineering');
  const [resType, setResType] = useState<ResourceType>('pdf-notes');
  const [resUrl, setResUrl] = useState('');
  const [resSummary, setResSummary] = useState('');
  const [selectedFileName, setSelectedFileName] = useState('');
  const [selectedMimeType, setSelectedMimeType] = useState('');
  const [selectedBase64, setSelectedBase64] = useState('');
  const [extracting, setExtracting] = useState(false);
  const [savingResource, setSavingResource] = useState(false);
  const [resourceFilter, setResourceFilter] = useState('');

  // Announcement / Notice State
  const [noticeTitle, setNoticeTitle] = useState('');
  const [noticeCategory, setNoticeCategory] = useState<NoticeCategory>('academic');
  const [noticeDept, setNoticeDept] = useState(profile?.department || 'Computer Science & Engineering');
  const [noticeLocation, setNoticeLocation] = useState('');
  const [noticeDate, setNoticeDate] = useState('Upcoming');
  const [noticeBody, setNoticeBody] = useState('');
  const [savingNotice, setSavingNotice] = useState(false);

  // Exam State
  const [examCode, setExamCode] = useState('');
  const [examTitle, setExamTitle] = useState('');
  const [examDate, setExamDate] = useState('');
  const [examTime, setExamTime] = useState('09:00 - 11:00');
  const [examRoom, setExamRoom] = useState('');
  const [examInstructions, setExamInstructions] = useState('');
  const [savingExam, setSavingExam] = useState(false);

  // Student Query Reply State
  const [queryFilterDeptOnly, setQueryFilterDeptOnly] = useState(false);
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});
  const [replyingId, setReplyingId] = useState<string | null>(null);

  useEffect(() => {
    if (profile?.department) {
      setResDepartment(profile.department);
      setNoticeDept(profile.department);
    }
  }, [profile?.department]);

  const loadFacultyWorkspace = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    setError(null);
    try {
      const isMongoAuth = authProvider === 'mongodb';
      const [resList, noticeList, examList, queryList, runtime, mongoNoticesRes, mongoTtRes] =
        await Promise.all([
          isMongoAuth ? Promise.resolve([]) : listAuthorResources(user.uid).catch(() => []),
          isMongoAuth ? Promise.resolve([]) : listAuthorNotices(user.uid).catch(() => []),
          isMongoAuth ? Promise.resolve([]) : listAuthorExams(user.uid).catch(() => []),
          isMongoAuth ? Promise.resolve([]) : listStudentQueriesForFaculty().catch(() => []),
          fetchDashboardRuntime().catch(() => null),
          fetchMongoNotices().catch(() => []),
          fetchMongoTimetable().catch(() => []),
        ]);

      const mappedMongoNotices: CampusNotice[] = mongoNoticesRes.map((n) => ({
        id: n.id,
        title: n.title,
        category: (['academic', 'exams', 'events', 'campus-life', 'facilities'].includes(n.category)
          ? n.category
          : 'academic') as CampusNotice['category'],
        department: n.department,
        body: n.summary,
        location: n.location,
        eventDate: n.effectiveDate,
        authorId: n.authorUid,
        isPublished: n.published,
      }));

      setResources(resList);
      setNotices([...mappedMongoNotices, ...noticeList]);
      setExams(examList);
      setQueries(queryList);
      setMongoTimetable(mongoTtRes);
      setAiReady(Boolean(runtime?.aiConfigured));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load faculty dashboard.');
    } finally {
      setLoading(false);
    }
  }, [authProvider, user]);

  useEffect(() => {
    void loadFacultyWorkspace();
  }, [loadFacultyWorkspace]);

  const filteredQueries = useMemo(() => {
    if (!queryFilterDeptOnly || !profile?.department) return queries;
    const deptLower = profile.department.toLowerCase();
    return queries.filter((q) => q.department.toLowerCase().includes(deptLower));
  }, [profile?.department, queries, queryFilterDeptOnly]);

  const filteredResources = useMemo(() => {
    const q = resourceFilter.trim().toLowerCase();
    if (!q) return resources;
    return resources.filter(
      (r) =>
        r.title.toLowerCase().includes(q) ||
        r.courseCode.toLowerCase().includes(q) ||
        r.department.toLowerCase().includes(q),
    );
  }, [resourceFilter, resources]);

  const openQueriesCount = useMemo(
    () => queries.filter((q) => q.status === 'open').length,
    [queries],
  );

  const handleFilePick = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 10 * 1024 * 1024) {
      setError('Selected file exceeds 10MB limit.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      const base64 = result.includes(',') ? result.split(',')[1] : '';
      setSelectedFileName(file.name);
      setSelectedMimeType(file.type || (file.name.endsWith('.pdf') ? 'application/pdf' : 'text/plain'));
      setSelectedBase64(base64);
      if (!resTitle.trim()) {
        setResTitle(file.name.replace(/\.[^.]+$/, ''));
      }
      setNotice(`Loaded ${file.name}. Click "Summarize with AI" or save directly.`);
    };
    reader.readAsDataURL(file);
  };

  const handleAiSummarizeMaterial = async () => {
    if (!resCourseCode.trim() || !resTitle.trim()) {
      setError('Enter Course Code and Material Title before summarizing.');
      return;
    }
    if (!selectedBase64 && !resSummary.trim()) {
      setError('Attach a PDF/text file or type initial lecture notes first.');
      return;
    }
    setExtracting(true);
    setError(null);
    try {
      const generated = await extractFacultyMaterialSummary({
        title: resTitle,
        courseCode: resCourseCode,
        fileName: selectedFileName,
        mimeType: selectedMimeType,
        base64Data: selectedBase64,
        notesText: resSummary,
      });
      setResSummary(generated);
      setNotice('AI structured notes generated from your material.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to summarize uploaded material.');
    } finally {
      setExtracting(false);
    }
  };

  const handleSaveResource = async (e: FormEvent) => {
    e.preventDefault();
    if (!user || !resTitle.trim() || !resCourseCode.trim() || !resSummary.trim()) return;
    setSavingResource(true);
    setError(null);
    try {
      await createAcademicResource({
        authorId: user.uid,
        authorName: profile?.displayName || user.displayName || 'Faculty Member',
        title: resTitle,
        courseCode: resCourseCode,
        department: resDepartment || profile?.department || 'General Studies',
        resourceType: resType,
        fileName: selectedFileName,
        summary: resSummary,
        externalUrl: resUrl,
      });
      await logSystemActivity({
        actorId: user.uid,
        actorName: profile?.displayName || 'Faculty',
        actorRole: 'faculty',
        action: 'Published study material',
        targetType: 'academicResource',
        details: `${resCourseCode} — ${resTitle}`,
      });
      setResTitle('');
      setResCourseCode('');
      setResUrl('');
      setResSummary('');
      setSelectedFileName('');
      setSelectedMimeType('');
      setSelectedBase64('');
      setNotice('Study material published for students.');
      setResources(await listAuthorResources(user.uid));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to publish study material.');
    } finally {
      setSavingResource(false);
    }
  };

  const handleToggleResource = async (item: AcademicResource) => {
    try {
      await updateAcademicResourceStatus(item.id, !item.isPublished);
      setResources((prev) =>
        prev.map((r) => (r.id === item.id ? { ...r, isPublished: !item.isPublished } : r)),
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update resource status.');
    }
  };

  const handleDeleteResource = async (id: string) => {
    try {
      await deleteAcademicResource(id);
      setResources((prev) => prev.filter((r) => r.id !== id));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to delete resource.');
    }
  };

  const handlePublishNotice = async (e: FormEvent) => {
    e.preventDefault();
    if (!user || !noticeTitle.trim() || !noticeBody.trim()) return;
    setSavingNotice(true);
    setError(null);
    try {
      const createdMongo = await createMongoNotice({
        title: noticeTitle,
        category: noticeCategory,
        department: noticeDept || profile?.department || 'General Studies',
        location: noticeLocation || 'Main Campus',
        effectiveDate: noticeDate || 'Upcoming',
        summary: noticeBody,
        authorName: profile?.displayName || user.displayName || 'Faculty Member',
      });

      if (authProvider !== 'mongodb') {
        await publishCampusNotice({
          authorId: user.uid,
          title: noticeTitle,
          category: noticeCategory,
          department: noticeDept || profile?.department || 'General Studies',
          body: noticeBody,
          location: noticeLocation,
          eventDate: noticeDate,
        }).catch(() => undefined);
        await logSystemActivity({
          actorId: user.uid,
          actorName: profile?.displayName || 'Faculty',
          actorRole: 'faculty',
          action: 'Published academic notice',
          targetType: 'campusNotice',
          details: noticeTitle,
        }).catch(() => undefined);
      }

      setNotices((prev) => [
        {
          id: createdMongo.id,
          title: createdMongo.title,
          category: noticeCategory,
          department: createdMongo.department,
          body: createdMongo.summary,
          location: createdMongo.location,
          eventDate: createdMongo.effectiveDate,
          authorId: createdMongo.authorUid,
          isPublished: true,
        },
        ...prev,
      ]);
      setNoticeTitle('');
      setNoticeBody('');
      setNoticeLocation('');
      setNotice('Academic announcement published to MongoDB.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to publish announcement.');
    } finally {
      setSavingNotice(false);
    }
  };

  const handleToggleNotice = async (item: CampusNotice) => {
    try {
      await updateNoticePublishedState(item.id, !item.isPublished);
      setNotices((prev) =>
        prev.map((n) => (n.id === item.id ? { ...n, isPublished: !item.isPublished } : n)),
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update notice visibility.');
    }
  };

  const handleDeleteNotice = async (id: string) => {
    try {
      await deleteCampusNotice(id);
      setNotices((prev) => prev.filter((n) => n.id !== id));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to delete notice.');
    }
  };

  const handlePublishExam = async (e: FormEvent) => {
    e.preventDefault();
    if (!user || !examCode.trim() || !examTitle.trim() || !examDate.trim() || !examRoom.trim()) return;
    setSavingExam(true);
    setError(null);
    try {
      await createExamSchedule({
        authorId: user.uid,
        authorName: profile?.displayName || user.displayName || 'Faculty',
        courseCode: examCode,
        courseTitle: examTitle,
        department: profile?.department || 'General Studies',
        examDate,
        timeWindow: examTime,
        room: examRoom,
        instructions: examInstructions,
      });
      setExamCode('');
      setExamTitle('');
      setExamDate('');
      setExamRoom('');
      setExamInstructions('');
      setNotice('Examination schedule published to Student Dashboards.');
      setExams(await listAuthorExams(user.uid));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to publish exam schedule.');
    } finally {
      setSavingExam(false);
    }
  };

  const handleDeleteExam = async (id: string) => {
    try {
      await deleteExamSchedule(id);
      setExams((prev) => prev.filter((e) => e.id !== id));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to remove exam schedule.');
    }
  };

  const handleReplyQuery = async (item: StudentQuery) => {
    if (!user) return;
    const text = (replyDrafts[item.id] || '').trim();
    if (!text) return;
    setReplyingId(item.id);
    setError(null);
    try {
      await replyToStudentQuery({
        queryId: item.id,
        facultyId: user.uid,
        facultyName: profile?.displayName || user.displayName || 'Faculty',
        reply: text,
        status: 'answered',
      });
      setQueries((prev) =>
        prev.map((q) =>
          q.id === item.id
            ? {
                ...q,
                facultyReply: text,
                repliedById: user.uid,
                repliedByName: profile?.displayName || 'Faculty',
                status: 'answered',
              }
            : q,
        ),
      );
      setReplyDrafts((prev) => ({ ...prev, [item.id]: '' }));
      setNotice(`Reply sent to ${item.studentName}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to send reply.');
    } finally {
      setReplyingId(null);
    }
  };

  const avatarSrc = profile?.photoUrl || user?.photoURL || '';
  const initials = (profile?.displayName || 'FA')
    .split(' ')
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || '')
    .join('');

  return (
    <div className="space-y-6">
      <MongoStatusBanner compact />
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Main Editorial Teaching Workbench (8 cols) */}
        <div className="lg:col-span-8 space-y-6">
          <Surface padding="lg">
            <p className="text-xs font-medium text-violet-700 dark:text-violet-400">
              Faculty Academic Console · {mongoTimetable.length} scheduled classes synced
            </p>
            <h1 className="mt-1 font-display text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white tracking-tight">
              Teaching & Student Guidance Hub
            </h1>
            <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
              Upload course notes and PDFs, respond to student academic questions, and publish notices or exam updates.
            </p>

            <div className="mt-5 flex flex-wrap items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg w-fit">
              {(
                [
                  ['materials', 'Study Materials & PDFs'],
                  ['communication', `Student Queries (${openQueriesCount})`],
                  ['notices', 'Academic Notices'],
                  ['exams', 'Exam Updates'],
                ] as Array<[FacultyTab, string]>
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setActiveTab(key)}
                  className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    activeTab === key
                      ? 'bg-white dark:bg-slate-900 text-violet-700 dark:text-violet-400 shadow-xs'
                      : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </Surface>

          {error && (
            <div className="p-4 rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 text-xs text-red-700 dark:text-red-300">
              {error}
            </div>
          )}

          {notice && (
            <div className="p-4 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900 text-xs text-emerald-700 dark:text-emerald-300 flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>{notice}</span>
            </div>
          )}

          {loading ? (
            <Surface>
              <p className="text-sm text-slate-500 dark:text-slate-400">Loading faculty workspace...</p>
            </Surface>
          ) : (
            <>
              {/* TAB 1: UPLOAD & MANAGE STUDY MATERIALS / NOTES / PDFs */}
              {activeTab === 'materials' && (
                <div className="space-y-6">
                  <Surface>
                    <SectionHeader
                      title="Upload Study Materials, Notes & PDFs"
                      subtitle="Attach a PDF or text handout to auto-generate student study notes via CampusGenie AI, or enter notes directly."
                    />
                    <form onSubmit={handleSaveResource} className="mt-4 space-y-4">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <TextField
                          id="res-course"
                          label="Course Code"
                          required
                          value={resCourseCode}
                          onChange={(e) => setResCourseCode(e.target.value)}
                          placeholder="CS-402"
                        />
                        <TextField
                          id="res-title"
                          label="Resource Title"
                          required
                          value={resTitle}
                          onChange={(e) => setResTitle(e.target.value)}
                          placeholder="Week 6 Lecture Notes — Distributed Consensus"
                        />
                        <TextField
                          id="res-dept"
                          label="Department"
                          required
                          value={resDepartment}
                          onChange={(e) => setResDepartment(e.target.value)}
                        />
                        <SelectField
                          id="res-type"
                          label="Material Format"
                          value={resType}
                          onChange={(e) => setResType(e.target.value as ResourceType)}
                        >
                          <option value="pdf-notes">PDF Handout & Notes</option>
                          <option value="lecture-notes">Lecture Notes</option>
                          <option value="syllabus">Course Syllabus</option>
                          <option value="reference-link">External Reference</option>
                        </SelectField>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-end">
                        <div className="space-y-1.5">
                          <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                            Attach PDF or Notes File (Optional)
                          </label>
                          <label className="flex items-center justify-between gap-2 rounded-lg border border-dashed border-slate-300 dark:border-slate-700 px-3.5 py-2 text-xs text-slate-600 dark:text-slate-300 hover:border-violet-500 cursor-pointer">
                            <span className="inline-flex items-center gap-2 truncate">
                              <FileUp className="h-4 w-4 text-violet-600 shrink-0" />
                              <span className="truncate">{selectedFileName || 'Choose .pdf, .txt, or .md'}</span>
                            </span>
                            <input
                              type="file"
                              accept=".pdf,.txt,.md,application/pdf,text/plain,text/markdown"
                              onChange={handleFilePick}
                              className="sr-only"
                            />
                          </label>
                        </div>

                        <TextField
                          id="res-url"
                          type="url"
                          label="Reference URL (Optional)"
                          value={resUrl}
                          onChange={(e) => setResUrl(e.target.value)}
                          placeholder="https://department.edu/slides/week6"
                        />
                      </div>

                      <TextAreaField
                        id="res-summary"
                        label="Lecture Notes / Study Summary"
                        rows={5}
                        required
                        value={resSummary}
                        onChange={(e) => setResSummary(e.target.value)}
                        placeholder="Write lecture notes directly or attach a PDF/text file above and click Summarize with AI..."
                      />

                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          loading={extracting}
                          disabled={!aiReady}
                          onClick={() => void handleAiSummarizeMaterial()}
                        >
                          <Sparkles className="h-3.5 w-3.5" />
                          <span>Summarize Attached File with AI</span>
                        </Button>
                        <Button type="submit" variant="purple" loading={savingResource}>
                          <FileText className="h-4 w-4" />
                          <span>Publish Study Material</span>
                        </Button>
                      </div>
                    </form>
                  </Surface>

                  <Surface>
                    <SectionHeader
                      title="Manage Academic Resources"
                      subtitle="Search, toggle visibility, or remove your uploaded materials."
                      action={
                        <input
                          type="search"
                          value={resourceFilter}
                          onChange={(e) => setResourceFilter(e.target.value)}
                          placeholder="Filter by course or title..."
                          className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-1.5 text-xs text-slate-900 dark:text-slate-100"
                        />
                      }
                    />
                    {filteredResources.length === 0 ? (
                      <p className="mt-4 text-sm text-slate-500 dark:text-slate-400">
                        No academic resources uploaded yet.
                      </p>
                    ) : (
                      <div className="mt-4 divide-y divide-slate-200 dark:divide-slate-800">
                        {filteredResources.map((item) => (
                          <div key={item.id} className="py-4 space-y-2">
                            <div className="flex items-start justify-between gap-3">
                              <div className="min-w-0">
                                <p className="text-xs font-mono text-violet-700 dark:text-violet-400">
                                  {item.courseCode} · {item.resourceType} · {item.isPublished ? 'Published' : 'Hidden'}
                                </p>
                                <h3 className="mt-0.5 font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                                  {item.title}
                                </h3>
                                {item.fileName && (
                                  <p className="text-xs text-slate-500 dark:text-slate-400">
                                    Source file: {item.fileName}
                                  </p>
                                )}
                              </div>
                              <div className="flex items-center gap-2 shrink-0">
                                <button
                                  type="button"
                                  onClick={() => void handleToggleResource(item)}
                                  title={item.isPublished ? 'Hide from students' : 'Publish to students'}
                                  className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                                >
                                  {item.isPublished ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => void handleDeleteResource(item.id)}
                                  aria-label={`Delete ${item.title}`}
                                  className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              </div>
                            </div>
                            <p className="text-xs text-slate-600 dark:text-slate-300 whitespace-pre-line line-clamp-4">
                              {item.summary}
                            </p>
                          </div>
                        ))}
                      </div>
                    )}
                  </Surface>
                </div>
              )}

              {/* TAB 2: STUDENT COMMUNICATION & QUERIES */}
              {activeTab === 'communication' && (
                <Surface>
                  <SectionHeader
                    title="Student Queries & Academic Communication"
                    subtitle="Review student questions and post direct instructional responses."
                    action={
                      <button
                        type="button"
                        onClick={() => setQueryFilterDeptOnly((v) => !v)}
                        className="px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                      >
                        {queryFilterDeptOnly ? 'Showing My Department' : 'Showing All Departments'}
                      </button>
                    }
                  />
                  {filteredQueries.length === 0 ? (
                    <p className="mt-4 text-sm text-slate-500 dark:text-slate-400">
                      No student queries found for this filter.
                    </p>
                  ) : (
                    <div className="mt-4 space-y-4">
                      {filteredQueries.map((q) => (
                        <div
                          key={q.id}
                          className="p-4 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 space-y-3"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
                            <span>
                              From <strong className="text-slate-800 dark:text-slate-200">{q.studentName}</strong> ·{' '}
                              {q.department}
                            </span>
                            <span className="capitalize font-medium text-blue-600 dark:text-blue-400">
                              Status: {q.status}
                            </span>
                          </div>
                          <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
                            {q.subject}
                          </h3>
                          <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">{q.message}</p>

                          {q.facultyReply && (
                            <div className="p-3 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs text-slate-700 dark:text-slate-200">
                              <span className="font-semibold text-violet-700 dark:text-violet-400">
                                Reply by {q.repliedByName || 'Faculty'}:{' '}
                              </span>
                              {q.facultyReply}
                            </div>
                          )}

                          {q.status !== 'resolved' && (
                            <div className="flex flex-col sm:flex-row gap-2 pt-1">
                              <input
                                type="text"
                                value={replyDrafts[q.id] ?? ''}
                                onChange={(e) =>
                                  setReplyDrafts((prev) => ({ ...prev, [q.id]: e.target.value }))
                                }
                                placeholder="Write a response to this student..."
                                className="flex-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs text-slate-900 dark:text-slate-100"
                              />
                              <Button
                                type="button"
                                size="sm"
                                variant="primary"
                                loading={replyingId === q.id}
                                disabled={!(replyDrafts[q.id] || '').trim()}
                                onClick={() => void handleReplyQuery(q)}
                              >
                                <Send className="h-3.5 w-3.5" />
                                <span>Send Reply</span>
                              </Button>
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </Surface>
              )}

              {/* TAB 3: ACADEMIC ANNOUNCEMENTS & PUBLISH NOTICES */}
              {activeTab === 'notices' && (
                <div className="space-y-6">
                  <Surface>
                    <SectionHeader
                      title="Publish Academic Notice"
                      subtitle="Post course announcements, office hour changes, or departmental updates."
                    />
                    <form onSubmit={handlePublishNotice} className="mt-4 space-y-4">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <TextField
                          id="fac-notice-title"
                          label="Notice Title"
                          required
                          value={noticeTitle}
                          onChange={(e) => setNoticeTitle(e.target.value)}
                          placeholder="e.g., CS-402 Guest Seminar Rescheduled"
                        />
                        <SelectField
                          id="fac-notice-cat"
                          label="Category"
                          value={noticeCategory}
                          onChange={(e) => setNoticeCategory(e.target.value as NoticeCategory)}
                        >
                          <option value="academic">Academic</option>
                          <option value="advisory">Advisory</option>
                          <option value="event">Event</option>
                        </SelectField>
                        <TextField
                          id="fac-notice-dept"
                          label="Department"
                          required
                          value={noticeDept}
                          onChange={(e) => setNoticeDept(e.target.value)}
                        />
                        <TextField
                          id="fac-notice-date"
                          label="Effective Date"
                          value={noticeDate}
                          onChange={(e) => setNoticeDate(e.target.value)}
                        />
                      </div>
                      <TextField
                        id="fac-notice-loc"
                        label="Location / Room (Optional)"
                        value={noticeLocation}
                        onChange={(e) => setNoticeLocation(e.target.value)}
                        placeholder="TIE-204"
                      />
                      <TextAreaField
                        id="fac-notice-body"
                        label="Announcement Body"
                        rows={3}
                        required
                        value={noticeBody}
                        onChange={(e) => setNoticeBody(e.target.value)}
                        placeholder="Enter announcement details for students..."
                      />
                      <div className="flex justify-end">
                        <Button type="submit" variant="primary" loading={savingNotice}>
                          <Megaphone className="h-4 w-4" />
                          <span>Publish Notice</span>
                        </Button>
                      </div>
                    </form>
                  </Surface>

                  <Surface>
                    <SectionHeader
                      title="Your Published Notices"
                      subtitle="Toggle visibility or delete notices you authored."
                    />
                    {notices.length === 0 ? (
                      <p className="mt-4 text-sm text-slate-500 dark:text-slate-400">
                        You have not published any notices yet.
                      </p>
                    ) : (
                      <div className="mt-4 divide-y divide-slate-200 dark:divide-slate-800">
                        {notices.map((n) => (
                          <div key={n.id} className="py-3.5 space-y-2.5">
                            <div className="flex items-start justify-between gap-3">
                              <div>
                                <p className="text-xs text-blue-600 dark:text-blue-400 font-medium">
                                  {n.category} · {n.department} · {n.isPublished ? 'Published' : 'Hidden'}
                                </p>
                                <p className="mt-0.5 text-sm font-semibold text-slate-900 dark:text-slate-100">
                                  {n.title}
                                </p>
                                <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">{n.body}</p>
                              </div>
                              <div className="flex items-center gap-2 shrink-0">
                                <button
                                  type="button"
                                  onClick={() => void handleToggleNotice(n)}
                                  className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 cursor-pointer"
                                >
                                  {n.isPublished ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => void handleDeleteNotice(n.id)}
                                  className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 cursor-pointer"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              </div>
                            </div>
                            <TranslateBlockButton
                              sourceText={`${n.title}\n\n${n.body}`}
                              kind="announcement"
                              renderMarkdown={false}
                              compact
                            />
                          </div>
                        ))}
                      </div>
                    )}
                  </Surface>
                </div>
              )}

              {/* TAB 4: EXAMINATION SCHEDULE UPDATES */}
              {activeTab === 'exams' && (
                <div className="space-y-6">
                  <Surface>
                    <SectionHeader
                      title="Publish Examination Update"
                      subtitle="Post exam dates, rooms, and syllabus instructions to Student Dashboards."
                    />
                    <form onSubmit={handlePublishExam} className="mt-4 space-y-4">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <TextField
                          id="exam-code"
                          label="Course Code"
                          required
                          value={examCode}
                          onChange={(e) => setExamCode(e.target.value)}
                          placeholder="CS-402"
                        />
                        <TextField
                          id="exam-title"
                          label="Exam Title"
                          required
                          value={examTitle}
                          onChange={(e) => setExamTitle(e.target.value)}
                          placeholder="Midterm Examination"
                        />
                        <TextField
                          id="exam-date"
                          label="Exam Date"
                          required
                          value={examDate}
                          onChange={(e) => setExamDate(e.target.value)}
                          placeholder="2026-03-18"
                        />
                        <TextField
                          id="exam-time"
                          label="Time Window"
                          required
                          value={examTime}
                          onChange={(e) => setExamTime(e.target.value)}
                        />
                        <TextField
                          id="exam-room"
                          label="Examination Hall / Room"
                          required
                          value={examRoom}
                          onChange={(e) => setExamRoom(e.target.value)}
                          placeholder="TIE Auditorium A"
                        />
                      </div>
                      <TextAreaField
                        id="exam-notes"
                        label="Instructions & Allowed Materials"
                        rows={2}
                        value={examInstructions}
                        onChange={(e) => setExamInstructions(e.target.value)}
                        placeholder="Closed book; scientific calculators permitted."
                      />
                      <div className="flex justify-end">
                        <Button type="submit" variant="primary" loading={savingExam}>
                          Publish Exam Update
                        </Button>
                      </div>
                    </form>
                  </Surface>

                  <Surface>
                    <SectionHeader title="Your Published Exams" />
                    {exams.length === 0 ? (
                      <p className="mt-4 text-sm text-slate-500 dark:text-slate-400">
                        No examination schedules posted yet.
                      </p>
                    ) : (
                      <div className="mt-4 divide-y divide-slate-200 dark:divide-slate-800">
                        {exams.map((ex) => (
                          <div key={ex.id} className="py-3 flex items-center justify-between gap-3">
                            <div>
                              <p className="text-xs font-mono tabular-nums text-blue-600 dark:text-blue-400">
                                {ex.courseCode} · {ex.examDate} · {ex.timeWindow}
                              </p>
                              <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                                {ex.courseTitle}
                              </p>
                              <p className="text-xs text-slate-500 dark:text-slate-400">Room: {ex.room}</p>
                            </div>
                            <button
                              type="button"
                              onClick={() => void handleDeleteExam(ex.id)}
                              className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 cursor-pointer"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </Surface>
                </div>
              )}
            </>
          )}
        </div>

        {/* Right Rail: Faculty Profile & Real Counts (4 cols) */}
        <div className="lg:col-span-4 space-y-6">
          <Surface padding="lg">
            <div className="flex items-center gap-3.5">
              {avatarSrc && !avatarFailed ? (
                <img
                  src={avatarSrc}
                  alt={profile?.displayName || 'Faculty'}
                  referrerPolicy="no-referrer"
                  onError={() => setAvatarFailed(true)}
                  className="h-12 w-12 rounded-xl object-cover border border-slate-200 dark:border-slate-700"
                />
              ) : (
                <div className="h-12 w-12 rounded-xl bg-gradient-to-br from-blue-600 to-violet-600 text-white font-display font-bold flex items-center justify-center">
                  {initials}
                </div>
              )}
              <div className="min-w-0">
                <h2 className="font-display text-base font-bold text-slate-900 dark:text-white truncate">
                  {profile?.displayName || user?.displayName || 'Faculty Member'}
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                  {profile?.department || 'Academic Department'}
                </p>
              </div>
            </div>

            <div className="mt-4 pt-4 border-t border-slate-200 dark:border-slate-800 space-y-2 text-xs text-slate-600 dark:text-slate-300">
              <p>
                Institution:{' '}
                <strong className="text-slate-900 dark:text-slate-100">
                  {profile?.institution || 'CampusGenie University'}
                </strong>
              </p>
              <p className="truncate">
                Email: <strong className="text-slate-900 dark:text-slate-100">{user?.email}</strong>
              </p>
              {privateInfo?.campusId && (
                <p className="font-mono tabular-nums">Faculty ID: {privateInfo.campusId}</p>
              )}
            </div>

            <div className="mt-4">
              <Link to={ROUTES.SETTINGS}>
                <Button variant="outline" size="sm" className="w-full">
                  Update Faculty Profile
                </Button>
              </Link>
            </div>
          </Surface>

          <Surface>
            <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
              Live Teaching Summary
            </h3>
            <dl className="mt-3 divide-y divide-slate-200 dark:divide-slate-800 text-sm">
              <div className="py-2.5 flex items-center justify-between">
                <dt className="text-slate-600 dark:text-slate-400">Uploaded Materials</dt>
                <dd className="font-mono tabular-nums font-semibold text-slate-900 dark:text-white">
                  {resources.length}
                </dd>
              </div>
              <div className="py-2.5 flex items-center justify-between">
                <dt className="text-slate-600 dark:text-slate-400">Open Student Queries</dt>
                <dd className="font-mono tabular-nums font-semibold text-slate-900 dark:text-white">
                  {openQueriesCount}
                </dd>
              </div>
              <div className="py-2.5 flex items-center justify-between">
                <dt className="text-slate-600 dark:text-slate-400">Published Notices</dt>
                <dd className="font-mono tabular-nums font-semibold text-slate-900 dark:text-white">
                  {notices.filter((n) => n.isPublished).length}
                </dd>
              </div>
              <div className="py-2.5 flex items-center justify-between">
                <dt className="text-slate-600 dark:text-slate-400">Exam Schedules</dt>
                <dd className="font-mono tabular-nums font-semibold text-slate-900 dark:text-white">
                  {exams.length}
                </dd>
              </div>
            </dl>
          </Surface>

          <Surface>
            <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
              Faculty AI Tools
            </h3>
            <div className="mt-3 space-y-2">
              <Link
                to={ROUTES.CHATBOT}
                className="flex items-center gap-2.5 p-2.5 rounded-lg bg-slate-50 dark:bg-slate-950/60 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-medium text-slate-800 dark:text-slate-200"
              >
                <MessageSquare className="h-4 w-4 text-blue-600 dark:text-blue-400" />
                <span>AI Chatbot (Curriculum Mode)</span>
              </Link>
              <Link
                to={ROUTES.PDF_ANALYZER}
                className="flex items-center gap-2.5 p-2.5 rounded-lg bg-slate-50 dark:bg-slate-950/60 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-medium text-slate-800 dark:text-slate-200"
              >
                <FileText className="h-4 w-4 text-violet-600 dark:text-violet-400" />
                <span>PDF Question & Rubric Analyzer</span>
              </Link>
              <Link
                to={ROUTES.STUDY_ASSISTANT}
                className="flex items-center gap-2.5 p-2.5 rounded-lg bg-slate-50 dark:bg-slate-950/60 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-medium text-slate-800 dark:text-slate-200"
              >
                <BookOpen className="h-4 w-4 text-blue-600 dark:text-blue-400" />
                <span>Quiz & Study Deck Builder</span>
              </Link>
              <Link
                to={ROUTES.VOICE_ASSISTANT}
                className="flex items-center gap-2.5 p-2.5 rounded-lg bg-slate-50 dark:bg-slate-950/60 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-medium text-slate-800 dark:text-slate-200"
              >
                <Mic className="h-4 w-4 text-violet-600 dark:text-violet-400" />
                <span>Voice Assistant</span>
              </Link>
            </div>
          </Surface>
        </div>
      </div>
    </div>
  );
}
