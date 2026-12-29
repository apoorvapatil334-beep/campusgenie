import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  FileText,
  ListTodo,
  MessageSquare,
  Mic,
  Plus,
  Send,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { Button } from '../../components/ui/Button.tsx';
import { SelectField, TextAreaField, TextField } from '../../components/ui/FormFields.tsx';
import { MongoStatusBanner } from '../../components/ui/MongoStatusBanner.tsx';
import { SectionHeader, Surface } from '../../components/ui/Surface.tsx';
import { TranslateBlockButton } from '../../components/ui/TranslateBlockButton.tsx';
import { ROUTES } from '../../config/routes.ts';
import { useAuth } from '../../hooks/useAuth.tsx';
import { fetchDashboardRuntime, suggestStudentStudyTasks } from '../../services/aiService.ts';
import {
  createMongoTimetableEntry,
  deleteMongoTimetableEntry,
  fetchMongoCampusInfo,
  fetchMongoNotices,
  fetchMongoTimetable,
  type MongoCampusInfoItem,
} from '../../services/mongoService.ts';
import {
  createAttendanceRecord,
  createStudentQuery,
  createStudyPlannerTask,
  createTimetableEntry,
  deleteAttendanceRecord,
  deleteStudyPlannerTask,
  deleteTimetableEntry,
  getGlobalAppSettings,
  listAttendanceRecords,
  listChatSessions,
  listPdfAnalyses,
  listPublishedExams,
  listPublishedNotices,
  listPublishedResources,
  listStudentQueriesForStudent,
  listStudyPlannerTasks,
  listStudySets,
  listTimetableEntries,
  listUpcomingCampusEvents,
  logSystemActivity,
  resolveStudentQueryByStudent,
  updateAttendanceRecord,
  updateStudyPlannerTaskStatus,
} from '../../services/firestoreService.ts';
import type {
  AcademicResource,
  AppSettings,
  AttendanceRecord,
  CampusEvent,
  CampusNotice,
  ChatSession,
  DayOfWeek,
  ExamSchedule,
  PdfAnalysisRecord,
  StudentQuery,
  StudyPlannerTask,
  StudySetRecord,
  TaskPriority,
  TaskStatus,
  TimetableEntry,
} from '../../types/index.ts';

type StudentTab = 'overview' | 'academics' | 'planner' | 'campus';

