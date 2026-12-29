import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { db } from '../config/firebase.ts';
import type {
  AcademicResource,
  AppSettings,
  AttendanceRecord,
  CampusDepartment,
  CampusEvent,
  CampusInfoCategory,
  CampusKnowledgeDocument,
  CampusNotice,
  ChatMessage,
  ChatSession,
  DayOfWeek,
  DocumentAccessScope,
  DocumentStorageProvider,
  EventCategory,
  EventStatus,
  ExamSchedule,
  NoticeCategory,
  PdfAnalysisMode,
  PdfAnalysisRecord,
  QueryStatus,
  ResourceType,
  StudentQuery,
  StudyMode,
  StudyPlannerTask,
  StudySetRecord,
  SupportedLanguage,
  SystemActivityLog,
  TaskPriority,
  TaskStatus,
  ThemeMode,
  TimetableEntry,
  TonePreference,
  TtsVoiceName,
  UserPrivateInfo,
  UserProfile,
  UserRole,
} from '../types/index.ts';
import { OperationType, handleFirestoreError } from '../utils/firestoreError.ts';
import {
  VALIDATION_LIMITS,
  sanitizeExternalUrl,
  sanitizePhotoUrl,
  sanitizeRoleForSelfAssign,
  sanitizeString,
} from '../utils/validation.ts';

function getTimeMillis(value: unknown): number {
  if (
    typeof value === 'object' &&
    value !== null &&
    'toMillis' in value &&
    typeof (value as { toMillis: () => number }).toMillis === 'function'
  ) {
    return (value as { toMillis: () => number }).toMillis();
  }
  return 0;
}