export function StudentDashboardPage() {
  const { user, profile, privateInfo, authProvider } = useAuth();
  const [activeTab, setActiveTab] = useState<StudentTab>('overview');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [timetable, setTimetable] = useState<TimetableEntry[]>([]);
  const [attendance, setAttendance] = useState<AttendanceRecord[]>([]);
  const [plannerTasks, setPlannerTasks] = useState<StudyPlannerTask[]>([]);
  const [exams, setExams] = useState<ExamSchedule[]>([]);
  const [notices, setNotices] = useState<CampusNotice[]>([]);
  const [events, setEvents] = useState<CampusEvent[]>([]);
  const [campusInfo, setCampusInfo] = useState<MongoCampusInfoItem[]>([]);
  const [resources, setResources] = useState<AcademicResource[]>([]);
  const [studySets, setStudySets] = useState<StudySetRecord[]>([]);
  const [pdfAnalyses, setPdfAnalyses] = useState<PdfAnalysisRecord[]>([]);
  const [chatSessions, setChatSessions] = useState<ChatSession[]>([]);
  const [queries, setQueries] = useState<StudentQuery[]>([]);
  const [appSettings, setAppSettings] = useState<AppSettings | null>(null);
  const [backendReady, setBackendReady] = useState(false);

  // Timetable Form
  const [ttCode, setTtCode] = useState('');
  const [ttTitle, setTtTitle] = useState('');
  const [ttDay, setTtDay] = useState<DayOfWeek>('Mon');
  const [ttStart, setTtStart] = useState('09:00');
  const [ttEnd, setTtEnd] = useState('10:15');
  const [ttRoom, setTtRoom] = useState('');
  const [ttInstructor, setTtInstructor] = useState('');
  const [savingTt, setSavingTt] = useState(false);

  // Attendance Form
  const [attCode, setAttCode] = useState('');
  const [attTitle, setAttTitle] = useState('');
  const [attAttended, setAttAttended] = useState('0');
  const [attTotal, setAttTotal] = useState('0');
  const [savingAtt, setSavingAtt] = useState(false);

  // Study Planner Form & AI Suggest
  const [taskTitle, setTaskTitle] = useState('');
  const [taskSubject, setTaskSubject] = useState('');
  const [taskDue, setTaskDue] = useState('');
  const [taskPriority, setTaskPriority] = useState<TaskPriority>('medium');
  const [taskNotes, setTaskNotes] = useState('');
  const [savingTask, setSavingTask] = useState(false);
  const [aiGoal, setAiGoal] = useState('');
  const [aiPlanning, setAiPlanning] = useState(false);

  // Student Query Form
  const [querySubject, setQuerySubject] = useState('');
  const [queryDept, setQueryDept] = useState(profile?.department || 'General Studies');
  const [queryMessage, setQueryMessage] = useState('');
  const [sendingQuery, setSendingQuery] = useState(false);

  useEffect(() => {
    if (profile?.department) {
      setQueryDept(profile.department);
    }
  }, [profile?.department]);

  const loadDashboard = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    setError(null);
    try {
      const isMongoAuth = authProvider === 'mongodb';
      const [
        ttRes,
        attRes,
        plannerRes,
        examsRes,
        noticesRes,
        eventsRes,
        resourcesRes,
        studyRes,
        pdfRes,
        chatsRes,
        queriesRes,
        settingsRes,
        runtimeRes,
        mongoTimetableRes,
        mongoNoticesRes,
        mongoCampusInfoRes,
      ] = await Promise.all([
        isMongoAuth ? Promise.resolve([]) : listTimetableEntries(user.uid).catch(() => []),
        isMongoAuth ? Promise.resolve([]) : listAttendanceRecords(user.uid).catch(() => []),
        isMongoAuth ? Promise.resolve([]) : listStudyPlannerTasks(user.uid).catch(() => []),
        isMongoAuth ? Promise.resolve([]) : listPublishedExams().catch(() => []),
        isMongoAuth ? Promise.resolve([]) : listPublishedNotices().catch(() => []),
        isMongoAuth ? Promise.resolve([]) : listUpcomingCampusEvents().catch(() => []),
        isMongoAuth ? Promise.resolve([]) : listPublishedResources().catch(() => []),
        isMongoAuth ? Promise.resolve([]) : listStudySets(user.uid).catch(() => []),
        isMongoAuth ? Promise.resolve([]) : listPdfAnalyses(user.uid).catch(() => []),
        isMongoAuth ? Promise.resolve([]) : listChatSessions(user.uid).catch(() => []),
        isMongoAuth ? Promise.resolve([]) : listStudentQueriesForStudent(user.uid).catch(() => []),
        isMongoAuth ? Promise.resolve(null) : getGlobalAppSettings().catch(() => null),
        fetchDashboardRuntime().catch(() => null),
        fetchMongoTimetable().catch(() => []),
        fetchMongoNotices().catch(() => []),
        fetchMongoCampusInfo().catch(() => []),
      ]);

      const mappedMongoTimetable: TimetableEntry[] = mongoTimetableRes.map((item) => ({
        id: item.id,
        userId: item.ownerUid,
        courseCode: item.courseCode,
        courseTitle: item.courseTitle,
        dayOfWeek: (['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].includes(item.day)
          ? item.day
          : 'Mon') as DayOfWeek,
        startTime: item.startTime,
        endTime: item.endTime,
        room: item.room,
        instructor: item.instructor,
      }));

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

      setTimetable(ttRes.length > 0 ? ttRes : mappedMongoTimetable);
      setAttendance(attRes);
      setPlannerTasks(plannerRes);
      setExams(examsRes);
      setNotices([...mappedMongoNotices, ...noticesRes]);
      setEvents(eventsRes);
      setCampusInfo(mongoCampusInfoRes);
      setResources(resourcesRes);
      setStudySets(studyRes);
      setPdfAnalyses(pdfRes);
      setChatSessions(chatsRes);
      setQueries(queriesRes);
      setAppSettings(settingsRes);
      setBackendReady(Boolean(runtimeRes?.aiConfigured));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load student dashboard data.');
    } finally {
      setLoading(false);
    }
  }, [authProvider, user]);

  useEffect(() => {
    void loadDashboard();
  }, [loadDashboard]);

  const overallAttendance = useMemo(() => {
    const totals = attendance.reduce(
      (acc, r) => ({
        attended: acc.attended + r.attendedClasses,
        total: acc.total + r.totalClasses,
      }),
      { attended: 0, total: 0 },
    );
    if (totals.total === 0) return null;
    return Math.round((totals.attended / totals.total) * 100);
  }, [attendance]);

  const pendingTasksCount = useMemo(
    () => plannerTasks.filter((t) => t.status !== 'completed').length,
    [plannerTasks],
  );

  const handleAddTimetable = async (e: FormEvent) => {
    e.preventDefault();
    if (!user || !ttCode.trim() || !ttTitle.trim()) return;
    setSavingTt(true);
    setError(null);
    try {
      if (authProvider === 'mongodb') {
        const created = await createMongoTimetableEntry({
          courseCode: ttCode,
          courseTitle: ttTitle,
          day: ttDay,
          startTime: ttStart,
          endTime: ttEnd,
          room: ttRoom,
          instructor: ttInstructor,
          department: profile?.department,
        });
        setTimetable((prev) => [
          ...prev,
          {
            id: created.id,
            userId: created.ownerUid,
            courseCode: created.courseCode,
            courseTitle: created.courseTitle,
            dayOfWeek: created.day as DayOfWeek,
            startTime: created.startTime,
            endTime: created.endTime,
            room: created.room,
            instructor: created.instructor,
          },
        ]);
      } else {
        await createTimetableEntry({
          uid: user.uid,
          courseCode: ttCode,
          courseTitle: ttTitle,
          dayOfWeek: ttDay,
          startTime: ttStart,
          endTime: ttEnd,
          room: ttRoom,
          instructor: ttInstructor,
        });
        setTimetable(await listTimetableEntries(user.uid));
      }
      setTtCode('');
      setTtTitle('');
      setTtRoom('');
      setTtInstructor('');
      setNotice('Added class to your weekly timetable.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save timetable entry.');
    } finally {
      setSavingTt(false);
    }
  };

  const handleDeleteTimetable = async (entryId: string) => {
    if (!user) return;
    try {
      if (authProvider === 'mongodb') {
        await deleteMongoTimetableEntry(entryId);
      } else {
        await deleteTimetableEntry(user.uid, entryId);
      }
      setTimetable((prev) => prev.filter((item) => item.id !== entryId));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to delete class entry.');
    }
  };

  const handleAddAttendance = async (e: FormEvent) => {
    e.preventDefault();
    if (!user || !attCode.trim() || !attTitle.trim()) return;
    setSavingAtt(true);
    setError(null);
    try {
      await createAttendanceRecord({
        uid: user.uid,
        courseCode: attCode,
        courseTitle: attTitle,
        attendedClasses: Number(attAttended) || 0,
        totalClasses: Number(attTotal) || 0,
      });
      setAttCode('');
      setAttTitle('');
      setAttAttended('0');
      setAttTotal('0');
      setNotice('Course added to attendance tracker.');
      setAttendance(await listAttendanceRecords(user.uid));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to add attendance record.');
    } finally {
      setSavingAtt(false);
    }
  };

  const handleIncrementAttendance = async (record: AttendanceRecord, present: boolean) => {
    if (!user) return;
    const nextTotal = Math.min(500, record.totalClasses + 1);
    const nextAttended = present ? Math.min(nextTotal, record.attendedClasses + 1) : record.attendedClasses;
    try {
      await updateAttendanceRecord({
        uid: user.uid,
        recordId: record.id,
        courseCode: record.courseCode,
        courseTitle: record.courseTitle,
        attendedClasses: nextAttended,
        totalClasses: nextTotal,
      });
      setAttendance((prev) =>
        prev.map((r) =>
          r.id === record.id ? { ...r, attendedClasses: nextAttended, totalClasses: nextTotal } : r,
        ),
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update attendance.');
    }
  };

  const handleDeleteAttendance = async (recordId: string) => {
    if (!user) return;
    try {
      await deleteAttendanceRecord(user.uid, recordId);
      setAttendance((prev) => prev.filter((r) => r.id !== recordId));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to delete attendance record.');
    }
  };

  const handleAddTask = async (e: FormEvent) => {
    e.preventDefault();
    if (!user || !taskTitle.trim()) return;
    setSavingTask(true);
    setError(null);
    try {
      await createStudyPlannerTask({
        uid: user.uid,
        title: taskTitle,
        subject: taskSubject || profile?.department || 'General Studies',
        dueDate: taskDue || 'Flexible',
        priority: taskPriority,
        notes: taskNotes,
      });
      setTaskTitle('');
      setTaskNotes('');
      setNotice('Task saved to your personal study planner.');
      setPlannerTasks(await listStudyPlannerTasks(user.uid));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to add planner task.');
    } finally {
      setSavingTask(false);
    }
  };

  const handleAiSuggestPlan = async () => {
    if (!user || !aiGoal.trim()) return;
    setAiPlanning(true);
    setError(null);
    try {
      const suggestions = await suggestStudentStudyTasks({
        subject: taskSubject || profile?.department || 'Academic Coursework',
        focusNotes: aiGoal,
        targetDate: taskDue || undefined,
      });
      for (const task of suggestions) {
        await createStudyPlannerTask({
          uid: user.uid,
          title: task.title,
          subject: task.subject,
          dueDate: task.dueDate,
          priority: task.priority,
          notes: task.notes,
        });
      }
      setAiGoal('');
      setNotice(`Generated and added ${suggestions.length} AI study tasks to your planner.`);
      setPlannerTasks(await listStudyPlannerTasks(user.uid));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to generate study plan.');
    } finally {
      setAiPlanning(false);
    }
  };

  const handleCycleTaskStatus = async (task: StudyPlannerTask) => {
    if (!user) return;
    const nextStatus: TaskStatus =
      task.status === 'todo' ? 'in-progress' : task.status === 'in-progress' ? 'completed' : 'todo';
    try {
      await updateStudyPlannerTaskStatus({ uid: user.uid, taskId: task.id, status: nextStatus });
      setPlannerTasks((prev) => prev.map((t) => (t.id === task.id ? { ...t, status: nextStatus } : t)));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update task status.');
    }
  };

  const handleDeleteTask = async (taskId: string) => {
    if (!user) return;
    try {
      await deleteStudyPlannerTask(user.uid, taskId);
      setPlannerTasks((prev) => prev.filter((t) => t.id !== taskId));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to delete task.');
    }
  };

  const handleSendQuery = async (e: FormEvent) => {
    e.preventDefault();
    if (!user || !querySubject.trim() || !queryMessage.trim()) return;
    setSendingQuery(true);
    setError(null);
    try {
      await createStudentQuery({
        studentId: user.uid,
        studentName: profile?.displayName || user.displayName || 'Student',
        department: queryDept || profile?.department || 'General Studies',
        subject: querySubject,
        message: queryMessage,
      });
      await logSystemActivity({
        actorId: user.uid,
        actorName: profile?.displayName || 'Student',
        actorRole: 'student',
        action: 'Submitted faculty query',
        targetType: 'studentQuery',
        details: querySubject.slice(0, 120),
      });
      setQuerySubject('');
      setQueryMessage('');
      setNotice('Your question was sent to Faculty.');
      setQueries(await listStudentQueriesForStudent(user.uid));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to submit query.');
    } finally {
      setSendingQuery(false);
    }
  };

  const handleResolveQuery = async (queryId: string) => {
    try {
      await resolveStudentQueryByStudent(queryId);
      setQueries((prev) => prev.map((q) => (q.id === queryId ? { ...q, status: 'resolved' } : q)));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to resolve query.');
    }
  };

  return (
    <div className="space-y-6">
      <MongoStatusBanner compact />
      {/* Welcome Banner */}
      <Surface padding="lg" className="bg-gradient-to-br from-white via-white to-blue-50/70 dark:from-slate-900 dark:via-slate-900 dark:to-indigo-950/30">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
          <div className="space-y-2">
            <p className="text-xs font-medium text-blue-600 dark:text-blue-400">
              Student Workspace · {appSettings?.academicTerm || 'Active Academic Term'}
            </p>
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white tracking-tight">
              Welcome back, {profile?.displayName || user?.displayName || 'Scholar'}
            </h1>
            <p className="text-sm text-slate-600 dark:text-slate-300">
              {profile?.institution || 'CampusGenie University'} · {profile?.department || 'General Studies'}
              {privateInfo?.campusId ? ` · ID ${privateInfo.campusId}` : ''}
            </p>
            {appSettings?.campusBannerMessage && (
              <p className="text-xs text-violet-700 dark:text-violet-300 pt-1">
                Notice: {appSettings.campusBannerMessage}
              </p>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <Link to={ROUTES.CHATBOT}>
              <Button variant="primary" size="sm">
                <MessageSquare className="h-3.5 w-3.5" />
                <span>AI Chatbot</span>
              </Button>
            </Link>
            <Link to={ROUTES.STUDY_ASSISTANT}>
              <Button variant="purple" size="sm">
                <BookOpen className="h-3.5 w-3.5" />
                <span>Study Assistant</span>
              </Button>
            </Link>
            <Link to={ROUTES.PDF_ANALYZER}>
              <Button variant="outline" size="sm">
                <FileText className="h-3.5 w-3.5" />
                <span>PDF Analyzer</span>
              </Button>
            </Link>
            <Link to={ROUTES.VOICE_ASSISTANT}>
              <Button variant="outline" size="sm">
                <Mic className="h-3.5 w-3.5" />
                <span>Voice</span>
              </Button>
            </Link>
          </div>
        </div>
      </Surface>

      {/* Real-Data Academic Snapshot Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Surface padding="md">
          <p className="text-xs text-slate-500 dark:text-slate-400">Logged Attendance</p>
          <p className="mt-1 font-display text-2xl font-bold tabular-nums text-slate-900 dark:text-white">
            {overallAttendance === null ? 'No logs' : `${overallAttendance}%`}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            {attendance.length} tracked {attendance.length === 1 ? 'course' : 'courses'}
          </p>
        </Surface>
        <Surface padding="md">
          <p className="text-xs text-slate-500 dark:text-slate-400">Study Planner Tasks</p>
          <p className="mt-1 font-display text-2xl font-bold tabular-nums text-slate-900 dark:text-white">
            {pendingTasksCount}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            {plannerTasks.length} total tasks
          </p>
        </Surface>
        <Surface padding="md">
          <p className="text-xs text-slate-500 dark:text-slate-400">Upcoming Exams</p>
          <p className="mt-1 font-display text-2xl font-bold tabular-nums text-slate-900 dark:text-white">
            {exams.length}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">Published schedules</p>
        </Surface>
        <Surface padding="md">
          <p className="text-xs text-slate-500 dark:text-slate-400">Saved AI Resources</p>
          <p className="mt-1 font-display text-2xl font-bold tabular-nums text-slate-900 dark:text-white">
            {studySets.length + pdfAnalyses.length}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {backendReady ? 'AI services connected' : 'Study sets & PDF insights'}
          </p>
        </Surface>
      </div>

      {/* Workspace Tab Selector */}
      <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg w-fit">
        {(
          [
            ['overview', 'All Overview'],
            ['academics', 'Timetable, Attendance & Exams'],
            ['planner', 'Study Planner & AI Tools'],
            ['campus', 'Announcements, Events & Queries'],
          ] as Array<[StudentTab, string]>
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
          <p className="text-sm text-slate-500 dark:text-slate-400">Loading your student workspace...</p>
        </Surface>
      ) : (
        <div className="space-y-8">
          {/* OVERVIEW OR ACADEMICS: Timetable + Attendance + Exams + Academic Info */}
          {(activeTab === 'overview' || activeTab === 'academics') && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              {/* Academic Info & Timetable */}
              <div className="lg:col-span-7 space-y-6">
                <Surface>
                  <SectionHeader
                    title="Academic Information"
                    subtitle="Verified institution profile and course load summary."
                    action={
                      <Link to={ROUTES.SETTINGS} className="text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline">
                        Edit Profile
                      </Link>
                    }
                  />
                  <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
                    <div>
                      <p className="text-xs text-slate-500 dark:text-slate-400">Institution</p>
                      <p className="mt-0.5 font-medium text-slate-900 dark:text-slate-100">
                        {profile?.institution || 'CampusGenie University'}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs text-slate-500 dark:text-slate-400">Department</p>
                      <p className="mt-0.5 font-medium text-slate-900 dark:text-slate-100">
                        {profile?.department || 'General Studies'}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs text-slate-500 dark:text-slate-400">Campus Identifier</p>
                      <p className="mt-0.5 font-mono tabular-nums text-slate-900 dark:text-slate-100">
                        {privateInfo?.campusId || 'Unassigned'}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs text-slate-500 dark:text-slate-400">Scheduled Classes</p>
                      <p className="mt-0.5 font-medium tabular-nums text-slate-900 dark:text-slate-100">
                        {timetable.length} weekly sessions
                      </p>
                    </div>
                  </div>
                </Surface>

                {/* Timetable */}
                <Surface>
                  <SectionHeader
                    title="Weekly Class Timetable"
                    subtitle="Manage your scheduled lectures, rooms, and instructors."
                  />
                  <form onSubmit={handleAddTimetable} className="mt-4 grid grid-cols-1 sm:grid-cols-3 gap-3 pb-4 border-b border-slate-200 dark:border-slate-800">
                    <TextField
                      id="tt-code"
                      label="Course Code"
                      required
                      value={ttCode}
                      onChange={(e) => setTtCode(e.target.value)}
                      placeholder="CS-301"
                    />
                    <TextField
                      id="tt-title"
                      label="Course Title"
                      required
                      value={ttTitle}
                      onChange={(e) => setTtTitle(e.target.value)}
                      placeholder="Algorithms"
                    />
                    <SelectField
                      id="tt-day"
                      label="Day"
                      value={ttDay}
                      onChange={(e) => setTtDay(e.target.value as DayOfWeek)}
                    >
                      {(['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as DayOfWeek[]).map((d) => (
                        <option key={d} value={d}>{d}</option>
                      ))}
                    </SelectField>
                    <TextField
                      id="tt-start"
                      label="Start"
                      required
                      value={ttStart}
                      onChange={(e) => setTtStart(e.target.value)}
                    />
                    <TextField
                      id="tt-end"
                      label="End"
                      required
                      value={ttEnd}
                      onChange={(e) => setTtEnd(e.target.value)}
                    />
                    <TextField
                      id="tt-room"
                      label="Room"
                      value={ttRoom}
                      onChange={(e) => setTtRoom(e.target.value)}
                      placeholder="TIE-204"
                    />
                    <div className="sm:col-span-2">
                      <TextField
                        id="tt-inst"
                        label="Instructor"
                        value={ttInstructor}
                        onChange={(e) => setTtInstructor(e.target.value)}
                        placeholder="Prof. Rivera"
                      />
                    </div>
                    <div className="flex items-end">
                      <Button type="submit" variant="primary" size="md" loading={savingTt} className="w-full">
                        <Plus className="h-4 w-4" />
                        <span>Add Class</span>
                      </Button>
                    </div>
                  </form>

                  {timetable.length === 0 ? (
                    <p className="mt-4 text-sm text-slate-500 dark:text-slate-400">
                      No classes added yet. Use the form above to build your timetable.
                    </p>
                  ) : (
                    <div className="mt-4 divide-y divide-slate-200 dark:divide-slate-800">
                      {timetable.map((entry) => (
                        <div key={entry.id} className="py-3 flex items-center justify-between gap-4">
                          <div className="min-w-0">
                            <p className="text-xs font-mono tabular-nums text-blue-600 dark:text-blue-400">
                              {entry.dayOfWeek} · {entry.startTime}-{entry.endTime} · {entry.courseCode}
                            </p>
                            <p className="mt-0.5 text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                              {entry.courseTitle}
                            </p>
                            <p className="text-xs text-slate-500 dark:text-slate-400">
                              {[entry.room, entry.instructor].filter(Boolean).join(' · ') || 'Room TBD'}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => void handleDeleteTimetable(entry.id)}
                            aria-label={`Remove ${entry.courseCode}`}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </Surface>
              </div>

              {/* Right Column: Attendance + Examination Updates */}
              <div className="lg:col-span-5 space-y-6">
                <Surface>
                  <SectionHeader
                    title="Course Attendance"
                    subtitle="Log real attended vs. total classes per course."
                  />
                  <form onSubmit={handleAddAttendance} className="mt-4 space-y-3 pb-4 border-b border-slate-200 dark:border-slate-800">
                    <div className="grid grid-cols-2 gap-3">
                      <TextField
                        id="att-code"
                        label="Course Code"
                        required
                        value={attCode}
                        onChange={(e) => setAttCode(e.target.value)}
                        placeholder="MATH-202"
                      />
                      <TextField
                        id="att-title"
                        label="Course Name"
                        required
                        value={attTitle}
                        onChange={(e) => setAttTitle(e.target.value)}
                        placeholder="Linear Algebra"
                      />
                    </div>
                    <div className="grid grid-cols-3 gap-3 items-end">
                      <TextField
                        id="att-attended"
                        type="number"
                        min={0}
                        label="Attended"
                        value={attAttended}
                        onChange={(e) => setAttAttended(e.target.value)}
                      />
                      <TextField
                        id="att-total"
                        type="number"
                        min={0}
                        label="Total"
                        value={attTotal}
                        onChange={(e) => setAttTotal(e.target.value)}
                      />
                      <Button type="submit" variant="primary" size="md" loading={savingAtt}>
                        Track
                      </Button>
                    </div>
                  </form>

                  {attendance.length === 0 ? (
                    <p className="mt-4 text-sm text-slate-500 dark:text-slate-400">
                      No courses tracked yet. Add a course above to record attendance.
                    </p>
                  ) : (
                    <div className="mt-4 space-y-3">
                      {attendance.map((rec) => {
                        const pct = rec.totalClasses > 0 ? Math.round((rec.attendedClasses / rec.totalClasses) * 100) : null;
                        return (
                          <div
                            key={rec.id}
                            className="p-3 rounded-lg bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <div className="min-w-0">
                                <p className="text-xs font-mono text-violet-700 dark:text-violet-400">{rec.courseCode}</p>
                                <p className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                                  {rec.courseTitle}
                                </p>
                              </div>
                              <span className="text-sm font-mono tabular-nums font-semibold text-slate-900 dark:text-white">
                                {pct === null ? '0/0' : `${pct}% (${rec.attendedClasses}/${rec.totalClasses})`}
                              </span>
                            </div>
                            <div className="mt-2.5 flex items-center justify-between gap-2">
                              <div className="flex items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() => void handleIncrementAttendance(rec, true)}
                                  className="px-2.5 py-1 text-xs font-medium rounded-md bg-emerald-600 hover:bg-emerald-700 text-white cursor-pointer"
                                >
                                  + Present
                                </button>
                                <button
                                  type="button"
                                  onClick={() => void handleIncrementAttendance(rec, false)}
                                  className="px-2.5 py-1 text-xs font-medium rounded-md border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                                >
                                  + Missed
                                </button>
                              </div>
                              <button
                                type="button"
                                onClick={() => void handleDeleteAttendance(rec.id)}
                                aria-label={`Delete ${rec.courseCode}`}
                                className="text-slate-400 hover:text-red-600 cursor-pointer"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </Surface>

                {/* Examination Updates */}
                <Surface>
                  <SectionHeader
                    title="Examination Updates"
                    subtitle="Schedules published by faculty and academic offices."
                  />
                  {exams.length === 0 ? (
                    <p className="mt-4 text-sm text-slate-500 dark:text-slate-400">
                      No upcoming examination schedules posted yet.
                    </p>
                  ) : (
                    <div className="mt-4 divide-y divide-slate-200 dark:divide-slate-800">
                      {exams.map((exam) => (
                        <div key={exam.id} className="py-3 space-y-1">
                          <p className="text-xs font-mono tabular-nums text-blue-600 dark:text-blue-400">
                            {exam.courseCode} · {exam.examDate} · {exam.timeWindow}
                          </p>
                          <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                            {exam.courseTitle}
                          </p>
                          <p className="text-xs text-slate-600 dark:text-slate-300">
                            Room: {exam.room} · {exam.department} · By {exam.authorName}
                          </p>
                          {exam.instructions && (
                            <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                              {exam.instructions}
                            </p>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </Surface>
              </div>
            </div>
          )}

          {/* OVERVIEW OR PLANNER: Personal Study Planner + AI Chatbot + Study Assistant + PDF Analyzer + Faculty Study Materials */}
          {(activeTab === 'overview' || activeTab === 'planner') && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              {/* Personal Study Planner */}
              <Surface className="lg:col-span-7">
                <SectionHeader
                  title="Personal Study Planner"
                  subtitle="Organize coursework deadlines or generate study tasks with AI."
                />

                <div className="mt-4 p-4 rounded-lg bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 space-y-3">
                  <div className="flex items-center gap-2 text-xs font-semibold text-violet-700 dark:text-violet-400">
                    <Sparkles className="h-3.5 w-3.5" />
                    <span>AI Study Plan Generator</span>
                  </div>
                  <div className="flex flex-col sm:flex-row gap-2">
                    <input
                      type="text"
                      value={aiGoal}
                      onChange={(e) => setAiGoal(e.target.value)}
                      placeholder="e.g., Prepare for Operating Systems midterm on memory management"
                      className="flex-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs text-slate-900 dark:text-slate-100"
                    />
                    <Button
                      type="button"
                      variant="purple"
                      size="sm"
                      loading={aiPlanning}
                      disabled={!aiGoal.trim()}
                      onClick={() => void handleAiSuggestPlan()}
                    >
                      Generate Tasks
                    </Button>
                  </div>
                </div>

                <form onSubmit={handleAddTask} className="mt-4 grid grid-cols-1 sm:grid-cols-3 gap-3 pb-4 border-b border-slate-200 dark:border-slate-800">
                  <div className="sm:col-span-2">
                    <TextField
                      id="task-title"
                      label="Study Task"
                      required
                      value={taskTitle}
                      onChange={(e) => setTaskTitle(e.target.value)}
                      placeholder="Review Chapter 4 Practice Problems"
                    />
                  </div>
                  <TextField
                    id="task-subject"
                    label="Subject"
                    value={taskSubject}
                    onChange={(e) => setTaskSubject(e.target.value)}
                    placeholder="Data Structures"
                  />
                  <TextField
                    id="task-due"
                    label="Due Date"
                    value={taskDue}
                    onChange={(e) => setTaskDue(e.target.value)}
                    placeholder="Friday / Jan 12"
                  />
                  <SelectField
                    id="task-priority"
                    label="Priority"
                    value={taskPriority}
                    onChange={(e) => setTaskPriority(e.target.value as TaskPriority)}
                  >
                    <option value="low">Low</option>
                    <option value="medium">Medium</option>
                    <option value="high">High</option>
                  </SelectField>
                  <div className="flex items-end">
                    <Button type="submit" variant="primary" size="md" loading={savingTask} className="w-full">
                      <ListTodo className="h-4 w-4" />
                      <span>Add Task</span>
                    </Button>
                  </div>
                </form>

                {plannerTasks.length === 0 ? (
                  <p className="mt-4 text-sm text-slate-500 dark:text-slate-400">
                    Your study planner is clear. Add a task above or generate tasks with AI.
                  </p>
                ) : (
                  <div className="mt-4 divide-y divide-slate-200 dark:divide-slate-800">
                    {plannerTasks.map((task) => (
                      <div key={task.id} className="py-3 flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                            <span>{task.subject}</span>
                            <span aria-hidden="true">·</span>
                            <span>{task.dueDate || 'Flexible'}</span>
                            <span aria-hidden="true">·</span>
                            <span className="capitalize">{task.priority} priority</span>
                          </div>
                          <p
                            className={`mt-1 text-sm font-medium ${
                              task.status === 'completed'
                                ? 'line-through text-slate-400 dark:text-slate-500'
                                : 'text-slate-900 dark:text-slate-100'
                            }`}
                          >
                            {task.title}
                          </p>
                          {task.notes && (
                            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">{task.notes}</p>
                          )}
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() => void handleCycleTaskStatus(task)}
                            className={`px-2.5 py-1 text-xs font-medium rounded-md cursor-pointer ${
                              task.status === 'completed'
                                ? 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300'
                                : task.status === 'in-progress'
                                  ? 'bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300'
                                  : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                            }`}
                          >
                            {task.status === 'todo'
                              ? 'To Do'
                              : task.status === 'in-progress'
                                ? 'In Progress'
                                : 'Completed'}
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleDeleteTask(task.id)}
                            aria-label={`Delete ${task.title}`}
                            className="p-1 text-slate-400 hover:text-red-600 cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </Surface>

              {/* AI Tools & Shared Study Materials */}
              <div className="lg:col-span-5 space-y-6">
                <Surface>
                  <SectionHeader
                    title="AI Chatbot, Study & PDF Tools"
                    subtitle="Jump back into your saved AI sessions and materials."
                  />
                  <div className="mt-4 space-y-4">
                    <div>
                      <div className="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-slate-400">
                        <span>Recent AI Chats ({chatSessions.length})</span>
                        <Link to={ROUTES.CHATBOT} className="text-blue-600 dark:text-blue-400 hover:underline">
                          Open Chatbot
                        </Link>
                      </div>
                      {chatSessions.length === 0 ? (
                        <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
                          No chat history yet. Start a conversation with CampusGenie.
                        </p>
                      ) : (
                        <ul className="mt-1.5 space-y-1.5">
                          {chatSessions.slice(0, 3).map((chat) => (
                            <li key={chat.id}>
                              <Link
                                to={`${ROUTES.CHATBOT}?session=${encodeURIComponent(chat.id)}`}
                                className="flex items-center justify-between gap-2 text-xs p-2 rounded-lg bg-slate-50 dark:bg-slate-950/60 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200"
                              >
                                <span className="truncate font-medium">{chat.title}</span>
                                <ArrowRight className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                              </Link>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>

                    <div className="pt-3 border-t border-slate-200 dark:border-slate-800">
                      <div className="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-slate-400">
                        <span>Saved Study Sets ({studySets.length})</span>
                        <Link to={ROUTES.STUDY_ASSISTANT} className="text-blue-600 dark:text-blue-400 hover:underline">
                          Study Assistant
                        </Link>
                      </div>
                      {studySets.length === 0 ? (
                        <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
                          Create flashcards, guides, or quizzes in Study Assistant.
                        </p>
                      ) : (
                        <ul className="mt-1.5 space-y-1">
                          {studySets.slice(0, 3).map((set) => (
                            <li key={set.id} className="text-xs text-slate-700 dark:text-slate-300 truncate">
                              {set.title} · {set.subject}
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>

                    <div className="pt-3 border-t border-slate-200 dark:border-slate-800">
                      <div className="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-slate-400">
                        <span>PDF Insights ({pdfAnalyses.length})</span>
                        <Link to={ROUTES.PDF_ANALYZER} className="text-blue-600 dark:text-blue-400 hover:underline">
                          PDF Analyzer
                        </Link>
                      </div>
                      {pdfAnalyses.length === 0 ? (
                        <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
                          Analyze syllabi or lecture slides with PDF Analyzer.
                        </p>
                      ) : (
                        <ul className="mt-1.5 space-y-1">
                          {pdfAnalyses.slice(0, 3).map((pdf) => (
                            <li key={pdf.id} className="text-xs text-slate-700 dark:text-slate-300 truncate">
                              {pdf.fileName} · {pdf.mode}
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  </div>
                </Surface>

                {/* Faculty Shared Materials */}
                <Surface>
                  <SectionHeader
                    title="Faculty Study Materials"
                    subtitle="Notes and course packets uploaded by faculty."
                  />
                  {resources.length === 0 ? (
                    <p className="mt-4 text-sm text-slate-500 dark:text-slate-400">
                      No faculty study materials published yet.
                    </p>
                  ) : (
                    <div className="mt-4 divide-y divide-slate-200 dark:divide-slate-800">
                      {resources.slice(0, 5).map((res) => (
                        <div key={res.id} className="py-3 space-y-1">
                          <p className="text-xs text-violet-700 dark:text-violet-400 font-medium">
                            {res.courseCode} · {res.department} · {res.authorName}
                          </p>
                          <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">{res.title}</p>
                          <p className="text-xs text-slate-600 dark:text-slate-300 line-clamp-3">{res.summary}</p>
                        </div>
                      ))}
                    </div>
                  )}
                </Surface>
              </div>
            </div>
          )}

          {/* OVERVIEW OR CAMPUS: Announcements + Events + Student-to-Faculty Queries */}
          {(activeTab === 'overview' || activeTab === 'campus') && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              {/* Campus Announcements */}
              <Surface className="lg:col-span-4">
                <SectionHeader
                  title="Campus Announcements"
                  subtitle="Latest published academic & facility updates."
                />
                {notices.length === 0 ? (
                  <p className="mt-4 text-sm text-slate-500 dark:text-slate-400">
                    No active campus announcements right now.
                  </p>
                ) : (
                  <div className="mt-4 divide-y divide-slate-200 dark:divide-slate-800">
                    {notices.slice(0, 5).map((n) => (
                      <div key={n.id} className="py-3 space-y-2">
                        <div className="space-y-1">
                          <p className="text-xs text-blue-600 dark:text-blue-400 font-medium">
                            {n.category} · {n.department} · {n.eventDate}
                          </p>
                          <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">{n.title}</p>
                          <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">{n.body}</p>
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

              {/* Upcoming Events & MongoDB Campus Directory */}
              <Surface className="lg:col-span-4">
                <SectionHeader
                  title="Campus Directory & Events"
                  subtitle="Facilities from campus_info and upcoming events."
                />
                {campusInfo.length === 0 && events.length === 0 ? (
                  <p className="mt-4 text-sm text-slate-500 dark:text-slate-400">
                    No campus facilities or upcoming events recorded yet.
                  </p>
                ) : (
                  <div className="mt-4 divide-y divide-slate-200 dark:divide-slate-800">
                    {campusInfo.map((info) => (
                      <div key={info.id} className="py-3 space-y-1">
                        <p className="text-xs font-mono text-emerald-700 dark:text-emerald-400">
                          {info.category} · {info.hours}
                        </p>
                        <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">{info.title}</p>
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          {info.location} · {info.contactEmail}
                        </p>
                        <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                          {info.summary}
                        </p>
                      </div>
                    ))}
                    {events.slice(0, 5).map((ev) => (
                      <div key={ev.id} className="py-3 space-y-1">
                        <p className="text-xs font-mono tabular-nums text-violet-700 dark:text-violet-400">
                          {ev.eventDate} · {ev.timeWindow || 'All Day'}
                        </p>
                        <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">{ev.title}</p>
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          {ev.location} · {ev.organizer}
                        </p>
                        <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                          {ev.description}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </Surface>

              {/* Ask Faculty Question */}
              <Surface className="lg:col-span-4">
                <SectionHeader
                  title="Faculty Query Desk"
                  subtitle="Send course questions directly to faculty."
                />
                <form onSubmit={handleSendQuery} className="mt-4 space-y-3 pb-4 border-b border-slate-200 dark:border-slate-800">
                  <TextField
                    id="q-subject"
                    label="Question Subject"
                    required
                    value={querySubject}
                    onChange={(e) => setQuerySubject(e.target.value)}
                    placeholder="Clarification on Lab 3 Submission"
                  />
                  <TextField
                    id="q-dept"
                    label="Department"
                    required
                    value={queryDept}
                    onChange={(e) => setQueryDept(e.target.value)}
                  />
                  <TextAreaField
                    id="q-message"
                    label="Details"
                    rows={2}
                    required
                    value={queryMessage}
                    onChange={(e) => setQueryMessage(e.target.value)}
                    placeholder="Ask your faculty member..."
                  />
                  <Button type="submit" variant="primary" size="sm" loading={sendingQuery} className="w-full">
                    <Send className="h-3.5 w-3.5" />
                    <span>Send Question to Faculty</span>
                  </Button>
                </form>

                {queries.length === 0 ? (
                  <p className="mt-4 text-xs text-slate-500 dark:text-slate-400">
                    No submitted faculty questions yet.
                  </p>
                ) : (
                  <div className="mt-4 space-y-3">
                    {queries.slice(0, 4).map((q) => (
                      <div key={q.id} className="p-3 rounded-lg bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 space-y-1.5">
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <span className="font-semibold text-slate-900 dark:text-slate-100 truncate">{q.subject}</span>
                          <span className="capitalize text-blue-600 dark:text-blue-400 shrink-0">{q.status}</span>
                        </div>
                        <p className="text-xs text-slate-600 dark:text-slate-300">{q.message}</p>
                        {q.facultyReply && (
                          <div className="pt-1.5 border-t border-slate-200 dark:border-slate-800 text-xs text-slate-700 dark:text-slate-200">
                            <span className="font-medium text-violet-700 dark:text-violet-400">
                              {q.repliedByName || 'Faculty'}:{' '}
                            </span>
                            {q.facultyReply}
                          </div>
                        )}
                        {q.status === 'answered' && (
                          <button
                            type="button"
                            onClick={() => void handleResolveQuery(q.id)}
                            className="text-xs font-medium text-emerald-700 dark:text-emerald-400 hover:underline cursor-pointer"
                          >
                            Mark Resolved
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </Surface>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