export async function getUserProfile(uid: string): Promise<UserProfile | null> {
  const path = `users/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'users', uid));
    if (!snap.exists()) return null;
    const raw = snap.data() as Partial<UserProfile> & { uid: string };
    return {
      uid: raw.uid,
      displayName: raw.displayName || 'Campus Member',
      role: raw.role || 'student',
      institution: raw.institution || 'CampusGenie University',
      department: raw.department || 'General Studies',
      photoUrl: raw.photoUrl || '',
      preferredTone: raw.preferredTone || 'academic',
      voiceName: raw.voiceName || 'Kore',
      theme: raw.theme || 'light',
      preferredLanguage: raw.preferredLanguage || 'en',
      createdAt: raw.createdAt,
      updatedAt: raw.updatedAt,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function getUserPrivateInfo(uid: string): Promise<UserPrivateInfo | null> {
  const path = `users/${uid}/private/profile`;
  try {
    const snap = await getDoc(doc(db, 'users', uid, 'private', 'profile'));
    if (!snap.exists()) return null;
    return snap.data() as UserPrivateInfo;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function createOrUpdateUserAccount(params: {
  uid: string;
  displayName: string;
  role: UserRole;
  institution?: string;
  department: string;
  photoUrl?: string;
  email: string;
  campusId: string;
  isBootstrappedAdmin?: boolean;
  preferredTone?: TonePreference;
  voiceName?: TtsVoiceName;
  theme?: ThemeMode;
  preferredLanguage?: SupportedLanguage;
}): Promise<UserProfile> {
  const profilePath = `users/${params.uid}`;
  const privatePath = `users/${params.uid}/private/profile`;
  const existing = await getUserProfile(params.uid);

  const safeRole: UserRole = params.isBootstrappedAdmin
    ? params.role
    : sanitizeRoleForSelfAssign(params.role);

  const safeDisplayName =
    sanitizeString(params.displayName || 'Campus Member', VALIDATION_LIMITS.DISPLAY_NAME_MAX) || 'Campus Member';
  const safeInstitution = sanitizeString(
    params.institution || existing?.institution || 'CampusGenie University',
    VALIDATION_LIMITS.INSTITUTION_MAX,
  );
  const safeDepartment = sanitizeString(params.department || 'General Studies', VALIDATION_LIMITS.DEPARTMENT_MAX);
  const safePhotoUrl = sanitizePhotoUrl(params.photoUrl ?? existing?.photoUrl ?? '');

  try {
    if (!existing) {
      await setDoc(doc(db, 'users', params.uid), {
        uid: params.uid,
        displayName: safeDisplayName,
        role: safeRole,
        institution: safeInstitution,
        department: safeDepartment,
        photoUrl: safePhotoUrl,
        preferredTone: params.preferredTone ?? 'academic',
        voiceName: params.voiceName ?? 'Kore',
        theme: params.theme ?? 'light',
        preferredLanguage: params.preferredLanguage ?? 'en',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(doc(db, 'users', params.uid), {
        displayName: safeDisplayName,
        institution: safeInstitution,
        department: safeDepartment,
        photoUrl: safePhotoUrl,
        preferredTone: params.preferredTone ?? existing.preferredTone,
        voiceName: params.voiceName ?? existing.voiceName,
        theme: params.theme ?? existing.theme,
        preferredLanguage: params.preferredLanguage ?? existing.preferredLanguage ?? 'en',
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, existing ? OperationType.UPDATE : OperationType.CREATE, profilePath);
  }

  try {
    await setDoc(doc(db, 'users', params.uid, 'private', 'profile'), {
      uid: params.uid,
      email: sanitizeString(params.email, VALIDATION_LIMITS.EMAIL_MAX),
      campusId: sanitizeString(params.campusId, VALIDATION_LIMITS.CAMPUS_ID_MAX),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, privatePath);
  }

  return (await getUserProfile(params.uid)) as UserProfile;
}

export async function updateUserPreferences(
  uid: string,
  updates: Partial<
    Pick<
      UserProfile,
      'displayName' | 'institution' | 'department' | 'photoUrl' | 'preferredTone' | 'voiceName' | 'theme' | 'preferredLanguage'
    >
  >,
): Promise<void> {
  const path = `users/${uid}`;
  try {
    const payload: Record<string, unknown> = {
      updatedAt: serverTimestamp(),
    };
    if (updates.displayName !== undefined) {
      payload.displayName = sanitizeString(updates.displayName, VALIDATION_LIMITS.DISPLAY_NAME_MAX) || 'Campus Member';
    }
    if (updates.institution !== undefined) {
      payload.institution = sanitizeString(updates.institution, VALIDATION_LIMITS.INSTITUTION_MAX);
    }
    if (updates.department !== undefined) {
      payload.department = sanitizeString(updates.department, VALIDATION_LIMITS.DEPARTMENT_MAX);
    }
    if (updates.photoUrl !== undefined) {
      payload.photoUrl = sanitizePhotoUrl(updates.photoUrl);
    }
    if (updates.preferredTone !== undefined) payload.preferredTone = updates.preferredTone;
    if (updates.voiceName !== undefined) payload.voiceName = updates.voiceName;
    if (updates.theme !== undefined) payload.theme = updates.theme;
    if (updates.preferredLanguage !== undefined) payload.preferredLanguage = updates.preferredLanguage;

    await updateDoc(doc(db, 'users', uid), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function listAllUsers(): Promise<UserProfile[]> {
  const path = 'users';
  try {
    const q = query(collection(db, 'users'), limit(100));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as UserProfile);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function assignUserRole(params: {
  targetUid: string;
  newRole: UserRole;
  grantedByUid: string;
}): Promise<void> {
  const userPath = `users/${params.targetUid}`;
  const adminPath = `admins/${params.targetUid}`;
  try {
    await updateDoc(doc(db, 'users', params.targetUid), {
      role: params.newRole,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, userPath);
  }

  try {
    if (params.newRole === 'admin') {
      await setDoc(doc(db, 'admins', params.targetUid), {
        uid: params.targetUid,
        grantedBy: params.grantedByUid,
        createdAt: serverTimestamp(),
      });
    } else if (params.targetUid !== params.grantedByUid) {
      const existingAdmin = await getDoc(doc(db, 'admins', params.targetUid));
      if (existingAdmin.exists()) {
        await deleteDoc(doc(db, 'admins', params.targetUid));
      }
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, adminPath);
  }
}

export async function adminUpdateUserDepartment(targetUid: string, department: string): Promise<void> {
  const path = `users/${targetUid}`;
  try {
    await updateDoc(doc(db, 'users', targetUid), {
      department: sanitizeString(department, VALIDATION_LIMITS.DEPARTMENT_MAX) || 'General Studies',
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function listChatSessions(uid: string): Promise<ChatSession[]> {
  const path = `users/${uid}/chatSessions`;
  try {
    const q = query(collection(db, 'users', uid, 'chatSessions'), where('userId', '==', uid), limit(25));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<ChatSession, 'id'>) }))
      .sort((a, b) => getTimeMillis(b.updatedAt) - getTimeMillis(a.updatedAt));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function createChatSession(uid: string, title: string, roleContext: UserRole): Promise<string> {
  const path = `users/${uid}/chatSessions`;
  try {
    const docRef = await addDoc(collection(db, 'users', uid, 'chatSessions'), {
      userId: uid,
      title: sanitizeString(title, VALIDATION_LIMITS.CHAT_TITLE_MAX) || 'New Campus Chat',
      roleContext,
      lastMessagePreview: 'Conversation started',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return docRef.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function listChatMessages(uid: string, sessionId: string): Promise<ChatMessage[]> {
  const path = `users/${uid}/chatSessions/${sessionId}/messages`;
  try {
    const q = query(
      collection(db, 'users', uid, 'chatSessions', sessionId, 'messages'),
      where('userId', '==', uid),
      limit(60),
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<ChatMessage, 'id'>) }))
      .sort((a, b) => getTimeMillis(a.createdAt) - getTimeMillis(b.createdAt));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveChatMessage(params: {
  uid: string;
  sessionId: string;
  sender: 'user' | 'assistant';
  text: string;
  roleContext: UserRole;
  sessionTitle?: string;
}): Promise<void> {
  const msgPath = `users/${params.uid}/chatSessions/${params.sessionId}/messages`;
  const sessionPath = `users/${params.uid}/chatSessions/${params.sessionId}`;
  const cleanText = sanitizeString(params.text, VALIDATION_LIMITS.CHAT_MESSAGE_MAX);
  if (!cleanText) return;

  try {
    await addDoc(collection(db, 'users', params.uid, 'chatSessions', params.sessionId, 'messages'), {
      userId: params.uid,
      sender: params.sender,
      text: cleanText,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, msgPath);
  }

  try {
    const sessionUpdate: Record<string, unknown> = {
      roleContext: params.roleContext,
      lastMessagePreview: sanitizeString(cleanText.replace(/\s+/g, ' '), VALIDATION_LIMITS.CHAT_PREVIEW_MAX),
      updatedAt: serverTimestamp(),
    };
    if (params.sessionTitle) {
      sessionUpdate.title = sanitizeString(params.sessionTitle, VALIDATION_LIMITS.CHAT_TITLE_MAX);
    }
    await updateDoc(doc(db, 'users', params.uid, 'chatSessions', params.sessionId), sessionUpdate);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, sessionPath);
  }
}

export async function saveStudySet(params: {
  uid: string;
  title: string;
  subject: string;
  mode: StudyMode;
  summary: string;
}): Promise<string> {
  const path = `users/${params.uid}/studySets`;
  try {
    const ref = await addDoc(collection(db, 'users', params.uid, 'studySets'), {
      userId: params.uid,
      title: sanitizeString(params.title, VALIDATION_LIMITS.STUDY_TITLE_MAX) || 'Study Set',
      subject: sanitizeString(params.subject, VALIDATION_LIMITS.STUDY_SUBJECT_MAX) || 'General',
      mode: params.mode,
      summary: sanitizeString(params.summary, VALIDATION_LIMITS.STUDY_SUMMARY_MAX),
      createdAt: serverTimestamp(),
    });
    return ref.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function listStudySets(uid: string): Promise<StudySetRecord[]> {
  const path = `users/${uid}/studySets`;
  try {
    const q = query(collection(db, 'users', uid, 'studySets'), where('userId', '==', uid), limit(20));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<StudySetRecord, 'id'>) }))
      .sort((a, b) => getTimeMillis(b.createdAt) - getTimeMillis(a.createdAt));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function deleteStudySet(uid: string, setId: string): Promise<void> {
  const path = `users/${uid}/studySets/${setId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'studySets', setId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function savePdfAnalysis(params: {
  uid: string;
  fileName: string;
  mode: PdfAnalysisMode;
  resultText: string;
}): Promise<string> {
  const path = `users/${params.uid}/pdfAnalyses`;
  try {
    const ref = await addDoc(collection(db, 'users', params.uid, 'pdfAnalyses'), {
      userId: params.uid,
      fileName: sanitizeString(params.fileName, VALIDATION_LIMITS.PDF_FILENAME_MAX) || 'document.pdf',
      mode: params.mode,
      resultText: sanitizeString(params.resultText, VALIDATION_LIMITS.PDF_RESULT_MAX),
      createdAt: serverTimestamp(),
    });
    return ref.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function listPdfAnalyses(uid: string): Promise<PdfAnalysisRecord[]> {
  const path = `users/${uid}/pdfAnalyses`;
  try {
    const q = query(collection(db, 'users', uid, 'pdfAnalyses'), where('userId', '==', uid), limit(20));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<PdfAnalysisRecord, 'id'>) }))
      .sort((a, b) => getTimeMillis(b.createdAt) - getTimeMillis(a.createdAt));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

// --- Student Timetable ---
export async function listTimetableEntries(uid: string): Promise<TimetableEntry[]> {
  const path = `users/${uid}/timetable`;
  try {
    const q = query(collection(db, 'users', uid, 'timetable'), where('userId', '==', uid), limit(40));
    const snap = await getDocs(q);
    const dayOrder: Record<DayOfWeek, number> = { Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<TimetableEntry, 'id'>) }))
      .sort((a, b) => (dayOrder[a.dayOfWeek] - dayOrder[b.dayOfWeek]) || a.startTime.localeCompare(b.startTime));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function createTimetableEntry(params: {
  uid: string;
  courseCode: string;
  courseTitle: string;
  dayOfWeek: DayOfWeek;
  startTime: string;
  endTime: string;
  room: string;
  instructor: string;
}): Promise<string> {
  const path = `users/${params.uid}/timetable`;
  try {
    const ref = await addDoc(collection(db, 'users', params.uid, 'timetable'), {
      userId: params.uid,
      courseCode: sanitizeString(params.courseCode, VALIDATION_LIMITS.COURSE_CODE_MAX),
      courseTitle: sanitizeString(params.courseTitle, VALIDATION_LIMITS.COURSE_TITLE_MAX),
      dayOfWeek: params.dayOfWeek,
      startTime: sanitizeString(params.startTime, VALIDATION_LIMITS.TIME_STR_MAX),
      endTime: sanitizeString(params.endTime, VALIDATION_LIMITS.TIME_STR_MAX),
      room: sanitizeString(params.room, VALIDATION_LIMITS.ROOM_MAX),
      instructor: sanitizeString(params.instructor, VALIDATION_LIMITS.DISPLAY_NAME_MAX),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return ref.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteTimetableEntry(uid: string, entryId: string): Promise<void> {
  const path = `users/${uid}/timetable/${entryId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'timetable', entryId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// --- Student Attendance ---
export async function listAttendanceRecords(uid: string): Promise<AttendanceRecord[]> {
  const path = `users/${uid}/attendance`;
  try {
    const q = query(collection(db, 'users', uid, 'attendance'), where('userId', '==', uid), limit(30));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<AttendanceRecord, 'id'>) }))
      .sort((a, b) => a.courseCode.localeCompare(b.courseCode));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function createAttendanceRecord(params: {
  uid: string;
  courseCode: string;
  courseTitle: string;
  attendedClasses: number;
  totalClasses: number;
}): Promise<string> {
  const path = `users/${params.uid}/attendance`;
  const total = Math.max(0, Math.min(500, Math.round(params.totalClasses)));
  const attended = Math.max(0, Math.min(total, Math.round(params.attendedClasses)));
  try {
    const ref = await addDoc(collection(db, 'users', params.uid, 'attendance'), {
      userId: params.uid,
      courseCode: sanitizeString(params.courseCode, VALIDATION_LIMITS.COURSE_CODE_MAX),
      courseTitle: sanitizeString(params.courseTitle, VALIDATION_LIMITS.COURSE_TITLE_MAX),
      attendedClasses: attended,
      totalClasses: total,
      updatedAt: serverTimestamp(),
    });
    return ref.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateAttendanceRecord(params: {
  uid: string;
  recordId: string;
  courseCode: string;
  courseTitle: string;
  attendedClasses: number;
  totalClasses: number;
}): Promise<void> {
  const path = `users/${params.uid}/attendance/${params.recordId}`;
  const total = Math.max(0, Math.min(500, Math.round(params.totalClasses)));
  const attended = Math.max(0, Math.min(total, Math.round(params.attendedClasses)));
  try {
    await updateDoc(doc(db, 'users', params.uid, 'attendance', params.recordId), {
      courseCode: sanitizeString(params.courseCode, VALIDATION_LIMITS.COURSE_CODE_MAX),
      courseTitle: sanitizeString(params.courseTitle, VALIDATION_LIMITS.COURSE_TITLE_MAX),
      attendedClasses: attended,
      totalClasses: total,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteAttendanceRecord(uid: string, recordId: string): Promise<void> {
  const path = `users/${uid}/attendance/${recordId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'attendance', recordId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// --- Student Study Planner ---
export async function listStudyPlannerTasks(uid: string): Promise<StudyPlannerTask[]> {
  const path = `users/${uid}/studyPlanner`;
  try {
    const q = query(collection(db, 'users', uid, 'studyPlanner'), where('userId', '==', uid), limit(50));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<StudyPlannerTask, 'id'>) }))
      .sort((a, b) => getTimeMillis(b.createdAt) - getTimeMillis(a.createdAt));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function createStudyPlannerTask(params: {
  uid: string;
  title: string;
  subject: string;
  dueDate: string;
  priority: TaskPriority;
  notes?: string;
}): Promise<string> {
  const path = `users/${params.uid}/studyPlanner`;
  try {
    const ref = await addDoc(collection(db, 'users', params.uid, 'studyPlanner'), {
      userId: params.uid,
      title: sanitizeString(params.title, VALIDATION_LIMITS.PLANNER_TITLE_MAX),
      subject: sanitizeString(params.subject, VALIDATION_LIMITS.STUDY_SUBJECT_MAX) || 'General',
      dueDate: sanitizeString(params.dueDate, VALIDATION_LIMITS.NOTICE_DATE_MAX),
      priority: params.priority,
      status: 'todo' as TaskStatus,
      notes: sanitizeString(params.notes || '', VALIDATION_LIMITS.PLANNER_NOTES_MAX),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return ref.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateStudyPlannerTaskStatus(params: {
  uid: string;
  taskId: string;
  status: TaskStatus;
}): Promise<void> {
  const path = `users/${params.uid}/studyPlanner/${params.taskId}`;
  try {
    await updateDoc(doc(db, 'users', params.uid, 'studyPlanner', params.taskId), {
      status: params.status,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteStudyPlannerTask(uid: string, taskId: string): Promise<void> {
  const path = `users/${uid}/studyPlanner/${taskId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'studyPlanner', taskId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// --- Campus Notices (Faculty & Admin) ---
export async function listPublishedNotices(): Promise<CampusNotice[]> {
  const path = 'campusNotices';
  try {
    const q = query(collection(db, 'campusNotices'), where('isPublished', '==', true), limit(30));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<CampusNotice, 'id'>) }))
      .sort((a, b) => getTimeMillis(b.createdAt) - getTimeMillis(a.createdAt));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function listAuthorNotices(authorId: string): Promise<CampusNotice[]> {
  const path = 'campusNotices';
  try {
    const q = query(collection(db, 'campusNotices'), where('authorId', '==', authorId), limit(30));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<CampusNotice, 'id'>) }))
      .sort((a, b) => getTimeMillis(b.createdAt) - getTimeMillis(a.createdAt));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function listAllNoticesForAdmin(): Promise<CampusNotice[]> {
  const path = 'campusNotices';
  try {
    const q = query(collection(db, 'campusNotices'), limit(50));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<CampusNotice, 'id'>) }))
      .sort((a, b) => getTimeMillis(b.createdAt) - getTimeMillis(a.createdAt));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function publishCampusNotice(params: {
  authorId: string;
  title: string;
  category: NoticeCategory;
  department: string;
  body: string;
  location: string;
  eventDate: string;
}): Promise<string> {
  const path = 'campusNotices';
  try {
    const ref = await addDoc(collection(db, 'campusNotices'), {
      title: sanitizeString(params.title, VALIDATION_LIMITS.NOTICE_TITLE_MAX),
      category: params.category,
      department: sanitizeString(params.department, VALIDATION_LIMITS.DEPARTMENT_MAX),
      body: sanitizeString(params.body, VALIDATION_LIMITS.NOTICE_BODY_MAX),
      location: sanitizeString(params.location, VALIDATION_LIMITS.NOTICE_LOCATION_MAX),
      eventDate: sanitizeString(params.eventDate, VALIDATION_LIMITS.NOTICE_DATE_MAX),
      authorId: params.authorId,
      isPublished: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return ref.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateNoticePublishedState(noticeId: string, isPublished: boolean): Promise<void> {
  const path = `campusNotices/${noticeId}`;
  try {
    await updateDoc(doc(db, 'campusNotices', noticeId), {
      isPublished,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteCampusNotice(noticeId: string): Promise<void> {
  const path = `campusNotices/${noticeId}`;
  try {
    await deleteDoc(doc(db, 'campusNotices', noticeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// --- Campus Events (Admin manages, Students & Faculty view) ---
export async function listUpcomingCampusEvents(): Promise<CampusEvent[]> {
  const path = 'campusEvents';
  try {
    const q = query(collection(db, 'campusEvents'), where('status', 'in', ['upcoming', 'ongoing']), limit(30));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<CampusEvent, 'id'>) }))
      .sort((a, b) => getTimeMillis(b.createdAt) - getTimeMillis(a.createdAt));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function listAllCampusEvents(): Promise<CampusEvent[]> {
  const path = 'campusEvents';
  try {
    const q = query(collection(db, 'campusEvents'), limit(50));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<CampusEvent, 'id'>) }))
      .sort((a, b) => getTimeMillis(b.createdAt) - getTimeMillis(a.createdAt));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function createCampusEvent(params: {
  authorId: string;
  title: string;
  department: string;
  category: EventCategory;
  eventDate: string;
  timeWindow: string;
  location: string;
  organizer: string;
  description: string;
  status?: EventStatus;
}): Promise<string> {
  const path = 'campusEvents';
  try {
    const ref = await addDoc(collection(db, 'campusEvents'), {
      title: sanitizeString(params.title, VALIDATION_LIMITS.NOTICE_TITLE_MAX),
      department: sanitizeString(params.department, VALIDATION_LIMITS.DEPARTMENT_MAX),
      category: params.category,
      eventDate: sanitizeString(params.eventDate, VALIDATION_LIMITS.NOTICE_DATE_MAX),
      timeWindow: sanitizeString(params.timeWindow, VALIDATION_LIMITS.TIME_WINDOW_MAX),
      location: sanitizeString(params.location, VALIDATION_LIMITS.EVENT_LOCATION_MAX),
      organizer: sanitizeString(params.organizer, VALIDATION_LIMITS.DISPLAY_NAME_MAX),
      description: sanitizeString(params.description, VALIDATION_LIMITS.EVENT_DESC_MAX),
      status: params.status ?? 'upcoming',
      authorId: params.authorId,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return ref.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateCampusEventStatus(eventId: string, status: EventStatus): Promise<void> {
  const path = `campusEvents/${eventId}`;
  try {
    await updateDoc(doc(db, 'campusEvents', eventId), {
      status,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteCampusEvent(eventId: string): Promise<void> {
  const path = `campusEvents/${eventId}`;
  try {
    await deleteDoc(doc(db, 'campusEvents', eventId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// --- Examination Updates ---
export async function listPublishedExams(): Promise<ExamSchedule[]> {
  const path = 'exams';
  try {
    const q = query(collection(db, 'exams'), where('isPublished', '==', true), limit(40));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<ExamSchedule, 'id'>) }))
      .sort((a, b) => a.examDate.localeCompare(b.examDate));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function listAuthorExams(authorId: string): Promise<ExamSchedule[]> {
  const path = 'exams';
  try {
    const q = query(collection(db, 'exams'), where('authorId', '==', authorId), limit(40));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<ExamSchedule, 'id'>) }))
      .sort((a, b) => getTimeMillis(b.createdAt) - getTimeMillis(a.createdAt));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function createExamSchedule(params: {
  authorId: string;
  authorName: string;
  courseCode: string;
  courseTitle: string;
  department: string;
  examDate: string;
  timeWindow: string;
  room: string;
  instructions: string;
}): Promise<string> {
  const path = 'exams';
  try {
    const ref = await addDoc(collection(db, 'exams'), {
      courseCode: sanitizeString(params.courseCode, VALIDATION_LIMITS.COURSE_CODE_MAX),
      courseTitle: sanitizeString(params.courseTitle, VALIDATION_LIMITS.COURSE_TITLE_MAX),
      department: sanitizeString(params.department, VALIDATION_LIMITS.DEPARTMENT_MAX),
      examDate: sanitizeString(params.examDate, VALIDATION_LIMITS.NOTICE_DATE_MAX),
      timeWindow: sanitizeString(params.timeWindow, VALIDATION_LIMITS.TIME_WINDOW_MAX),
      room: sanitizeString(params.room, VALIDATION_LIMITS.EXAM_ROOM_MAX),
      instructions: sanitizeString(params.instructions, VALIDATION_LIMITS.EXAM_INSTRUCTIONS_MAX),
      authorId: params.authorId,
      authorName: sanitizeString(params.authorName, VALIDATION_LIMITS.DISPLAY_NAME_MAX) || 'Faculty',
      isPublished: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return ref.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteExamSchedule(examId: string): Promise<void> {
  const path = `exams/${examId}`;
  try {
    await deleteDoc(doc(db, 'exams', examId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// --- Academic Study Materials, Notes & PDFs ---
export async function listPublishedResources(): Promise<AcademicResource[]> {
  const path = 'academicResources';
  try {
    const q = query(collection(db, 'academicResources'), where('isPublished', '==', true), limit(50));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<AcademicResource, 'id'>) }))
      .sort((a, b) => getTimeMillis(b.createdAt) - getTimeMillis(a.createdAt));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function listAuthorResources(authorId: string): Promise<AcademicResource[]> {
  const path = 'academicResources';
  try {
    const q = query(collection(db, 'academicResources'), where('authorId', '==', authorId), limit(50));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<AcademicResource, 'id'>) }))
      .sort((a, b) => getTimeMillis(b.createdAt) - getTimeMillis(a.createdAt));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function listAllResourcesForAdmin(): Promise<AcademicResource[]> {
  const path = 'academicResources';
  try {
    const q = query(collection(db, 'academicResources'), limit(60));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<AcademicResource, 'id'>) }))
      .sort((a, b) => getTimeMillis(b.createdAt) - getTimeMillis(a.createdAt));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function createAcademicResource(params: {
  authorId: string;
  authorName: string;
  title: string;
  courseCode: string;
  department: string;
  resourceType: ResourceType;
  fileName: string;
  summary: string;
  externalUrl: string;
}): Promise<string> {
  const path = 'academicResources';
  try {
    const ref = await addDoc(collection(db, 'academicResources'), {
      title: sanitizeString(params.title, VALIDATION_LIMITS.NOTICE_TITLE_MAX),
      courseCode: sanitizeString(params.courseCode, VALIDATION_LIMITS.COURSE_CODE_MAX),
      department: sanitizeString(params.department, VALIDATION_LIMITS.DEPARTMENT_MAX),
      resourceType: params.resourceType,
      fileName: sanitizeString(params.fileName, VALIDATION_LIMITS.PDF_FILENAME_MAX),
      summary: sanitizeString(params.summary, VALIDATION_LIMITS.RESOURCE_SUMMARY_MAX),
      externalUrl: sanitizeExternalUrl(params.externalUrl),
      authorId: params.authorId,
      authorName: sanitizeString(params.authorName, VALIDATION_LIMITS.DISPLAY_NAME_MAX) || 'Faculty',
      isPublished: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return ref.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateAcademicResourceStatus(resourceId: string, isPublished: boolean): Promise<void> {
  const path = `academicResources/${resourceId}`;
  try {
    await updateDoc(doc(db, 'academicResources', resourceId), {
      isPublished,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteAcademicResource(resourceId: string): Promise<void> {
  const path = `academicResources/${resourceId}`;
  try {
    await deleteDoc(doc(db, 'academicResources', resourceId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// --- Student Queries & Faculty Communication ---
export async function listStudentQueriesForStudent(studentId: string): Promise<StudentQuery[]> {
  const path = 'studentQueries';
  try {
    const q = query(collection(db, 'studentQueries'), where('studentId', '==', studentId), limit(30));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<StudentQuery, 'id'>) }))
      .sort((a, b) => getTimeMillis(b.createdAt) - getTimeMillis(a.createdAt));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function listStudentQueriesForFaculty(): Promise<StudentQuery[]> {
  const path = 'studentQueries';
  try {
    const q = query(collection(db, 'studentQueries'), limit(50));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<StudentQuery, 'id'>) }))
      .sort((a, b) => getTimeMillis(b.createdAt) - getTimeMillis(a.createdAt));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function createStudentQuery(params: {
  studentId: string;
  studentName: string;
  department: string;
  subject: string;
  message: string;
}): Promise<string> {
  const path = 'studentQueries';
  try {
    const ref = await addDoc(collection(db, 'studentQueries'), {
      studentId: params.studentId,
      studentName: sanitizeString(params.studentName, VALIDATION_LIMITS.DISPLAY_NAME_MAX) || 'Student',
      department: sanitizeString(params.department, VALIDATION_LIMITS.DEPARTMENT_MAX),
      subject: sanitizeString(params.subject, VALIDATION_LIMITS.QUERY_SUBJECT_MAX),
      message: sanitizeString(params.message, VALIDATION_LIMITS.QUERY_MESSAGE_MAX),
      status: 'open' as QueryStatus,
      facultyReply: '',
      repliedById: '',
      repliedByName: '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return ref.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function replyToStudentQuery(params: {
  queryId: string;
  facultyId: string;
  facultyName: string;
  reply: string;
  status: QueryStatus;
}): Promise<void> {
  const path = `studentQueries/${params.queryId}`;
  try {
    await updateDoc(doc(db, 'studentQueries', params.queryId), {
      facultyReply: sanitizeString(params.reply, VALIDATION_LIMITS.QUERY_MESSAGE_MAX),
      repliedById: params.facultyId,
      repliedByName: sanitizeString(params.facultyName, VALIDATION_LIMITS.DISPLAY_NAME_MAX) || 'Faculty',
      status: params.status,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function resolveStudentQueryByStudent(queryId: string): Promise<void> {
  const path = `studentQueries/${queryId}`;
  try {
    await updateDoc(doc(db, 'studentQueries', queryId), {
      status: 'resolved' as QueryStatus,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

// --- Campus Departments (Admin manages) ---
export async function listDepartments(): Promise<CampusDepartment[]> {
  const path = 'departments';
  try {
    const q = query(collection(db, 'departments'), limit(40));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<CampusDepartment, 'id'>) }))
      .sort((a, b) => a.name.localeCompare(b.name));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function createDepartment(params: {
  name: string;
  code: string;
  headName: string;
  officeLocation: string;
  contactDesk: string;
  description: string;
}): Promise<string> {
  const path = 'departments';
  try {
    const ref = await addDoc(collection(db, 'departments'), {
      name: sanitizeString(params.name, VALIDATION_LIMITS.DEPT_NAME_MAX),
      code: sanitizeString(params.code, VALIDATION_LIMITS.DEPT_CODE_MAX),
      headName: sanitizeString(params.headName, VALIDATION_LIMITS.DISPLAY_NAME_MAX),
      officeLocation: sanitizeString(params.officeLocation, VALIDATION_LIMITS.NOTICE_LOCATION_MAX),
      contactDesk: sanitizeString(params.contactDesk, VALIDATION_LIMITS.DEPT_CONTACT_MAX),
      description: sanitizeString(params.description, VALIDATION_LIMITS.DEPT_DESC_MAX),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return ref.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteDepartment(deptId: string): Promise<void> {
  const path = `departments/${deptId}`;
  try {
    await deleteDoc(doc(db, 'departments', deptId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// --- System Activity Log ---
export async function logSystemActivity(params: {
  actorId: string;
  actorName: string;
  actorRole: UserRole;
  action: string;
  targetType: string;
  details: string;
}): Promise<void> {
  try {
    await addDoc(collection(db, 'systemActivity'), {
      actorId: params.actorId,
      actorName: sanitizeString(params.actorName, VALIDATION_LIMITS.DISPLAY_NAME_MAX) || 'Campus User',
      actorRole: params.actorRole,
      action: sanitizeString(params.action, VALIDATION_LIMITS.ACTIVITY_ACTION_MAX),
      targetType: sanitizeString(params.targetType, VALIDATION_LIMITS.ACTIVITY_TARGET_MAX),
      details: sanitizeString(params.details, VALIDATION_LIMITS.ACTIVITY_DETAILS_MAX),
      createdAt: serverTimestamp(),
    });
  } catch {
    // Non-blocking audit trail write
  }
}

export async function listSystemActivity(): Promise<SystemActivityLog[]> {
  const path = 'systemActivity';
  try {
    const q = query(collection(db, 'systemActivity'), limit(50));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<SystemActivityLog, 'id'>) }))
      .sort((a, b) => getTimeMillis(b.createdAt) - getTimeMillis(a.createdAt));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

// --- Global App Settings (Admin manages) ---
export async function getGlobalAppSettings(): Promise<AppSettings | null> {
  const path = 'appSettings/global';
  try {
    const snap = await getDoc(doc(db, 'appSettings', 'global'));
    if (!snap.exists()) return null;
    return snap.data() as AppSettings;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function saveGlobalAppSettings(params: {
  institutionName: string;
  academicTerm: string;
  allowStudentRegistration: boolean;
  defaultAiTone: TonePreference;
  campusBannerMessage: string;
  updatedBy: string;
}): Promise<void> {
  const path = 'appSettings/global';
  try {
    await setDoc(doc(db, 'appSettings', 'global'), {
      institutionName: sanitizeString(params.institutionName, VALIDATION_LIMITS.INSTITUTION_MAX) || 'CampusGenie University',
      academicTerm: sanitizeString(params.academicTerm, VALIDATION_LIMITS.SETTINGS_TERM_MAX) || 'Current Term',
      allowStudentRegistration: params.allowStudentRegistration,
      defaultAiTone: params.defaultAiTone,
      campusBannerMessage: sanitizeString(params.campusBannerMessage, VALIDATION_LIMITS.SETTINGS_BANNER_MAX),
      updatedBy: params.updatedBy,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

// --- Approved Campus Knowledge Documents (Stage 6 RAG) ---
export async function listAccessibleCampusDocuments(params: {
  role?: UserRole | null;
  uid?: string | null;
  emailVerified?: boolean;
}): Promise<CampusKnowledgeDocument[]> {
  const path = 'campusDocuments';
  try {
    if (params.uid && params.emailVerified && params.role === 'admin') {
      const q = query(collection(db, 'campusDocuments'), limit(80));
      const snap = await getDocs(q);
      return snap.docs
        .map((d) => ({ id: d.id, ...(d.data() as Omit<CampusKnowledgeDocument, 'id'>) }))
        .sort((a, b) => getTimeMillis(b.updatedAt) - getTimeMillis(a.updatedAt));
    }

    if (params.uid && params.emailVerified && params.role === 'faculty') {
      const approvedQ = query(
        collection(db, 'campusDocuments'),
        where('isApproved', '==', true),
        where('accessScope', 'in', ['public', 'student', 'faculty']),
        limit(60),
      );
      const ownQ = query(
        collection(db, 'campusDocuments'),
        where('uploadedBy', '==', params.uid),
        limit(30),
      );
      const [approvedSnap, ownSnap] = await Promise.all([getDocs(approvedQ), getDocs(ownQ)]);
      const merged = new Map<string, CampusKnowledgeDocument>();
      for (const d of [...approvedSnap.docs, ...ownSnap.docs]) {
        merged.set(d.id, { id: d.id, ...(d.data() as Omit<CampusKnowledgeDocument, 'id'>) });
      }
      return Array.from(merged.values()).sort(
        (a, b) => getTimeMillis(b.updatedAt) - getTimeMillis(a.updatedAt),
      );
    }

    if (params.uid && params.emailVerified) {
      const q = query(
        collection(db, 'campusDocuments'),
        where('isApproved', '==', true),
        where('accessScope', 'in', ['public', 'student']),
        limit(60),
      );
      const snap = await getDocs(q);
      return snap.docs
        .map((d) => ({ id: d.id, ...(d.data() as Omit<CampusKnowledgeDocument, 'id'>) }))
        .sort((a, b) => getTimeMillis(b.updatedAt) - getTimeMillis(a.updatedAt));
    }

    const publicQ = query(
      collection(db, 'campusDocuments'),
      where('isApproved', '==', true),
      where('accessScope', '==', 'public'),
      limit(40),
    );
    const snap = await getDocs(publicQ);
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<CampusKnowledgeDocument, 'id'>) }))
      .sort((a, b) => getTimeMillis(b.updatedAt) - getTimeMillis(a.updatedAt));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function createCampusKnowledgeDocument(params: {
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
}): Promise<string> {
  const path = 'campusDocuments';
  try {
    const safePageCount = Math.max(
      1,
      Math.min(VALIDATION_LIMITS.DOC_PAGE_COUNT_MAX, Math.round(params.pageCount || 1)),
    );
    const ref = await addDoc(collection(db, 'campusDocuments'), {
      title: sanitizeString(params.title, VALIDATION_LIMITS.DOC_TITLE_MAX),
      category: params.category,
      department: sanitizeString(params.department, VALIDATION_LIMITS.DEPARTMENT_MAX) || 'Campus Administration',
      sourceFileName: sanitizeString(params.sourceFileName, VALIDATION_LIMITS.PDF_FILENAME_MAX) || 'Campus_Document.txt',
      storageProvider: params.storageProvider,
      storageUri: sanitizeExternalUrl(params.storageUri),
      pageCount: safePageCount,
      accessScope: params.accessScope,
      summary: sanitizeString(params.summary, VALIDATION_LIMITS.DOC_SUMMARY_MAX),
      content: sanitizeString(params.content, VALIDATION_LIMITS.DOC_CONTENT_MAX),
      uploadedBy: params.uploadedBy,
      uploadedByName: sanitizeString(params.uploadedByName, VALIDATION_LIMITS.DISPLAY_NAME_MAX) || 'Campus Staff',
      isApproved: Boolean(params.isApproved),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return ref.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateCampusKnowledgeDocumentApproval(
  docId: string,
  isApproved: boolean,
): Promise<void> {
  const path = `campusDocuments/${docId}`;
  try {
    await updateDoc(doc(db, 'campusDocuments', docId), {
      isApproved,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteCampusKnowledgeDocument(docId: string): Promise<void> {
  const path = `campusDocuments/${docId}`;
  try {
    await deleteDoc(doc(db, 'campusDocuments', docId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

