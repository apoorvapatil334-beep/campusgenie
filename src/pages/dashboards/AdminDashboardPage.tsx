import {
  Activity,
  Building2,
  Calendar,
  CheckCircle2,
  Database,
  Eye,
  EyeOff,
  FileText,
  Megaphone,
  RefreshCw,
  Settings,
  SlidersHorizontal,
  Trash2,
  Users,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { DatabaseServicesSection } from '../../components/admin/DatabaseServicesSection.tsx';
import { Button } from '../../components/ui/Button.tsx';
import { SelectField, TextAreaField, TextField } from '../../components/ui/FormFields.tsx';
import { SectionHeader, Surface } from '../../components/ui/Surface.tsx';
import { TranslateBlockButton } from '../../components/ui/TranslateBlockButton.tsx';
import { useAuth } from '../../hooks/useAuth.tsx';
import { fetchDashboardRuntime, type DashboardRuntimeInfo } from '../../services/aiService.ts';
import { MongoStatusBanner } from '../../components/ui/MongoStatusBanner.tsx';
import {
  createMongoNotice,
  fetchAdminMongoSummary,
  fetchMongoCampusInfo,
  fetchMongoNotices,
  fetchMongoTimetable,
} from '../../services/mongoService.ts';
import {
  adminUpdateUserDepartment,
  assignUserRole,
  createCampusEvent,
  createDepartment,
  deleteAcademicResource,
  deleteCampusEvent,
  deleteCampusNotice,
  deleteDepartment,
  getGlobalAppSettings,
  listAllCampusEvents,
  listAllNoticesForAdmin,
  listAllResourcesForAdmin,
  listAllUsers,
  listDepartments,
  listSystemActivity,
  logSystemActivity,
  publishCampusNotice,
  saveGlobalAppSettings,
  updateAcademicResourceStatus,
  updateCampusEventStatus,
  updateNoticePublishedState,
} from '../../services/firestoreService.ts';
import type {
  AcademicResource,
  CampusDepartment,
  CampusEvent,
  CampusNotice,
  EventCategory,
  EventStatus,
  NoticeCategory,
  SystemActivityLog,
  TonePreference,
  UserProfile,
  UserRole,
} from '../../types/index.ts';
import { formatRoleLabel } from '../../utils/formatters.ts';

type AdminTab = 'overview' | 'users' | 'departments' | 'announcements' | 'documents' | 'settings';
type SettingsSection = 'database-ai' | 'application' | 'activity';

export function AdminDashboardPage() {
  const { user, profile, authProvider, refreshProfile } = useAuth();
  const [activeTab, setActiveTab] = useState<AdminTab>('overview');
  const [settingsSection, setSettingsSection] = useState<SettingsSection>('database-ai');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [users, setUsers] = useState<UserProfile[]>([]);
  const [departments, setDepartments] = useState<CampusDepartment[]>([]);
  const [notices, setNotices] = useState<CampusNotice[]>([]);
  const [events, setEvents] = useState<CampusEvent[]>([]);
  const [documents, setDocuments] = useState<AcademicResource[]>([]);
  const [activityLogs, setActivityLogs] = useState<SystemActivityLog[]>([]);
  const [runtime, setRuntime] = useState<DashboardRuntimeInfo | null>(null);
  const [mongoCounts, setMongoCounts] = useState<{
    users: number;
    notices: number;
    timetable: number;
    campus_info: number;
  } | null>(null);

  // User & Faculty Filter
  const [userSearch, setUserSearch] = useState('');
  const [userRoleFilter, setUserRoleFilter] = useState<'all' | UserRole>('all');
  const [updatingUid, setUpdatingUid] = useState<string | null>(null);
  const [deptEdits, setDeptEdits] = useState<Record<string, string>>({});

  // Department Form
  const [deptName, setDeptName] = useState('');
  const [deptCode, setDeptCode] = useState('');
  const [deptHead, setDeptHead] = useState('');
  const [deptOffice, setDeptOffice] = useState('');
  const [deptContact, setDeptContact] = useState('');
  const [deptDesc, setDeptDesc] = useState('');
  const [savingDept, setSavingDept] = useState(false);

  // Announcement Form
  const [annTitle, setAnnTitle] = useState('');
  const [annCategory, setAnnCategory] = useState<NoticeCategory>('academic');
  const [annDept, setAnnDept] = useState('Campus Administration');
  const [annLocation, setAnnLocation] = useState('Founders Hall');
  const [annDate, setAnnDate] = useState('Effective Immediately');
  const [annBody, setAnnBody] = useState('');
  const [savingAnn, setSavingAnn] = useState(false);

  // Event Form
  const [evTitle, setEvTitle] = useState('');
  const [evDept, setEvDept] = useState('Student Affairs');
  const [evCategory, setEvCategory] = useState<EventCategory>('academic');
  const [evDate, setEvDate] = useState('');
  const [evTime, setEvTime] = useState('14:00 - 16:00');
  const [evLocation, setEvLocation] = useState('');
  const [evOrganizer, setEvOrganizer] = useState('');
  const [evDesc, setEvDesc] = useState('');
  const [savingEv, setSavingEv] = useState(false);

  // Global Application Settings Form
  const [instName, setInstName] = useState('CampusGenie University');
  const [acadTerm, setAcadTerm] = useState('Spring 2026');
  const [allowReg, setAllowReg] = useState(true);
  const [defaultTone, setDefaultTone] = useState<TonePreference>('academic');
  const [bannerMsg, setBannerMsg] = useState('');
  const [savingSettings, setSavingSettings] = useState(false);

  const loadAdminConsole = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const isMongoAuth = authProvider === 'mongodb';
      const [
        userList,
        deptList,
        noticeList,
        eventList,
        docList,
        logList,
        globalCfg,
        runtimeRes,
        mongoSummaryRes,
        mongoNoticesRes,
        mongoTimetableRes,
        mongoCampusRes,
      ] = await Promise.all([
        isMongoAuth ? Promise.resolve([]) : listAllUsers().catch(() => []),
        isMongoAuth ? Promise.resolve([]) : listDepartments().catch(() => []),
        isMongoAuth ? Promise.resolve([]) : listAllNoticesForAdmin().catch(() => []),
        isMongoAuth ? Promise.resolve([]) : listAllCampusEvents().catch(() => []),
        isMongoAuth ? Promise.resolve([]) : listAllResourcesForAdmin().catch(() => []),
        isMongoAuth ? Promise.resolve([]) : listSystemActivity().catch(() => []),
        isMongoAuth ? Promise.resolve(null) : getGlobalAppSettings().catch(() => null),
        fetchDashboardRuntime().catch(() => null),
        fetchAdminMongoSummary().catch(() => null),
        fetchMongoNotices().catch(() => []),
        fetchMongoTimetable().catch(() => []),
        fetchMongoCampusInfo().catch(() => []),
      ]);

      const mongoUsersMapped: UserProfile[] = (mongoSummaryRes?.users || []).map((u) => ({
        uid: u.uid,
        displayName: u.displayName,
        role: u.role,
        institution: u.institution,
        department: u.department,
        photoUrl: '',
        preferredTone: 'academic',
        voiceName: 'Kore',
        theme: 'light',
        preferredLanguage: 'en',
      }));

      const mongoNoticesMapped: CampusNotice[] = mongoNoticesRes.map((n) => ({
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

      setUsers(userList.length > 0 ? userList : mongoUsersMapped);
      setDepartments(deptList);
      setNotices([...mongoNoticesMapped, ...noticeList]);
      setEvents(eventList);
      setDocuments(docList);
      setActivityLogs(logList);
      setRuntime(runtimeRes);
      setMongoCounts(
        mongoSummaryRes?.counts ?? {
          users: mongoUsersMapped.length,
          notices: mongoNoticesRes.length,
          timetable: mongoTimetableRes.length,
          campus_info: mongoCampusRes.length,
        },
      );

      if (globalCfg) {
        setInstName(globalCfg.institutionName);
        setAcadTerm(globalCfg.academicTerm);
        setAllowReg(globalCfg.allowStudentRegistration);
        setDefaultTone(globalCfg.defaultAiTone);
        setBannerMsg(globalCfg.campusBannerMessage);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load administrator dashboard.');
    } finally {
      setLoading(false);
    }
  }, [authProvider]);

  useEffect(() => {
    void loadAdminConsole();
  }, [loadAdminConsole]);

  const counts = useMemo(() => {
    const students = users.filter((u) => u.role === 'student').length;
    const faculty = users.filter((u) => u.role === 'faculty').length;
    const admins = users.filter((u) => u.role === 'admin').length;
    return { students, faculty, admins };
  }, [users]);

  const filteredUsers = useMemo(() => {
    const q = userSearch.trim().toLowerCase();
    return users.filter((u) => {
      const matchesRole = userRoleFilter === 'all' || u.role === userRoleFilter;
      const matchesSearch =
        !q ||
        u.displayName.toLowerCase().includes(q) ||
        u.department.toLowerCase().includes(q) ||
        u.institution.toLowerCase().includes(q);
      return matchesRole && matchesSearch;
    });
  }, [userRoleFilter, userSearch, users]);

  const handleRoleChange = async (member: UserProfile, newRole: UserRole) => {
    if (!user || member.role === newRole) return;
    setUpdatingUid(member.uid);
    setError(null);
    try {
      await assignUserRole({ targetUid: member.uid, newRole, grantedByUid: user.uid });
      await logSystemActivity({
        actorId: user.uid,
        actorName: profile?.displayName || 'Administrator',
        actorRole: 'admin',
        action: 'Updated user role',
        targetType: 'user',
        details: `${member.displayName} set to ${formatRoleLabel(newRole)}`,
      });
      setUsers((prev) => prev.map((u) => (u.uid === member.uid ? { ...u, role: newRole } : u)));
      if (member.uid === user.uid) await refreshProfile();
      setNotice(`Updated ${member.displayName} to ${formatRoleLabel(newRole)}.`);
      setActivityLogs(await listSystemActivity());
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update user role.');
    } finally {
      setUpdatingUid(null);
    }
  };

  const handleDepartmentSaveForUser = async (member: UserProfile) => {
    if (!user) return;
    const nextDept = (deptEdits[member.uid] || '').trim();
    if (!nextDept || nextDept === member.department) return;
    setUpdatingUid(member.uid);
    try {
      await adminUpdateUserDepartment(member.uid, nextDept);
      await logSystemActivity({
        actorId: user.uid,
        actorName: profile?.displayName || 'Administrator',
        actorRole: 'admin',
        action: 'Reassigned member department',
        targetType: 'user',
        details: `${member.displayName} -> ${nextDept}`,
      });
      setUsers((prev) => prev.map((u) => (u.uid === member.uid ? { ...u, department: nextDept } : u)));
      setNotice(`Moved ${member.displayName} to ${nextDept}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update department.');
    } finally {
      setUpdatingUid(null);
    }
  };

  const handleCreateDepartment = async (e: FormEvent) => {
    e.preventDefault();
    if (!user || !deptName.trim() || !deptCode.trim() || !deptHead.trim() || !deptOffice.trim()) return;
    setSavingDept(true);
    setError(null);
    try {
      await createDepartment({
        name: deptName,
        code: deptCode,
        headName: deptHead,
        officeLocation: deptOffice,
        contactDesk: deptContact,
        description: deptDesc,
      });
      await logSystemActivity({
        actorId: user.uid,
        actorName: profile?.displayName || 'Administrator',
        actorRole: 'admin',
        action: 'Created academic department',
        targetType: 'department',
        details: `${deptCode} — ${deptName}`,
      });
      setDeptName('');
      setDeptCode('');
      setDeptHead('');
      setDeptOffice('');
      setDeptContact('');
      setDeptDesc('');
      setNotice('Department added to campus directory.');
      setDepartments(await listDepartments());
      setActivityLogs(await listSystemActivity());
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create department.');
    } finally {
      setSavingDept(false);
    }
  };

  const handleDeleteDepartment = async (dept: CampusDepartment) => {
    if (!user) return;
    try {
      await deleteDepartment(dept.id);
      await logSystemActivity({
        actorId: user.uid,
        actorName: profile?.displayName || 'Administrator',
        actorRole: 'admin',
        action: 'Removed department',
        targetType: 'department',
        details: `${dept.code} — ${dept.name}`,
      });
      setDepartments((prev) => prev.filter((d) => d.id !== dept.id));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to delete department.');
    }
  };

  const handleCreateAnnouncement = async (e: FormEvent) => {
    e.preventDefault();
    if (!user || !annTitle.trim() || !annBody.trim()) return;
    setSavingAnn(true);
    setError(null);
    try {
      const createdMongo = await createMongoNotice({
        title: annTitle,
        category: annCategory,
        department: annDept,
        location: annLocation,
        effectiveDate: annDate,
        summary: annBody,
        authorName: profile?.displayName || 'Administrator',
      });

      if (authProvider !== 'mongodb') {
        await publishCampusNotice({
          authorId: user.uid,
          title: annTitle,
          category: annCategory,
          department: annDept,
          body: annBody,
          location: annLocation,
          eventDate: annDate,
        }).catch(() => undefined);
        await logSystemActivity({
          actorId: user.uid,
          actorName: profile?.displayName || 'Administrator',
          actorRole: 'admin',
          action: 'Published campus announcement',
          targetType: 'campusNotice',
          details: annTitle,
        }).catch(() => undefined);
      }

      setNotices((prev) => [
        {
          id: createdMongo.id,
          title: createdMongo.title,
          category: annCategory,
          department: createdMongo.department,
          body: createdMongo.summary,
          location: createdMongo.location,
          eventDate: createdMongo.effectiveDate,
          authorId: createdMongo.authorUid,
          isPublished: true,
        },
        ...prev,
      ]);
      setAnnTitle('');
      setAnnBody('');
      setNotice('Campus announcement published to MongoDB.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to publish announcement.');
    } finally {
      setSavingAnn(false);
    }
  };

  const handleToggleNotice = async (item: CampusNotice) => {
    try {
      await updateNoticePublishedState(item.id, !item.isPublished);
      setNotices((prev) =>
        prev.map((n) => (n.id === item.id ? { ...n, isPublished: !item.isPublished } : n)),
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update notice state.');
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

  const handleCreateEvent = async (e: FormEvent) => {
    e.preventDefault();
    if (!user || !evTitle.trim() || !evDate.trim() || !evLocation.trim() || !evOrganizer.trim()) return;
    setSavingEv(true);
    setError(null);
    try {
      await createCampusEvent({
        authorId: user.uid,
        title: evTitle,
        department: evDept,
        category: evCategory,
        eventDate: evDate,
        timeWindow: evTime,
        location: evLocation,
        organizer: evOrganizer,
        description: evDesc || `${evTitle} hosted by ${evOrganizer}.`,
      });
      await logSystemActivity({
        actorId: user.uid,
        actorName: profile?.displayName || 'Administrator',
        actorRole: 'admin',
        action: 'Scheduled campus event',
        targetType: 'campusEvent',
        details: `${evTitle} (${evDate})`,
      });
      setEvTitle('');
      setEvDate('');
      setEvLocation('');
      setEvOrganizer('');
      setEvDesc('');
      setNotice('Campus event added to Student & Faculty calendars.');
      setEvents(await listAllCampusEvents());
      setActivityLogs(await listSystemActivity());
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create campus event.');
    } finally {
      setSavingEv(false);
    }
  };

  const handleEventStatusChange = async (ev: CampusEvent, status: EventStatus) => {
    try {
      await updateCampusEventStatus(ev.id, status);
      setEvents((prev) => prev.map((item) => (item.id === ev.id ? { ...item, status } : item)));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update event status.');
    }
  };

  const handleDeleteEvent = async (id: string) => {
    try {
      await deleteCampusEvent(id);
      setEvents((prev) => prev.filter((e) => e.id !== id));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to delete event.');
    }
  };

  const handleToggleDocument = async (docItem: AcademicResource) => {
    try {
      await updateAcademicResourceStatus(docItem.id, !docItem.isPublished);
      setDocuments((prev) =>
        prev.map((d) => (d.id === docItem.id ? { ...d, isPublished: !docItem.isPublished } : d)),
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update document status.');
    }
  };

  const handleDeleteDocument = async (id: string) => {
    try {
      await deleteAcademicResource(id);
      setDocuments((prev) => prev.filter((d) => d.id !== id));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to remove document.');
    }
  };

  const handleSaveAppSettings = async (e: FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setSavingSettings(true);
    setError(null);
    try {
      await saveGlobalAppSettings({
        institutionName: instName,
        academicTerm: acadTerm,
        allowStudentRegistration: allowReg,
        defaultAiTone: defaultTone,
        campusBannerMessage: bannerMsg,
        updatedBy: user.uid,
      });
      await logSystemActivity({
        actorId: user.uid,
        actorName: profile?.displayName || 'Administrator',
        actorRole: 'admin',
        action: 'Updated application settings',
        targetType: 'appSettings',
        details: `${instName} · ${acadTerm}`,
      });
      setNotice('Global CampusGenie application settings saved.');
      setActivityLogs(await listSystemActivity());
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save application settings.');
    } finally {
      setSavingSettings(false);
    }
  };

  return (
    <div className="space-y-6">
      <SectionHeader
        title="Administrator Operations Console"
        subtitle="Manage student and faculty accounts, departments, campus communications, documents, and platform settings."
        action={
          <Button variant="outline" size="sm" onClick={() => void loadAdminConsole()} loading={loading}>
            <RefreshCw className="h-3.5 w-3.5" />
            <span>Refresh Data</span>
          </Button>
        }
      />

      <MongoStatusBanner compact />

      {/* 5-Column Real-Count KPI Strip */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
        <Surface padding="md">
          <p className="text-xs text-slate-500 dark:text-slate-400">Student Accounts</p>
          <p className="mt-1 font-display text-2xl font-bold tabular-nums text-slate-900 dark:text-white">
            {counts.students}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">Verified accounts</p>
        </Surface>
        <Surface padding="md">
          <p className="text-xs text-slate-500 dark:text-slate-400">Faculty Members</p>
          <p className="mt-1 font-display text-2xl font-bold tabular-nums text-slate-900 dark:text-white">
            {counts.faculty}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            {counts.admins} {counts.admins === 1 ? 'admin' : 'admins'}
          </p>
        </Surface>
        <Surface padding="md">
          <p className="text-xs text-slate-500 dark:text-slate-400">Departments</p>
          <p className="mt-1 font-display text-2xl font-bold tabular-nums text-slate-900 dark:text-white">
            {departments.length}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">Active units</p>
        </Surface>
        <Surface padding="md">
          <p className="text-xs text-slate-500 dark:text-slate-400">Notices & Events</p>
          <p className="mt-1 font-display text-2xl font-bold tabular-nums text-slate-900 dark:text-white">
            {notices.length + events.length}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            {events.filter((e) => e.status === 'upcoming').length} upcoming events
          </p>
        </Surface>
        <Surface padding="md">
          <p className="text-xs text-slate-500 dark:text-slate-400">MongoDB Collections</p>
          <p className="mt-1 font-display text-2xl font-bold tabular-nums text-slate-900 dark:text-white">
            {mongoCounts ? mongoCounts.timetable + mongoCounts.campus_info : documents.length}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            {mongoCounts ? `${mongoCounts.timetable} timetable · ${mongoCounts.campus_info} info` : 'Faculty resources'}
          </p>
        </Surface>
      </div>

      {/* Section Navigation */}
      <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg w-fit">
        {(
          [
            ['overview', 'Overview'],
            ['users', 'Users & Faculty'],
            ['departments', 'Departments'],
            ['announcements', 'Announcements & Events'],
            ['documents', 'Documents'],
            ['settings', 'Settings'],
          ] as Array<[AdminTab, string]>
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
          <p className="text-sm text-slate-500 dark:text-slate-400">Loading administrator workspace...</p>
        </Surface>
      ) : (
        <div className="space-y-6">
          {/* OVERVIEW SNAPSHOT */}
          {activeTab === 'overview' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <Surface className="lg:col-span-7">
                <SectionHeader
                  title="Recent System Activity"
                  subtitle="Latest recorded operational events across CampusGenie."
                  action={
                    <button
                      type="button"
                      onClick={() => {
                        setSettingsSection('activity');
                        setActiveTab('settings');
                      }}
                      className="text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline cursor-pointer"
                    >
                      View Full Log
                    </button>
                  }
                />
                {activityLogs.length === 0 ? (
                  <p className="mt-4 text-sm text-slate-500 dark:text-slate-400">
                    No activity log entries recorded yet.
                  </p>
                ) : (
                  <div className="mt-4 divide-y divide-slate-200 dark:divide-slate-800">
                    {activityLogs.slice(0, 8).map((log) => (
                      <div key={log.id} className="py-3 flex items-start justify-between gap-4">
                        <div className="min-w-0">
                          <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
                            {log.action} · <span className="text-slate-500 dark:text-slate-400">{log.targetType}</span>
                          </p>
                          <p className="text-xs text-slate-600 dark:text-slate-300 truncate">{log.details}</p>
                        </div>
                        <span className="text-xs text-slate-500 dark:text-slate-400 whitespace-nowrap">
                          {log.actorName} ({formatRoleLabel(log.actorRole)})
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </Surface>

              <Surface className="lg:col-span-5 space-y-4">
                <SectionHeader
                  title="Backend Runtime & Policies"
                  subtitle="Live server status reported by CampusGenie Express API."
                  action={
                    <button
                      type="button"
                      onClick={() => {
                        setSettingsSection('database-ai');
                        setActiveTab('settings');
                      }}
                      className="text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      Test Connections
                    </button>
                  }
                />
                {runtime ? (
                  <dl className="divide-y divide-slate-200 dark:divide-slate-800 text-sm">
                    <div className="py-2.5 flex justify-between gap-4">
                      <dt className="text-slate-500 dark:text-slate-400">Server Uptime</dt>
                      <dd className="font-mono tabular-nums text-slate-900 dark:text-slate-100">
                        {runtime.uptimeSeconds}s
                      </dd>
                    </div>
                    <div className="py-2.5 flex justify-between gap-4">
                      <dt className="text-slate-500 dark:text-slate-400">Memory Heap</dt>
                      <dd className="font-mono tabular-nums text-slate-900 dark:text-slate-100">
                        {runtime.memoryHeapMb} MB
                      </dd>
                    </div>
                    <div className="py-2.5 flex justify-between gap-4">
                      <dt className="text-slate-500 dark:text-slate-400">Gemini API Integration</dt>
                      <dd className="font-medium text-emerald-700 dark:text-emerald-400">
                        {runtime.aiConfigured ? 'Configured (Server-side)' : 'Missing Key'}
                      </dd>
                    </div>
                    <div className="py-2.5 flex justify-between gap-4">
                      <dt className="text-slate-500 dark:text-slate-400">Rate Limiting</dt>
                      <dd className="text-xs font-mono text-slate-700 dark:text-slate-300 text-right">
                        {runtime.rateLimitPolicy}
                      </dd>
                    </div>
                    <div className="py-2.5 flex justify-between gap-4">
                      <dt className="text-slate-500 dark:text-slate-400">Active Term</dt>
                      <dd className="font-medium text-slate-900 dark:text-slate-100">{acadTerm}</dd>
                    </div>
                  </dl>
                ) : (
                  <p className="text-sm text-slate-500 dark:text-slate-400">
                    Unable to query runtime telemetry right now.
                  </p>
                )}
              </Surface>
            </div>
          )}

          {/* USERS & FACULTY MANAGEMENT */}
          {(activeTab === 'overview' || activeTab === 'users') && (
            <Surface padding="none">
              <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                <div className="flex items-center gap-2">
                  <Users className="h-4 w-4 text-blue-600 dark:text-blue-400" />
                  <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                    User & Faculty Management ({filteredUsers.length})
                  </h2>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    type="search"
                    value={userSearch}
                    onChange={(e) => setUserSearch(e.target.value)}
                    placeholder="Search name or department..."
                    className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-1.5 text-xs text-slate-900 dark:text-slate-100"
                  />
                  <select
                    aria-label="Filter users by role"
                    value={userRoleFilter}
                    onChange={(e) => setUserRoleFilter(e.target.value as 'all' | UserRole)}
                    className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-1.5 text-xs text-slate-900 dark:text-slate-100"
                  >
                    <option value="all">All Roles</option>
                    <option value="student">Students</option>
                    <option value="faculty">Faculty</option>
                    <option value="admin">Administrators</option>
                  </select>
                </div>
              </div>

              {filteredUsers.length === 0 ? (
                <div className="p-6 text-sm text-slate-500 dark:text-slate-400">
                  No user accounts match the current filter.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="bg-slate-50 dark:bg-slate-950/60 text-xs text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800">
                      <tr>
                        <th className="px-6 py-3 font-medium">Name</th>
                        <th className="px-6 py-3 font-medium">Institution</th>
                        <th className="px-6 py-3 font-medium">Department Assignment</th>
                        <th className="px-6 py-3 font-medium">Role</th>
                        <th className="px-6 py-3 font-medium text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                      {filteredUsers.map((member) => (
                        <tr key={member.uid} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                          <td className="px-6 py-3.5 font-medium text-slate-900 dark:text-slate-100">
                            {member.displayName}
                          </td>
                          <td className="px-6 py-3.5 text-xs text-slate-600 dark:text-slate-300">
                            {member.institution}
                          </td>
                          <td className="px-6 py-3.5">
                            <div className="flex items-center gap-2">
                              <input
                                type="text"
                                value={deptEdits[member.uid] ?? member.department}
                                onChange={(e) =>
                                  setDeptEdits((prev) => ({ ...prev, [member.uid]: e.target.value }))
                                }
                                className="w-44 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2 py-1 text-xs text-slate-800 dark:text-slate-200"
                              />
                              {(deptEdits[member.uid] ?? member.department) !== member.department && (
                                <button
                                  type="button"
                                  onClick={() => void handleDepartmentSaveForUser(member)}
                                  className="text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline cursor-pointer"
                                >
                                  Save
                                </button>
                              )}
                            </div>
                          </td>
                          <td className="px-6 py-3.5 text-xs font-medium text-violet-700 dark:text-violet-400">
                            {formatRoleLabel(member.role)}
                          </td>
                          <td className="px-6 py-3.5 text-right">
                            <select
                              aria-label={`Assign role for ${member.displayName}`}
                              value={member.role}
                              disabled={updatingUid === member.uid}
                              onChange={(e) => void handleRoleChange(member, e.target.value as UserRole)}
                              className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-1.5 text-xs text-slate-800 dark:text-slate-200"
                            >
                              <option value="student">Student</option>
                              <option value="faculty">Faculty Member</option>
                              <option value="admin">Administrator</option>
                            </select>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </Surface>
          )}

          {/* DEPARTMENT MANAGEMENT */}
          {activeTab === 'departments' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <Surface className="lg:col-span-5">
                <SectionHeader
                  title="Add Academic Department"
                  subtitle="Register official departments, chairs, and offices."
                />
                <form onSubmit={handleCreateDepartment} className="mt-4 space-y-3.5">
                  <div className="grid grid-cols-2 gap-3">
                    <TextField
                      id="dept-code"
                      label="Department Code"
                      required
                      value={deptCode}
                      onChange={(e) => setDeptCode(e.target.value)}
                      placeholder="CSE"
                    />
                    <TextField
                      id="dept-name"
                      label="Department Name"
                      required
                      value={deptName}
                      onChange={(e) => setDeptName(e.target.value)}
                      placeholder="Computer Science"
                    />
                  </div>
                  <TextField
                    id="dept-head"
                    label="Department Chair / Head"
                    required
                    value={deptHead}
                    onChange={(e) => setDeptHead(e.target.value)}
                    placeholder="Dr. Elena Vance"
                  />
                  <div className="grid grid-cols-2 gap-3">
                    <TextField
                      id="dept-office"
                      label="Office Location"
                      required
                      value={deptOffice}
                      onChange={(e) => setDeptOffice(e.target.value)}
                      placeholder="Turing Hall 302"
                    />
                    <TextField
                      id="dept-contact"
                      label="Desk Extension"
                      value={deptContact}
                      onChange={(e) => setDeptContact(e.target.value)}
                      placeholder="Ext. 4120"
                    />
                  </div>
                  <TextAreaField
                    id="dept-desc"
                    label="Overview"
                    rows={2}
                    value={deptDesc}
                    onChange={(e) => setDeptDesc(e.target.value)}
                    placeholder="Programs offered and advising scope..."
                  />
                  <Button type="submit" variant="primary" loading={savingDept} className="w-full">
                    <Building2 className="h-4 w-4" />
                    <span>Save Department</span>
                  </Button>
                </form>
              </Surface>

              <Surface className="lg:col-span-7">
                <SectionHeader
                  title="Campus Departments"
                  subtitle="Active institutional academic units."
                />
                {departments.length === 0 ? (
                  <p className="mt-4 text-sm text-slate-500 dark:text-slate-400">
                    No departments created yet. Use the form on the left to add one.
                  </p>
                ) : (
                  <div className="mt-4 divide-y divide-slate-200 dark:divide-slate-800">
                    {departments.map((d) => (
                      <div key={d.id} className="py-3.5 flex items-start justify-between gap-4">
                        <div>
                          <p className="text-xs font-mono text-blue-600 dark:text-blue-400">
                            {d.code} · {d.officeLocation} {d.contactDesk ? `· ${d.contactDesk}` : ''}
                          </p>
                          <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">{d.name}</h3>
                          <p className="text-xs text-slate-500 dark:text-slate-400">Head: {d.headName}</p>
                          {d.description && (
                            <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">{d.description}</p>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() => void handleDeleteDepartment(d)}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 cursor-pointer"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </Surface>
            </div>
          )}

          {/* ANNOUNCEMENTS & EVENTS MANAGEMENT */}
          {activeTab === 'announcements' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              {/* Campus Announcements */}
              <div className="lg:col-span-6 space-y-6">
                <Surface>
                  <SectionHeader
                    title="Publish Campus Announcement"
                    subtitle="Visible on Student Dashboards and Campus Information."
                  />
                  <form onSubmit={handleCreateAnnouncement} className="mt-4 space-y-3.5">
                    <TextField
                      id="ann-title"
                      label="Announcement Title"
                      required
                      value={annTitle}
                      onChange={(e) => setAnnTitle(e.target.value)}
                      placeholder="Final Exam Registration Deadline"
                    />
                    <div className="grid grid-cols-2 gap-3">
                      <SelectField
                        id="ann-cat"
                        label="Category"
                        value={annCategory}
                        onChange={(e) => setAnnCategory(e.target.value as NoticeCategory)}
                      >
                        <option value="academic">Academic</option>
                        <option value="facility">Facility</option>
                        <option value="advisory">Advisory</option>
                        <option value="event">Event</option>
                      </SelectField>
                      <TextField
                        id="ann-dept"
                        label="Department"
                        required
                        value={annDept}
                        onChange={(e) => setAnnDept(e.target.value)}
                      />
                      <TextField
                        id="ann-loc"
                        label="Location"
                        value={annLocation}
                        onChange={(e) => setAnnLocation(e.target.value)}
                      />
                      <TextField
                        id="ann-date"
                        label="Effective Window"
                        value={annDate}
                        onChange={(e) => setAnnDate(e.target.value)}
                      />
                    </div>
                    <TextAreaField
                      id="ann-body"
                      label="Details"
                      rows={3}
                      required
                      value={annBody}
                      onChange={(e) => setAnnBody(e.target.value)}
                    />
                    <Button type="submit" variant="primary" loading={savingAnn} className="w-full">
                      <Megaphone className="h-4 w-4" />
                      <span>Publish Announcement</span>
                    </Button>
                  </form>
                </Surface>

                <Surface>
                  <SectionHeader title={`All Campus Notices (${notices.length})`} />
                  {notices.length === 0 ? (
                    <p className="mt-4 text-sm text-slate-500 dark:text-slate-400">No announcements created yet.</p>
                  ) : (
                    <div className="mt-4 divide-y divide-slate-200 dark:divide-slate-800">
                      {notices.map((n) => (
                        <div key={n.id} className="py-3 space-y-2.5">
                          <div className="flex items-start justify-between gap-3">
                            <div className="min-w-0">
                              <p className="text-xs text-blue-600 dark:text-blue-400 font-medium">
                                {n.category} · {n.department} · {n.isPublished ? 'Published' : 'Hidden'}
                              </p>
                              <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">{n.title}</p>
                              <p className="mt-1 text-xs text-slate-600 dark:text-slate-300 leading-relaxed">{n.body}</p>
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

              {/* Events Management */}
              <div className="lg:col-span-6 space-y-6">
                <Surface>
                  <SectionHeader
                    title="Create Campus Event"
                    subtitle="Schedule campus workshops, symposia, and career fairs."
                  />
                  <form onSubmit={handleCreateEvent} className="mt-4 space-y-3.5">
                    <TextField
                      id="ev-title"
                      label="Event Title"
                      required
                      value={evTitle}
                      onChange={(e) => setEvTitle(e.target.value)}
                      placeholder="Spring Research Symposium"
                    />
                    <div className="grid grid-cols-2 gap-3">
                      <SelectField
                        id="ev-cat"
                        label="Category"
                        value={evCategory}
                        onChange={(e) => setEvCategory(e.target.value as EventCategory)}
                      >
                        <option value="academic">Academic</option>
                        <option value="workshop">Workshop</option>
                        <option value="seminar">Seminar</option>
                        <option value="career">Career Fair</option>
                        <option value="cultural">Cultural</option>
                      </SelectField>
                      <TextField
                        id="ev-dept"
                        label="Department"
                        required
                        value={evDept}
                        onChange={(e) => setEvDept(e.target.value)}
                      />
                      <TextField
                        id="ev-date"
                        label="Event Date"
                        required
                        value={evDate}
                        onChange={(e) => setEvDate(e.target.value)}
                        placeholder="2026-04-04"
                      />
                      <TextField
                        id="ev-time"
                        label="Time Window"
                        value={evTime}
                        onChange={(e) => setEvTime(e.target.value)}
                      />
                      <TextField
                        id="ev-loc"
                        label="Location"
                        required
                        value={evLocation}
                        onChange={(e) => setEvLocation(e.target.value)}
                        placeholder="Horizon Union Main Hall"
                      />
                      <TextField
                        id="ev-org"
                        label="Organizer"
                        required
                        value={evOrganizer}
                        onChange={(e) => setEvOrganizer(e.target.value)}
                        placeholder="Office of Research"
                      />
                    </div>
                    <TextAreaField
                      id="ev-desc"
                      label="Event Description"
                      rows={2}
                      value={evDesc}
                      onChange={(e) => setEvDesc(e.target.value)}
                    />
                    <Button type="submit" variant="purple" loading={savingEv} className="w-full">
                      <Calendar className="h-4 w-4" />
                      <span>Schedule Campus Event</span>
                    </Button>
                  </form>
                </Surface>

                <Surface>
                  <SectionHeader title={`Managed Events (${events.length})`} />
                  {events.length === 0 ? (
                    <p className="mt-4 text-sm text-slate-500 dark:text-slate-400">No campus events scheduled yet.</p>
                  ) : (
                    <div className="mt-4 divide-y divide-slate-200 dark:divide-slate-800">
                      {events.map((ev) => (
                        <div key={ev.id} className="py-3 flex items-start justify-between gap-3">
                          <div className="min-w-0">
                            <p className="text-xs font-mono tabular-nums text-violet-700 dark:text-violet-400">
                              {ev.eventDate} · {ev.location}
                            </p>
                            <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">{ev.title}</p>
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            <select
                              aria-label={`Status for ${ev.title}`}
                              value={ev.status}
                              onChange={(e) => void handleEventStatusChange(ev, e.target.value as EventStatus)}
                              className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2 py-1 text-xs text-slate-800 dark:text-slate-200"
                            >
                              <option value="upcoming">Upcoming</option>
                              <option value="ongoing">Ongoing</option>
                              <option value="completed">Completed</option>
                              <option value="cancelled">Cancelled</option>
                            </select>
                            <button
                              type="button"
                              onClick={() => void handleDeleteEvent(ev.id)}
                              className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 cursor-pointer"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </Surface>
              </div>
            </div>
          )}

          {/* DOCUMENT MANAGEMENT */}
          {activeTab === 'documents' && (
            <Surface padding="none">
              <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center gap-2">
                <FileText className="h-4 w-4 text-violet-600 dark:text-violet-400" />
                <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                  Institutional Document & Study Material Governance ({documents.length})
                </h2>
              </div>
              {documents.length === 0 ? (
                <div className="p-6 text-sm text-slate-500 dark:text-slate-400">
                  No faculty academic documents or notes have been uploaded yet.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="bg-slate-50 dark:bg-slate-950/60 text-xs text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800">
                      <tr>
                        <th className="px-6 py-3 font-medium">Course</th>
                        <th className="px-6 py-3 font-medium">Title</th>
                        <th className="px-6 py-3 font-medium">Department</th>
                        <th className="px-6 py-3 font-medium">Author</th>
                        <th className="px-6 py-3 font-medium">Visibility</th>
                        <th className="px-6 py-3 font-medium text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                      {documents.map((docItem) => (
                        <tr key={docItem.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                          <td className="px-6 py-3.5 font-mono text-xs text-violet-700 dark:text-violet-400">
                            {docItem.courseCode}
                          </td>
                          <td className="px-6 py-3.5 font-medium text-slate-900 dark:text-slate-100">
                            {docItem.title}
                          </td>
                          <td className="px-6 py-3.5 text-xs text-slate-600 dark:text-slate-300">
                            {docItem.department}
                          </td>
                          <td className="px-6 py-3.5 text-xs text-slate-600 dark:text-slate-300">
                            {docItem.authorName}
                          </td>
                          <td className="px-6 py-3.5 text-xs">
                            {docItem.isPublished ? 'Published' : 'Archived'}
                          </td>
                          <td className="px-6 py-3.5 text-right space-x-2">
                            <button
                              type="button"
                              onClick={() => void handleToggleDocument(docItem)}
                              className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 cursor-pointer"
                            >
                              {docItem.isPublished ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleDeleteDocument(docItem.id)}
                              className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 cursor-pointer"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </Surface>
          )}

          {/* SETTINGS (SIDEBAR NAVIGATION + DATABASE & AI SERVICES / APPLICATION / ACTIVITY) */}
          {activeTab === 'settings' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              <aside aria-label="Admin settings navigation" className="lg:col-span-3">
                <Surface padding="sm" className="space-y-1">
                  <p className="px-3 py-2 text-xs font-semibold text-slate-500 dark:text-slate-400">
                    Settings
                  </p>
                  <nav className="space-y-1">
                    {(
                      [
                        {
                          id: 'database-ai',
                          label: 'Database & AI Services',
                          icon: Database,
                        },
                        {
                          id: 'application',
                          label: 'Application Settings',
                          icon: SlidersHorizontal,
                        },
                        {
                          id: 'activity',
                          label: 'System Activity Log',
                          icon: Activity,
                        },
                      ] as Array<{ id: SettingsSection; label: string; icon: typeof Database }>
                    ).map((item) => {
                      const Icon = item.icon;
                      const isActive = settingsSection === item.id;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => setSettingsSection(item.id)}
                          aria-current={isActive ? 'page' : undefined}
                          className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-xs font-medium text-left transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                            isActive
                              ? 'bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300'
                              : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                          }`}
                        >
                          <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                          <span className="truncate">{item.label}</span>
                        </button>
                      );
                    })}
                  </nav>
                </Surface>
              </aside>

              <div className="lg:col-span-9 space-y-6">
                {settingsSection === 'database-ai' && <DatabaseServicesSection />}

                {settingsSection === 'application' && (
                  <Surface>
                    <SectionHeader
                      title="Application Settings"
                      subtitle="Configure campus-wide CampusGenie defaults."
                    />
                    <form onSubmit={handleSaveAppSettings} className="mt-4 space-y-4 max-w-xl">
                      <TextField
                        id="cfg-inst"
                        label="Institution Name"
                        required
                        value={instName}
                        onChange={(e) => setInstName(e.target.value)}
                      />
                      <TextField
                        id="cfg-term"
                        label="Current Academic Term"
                        required
                        value={acadTerm}
                        onChange={(e) => setAcadTerm(e.target.value)}
                      />
                      <SelectField
                        id="cfg-tone"
                        label="Default Student AI Response Style"
                        value={defaultTone}
                        onChange={(e) => setDefaultTone(e.target.value as TonePreference)}
                      >
                        <option value="academic">Structured Academic</option>
                        <option value="concise">Concise Summary</option>
                        <option value="socratic">Socratic Guidance</option>
                      </SelectField>
                      <TextAreaField
                        id="cfg-banner"
                        label="Student Dashboard Advisory Banner (Optional)"
                        rows={2}
                        value={bannerMsg}
                        onChange={(e) => setBannerMsg(e.target.value)}
                        placeholder="e.g., Course drop/add window closes Friday at 5:00 PM."
                      />
                      <label className="flex items-center gap-2.5 text-sm text-slate-700 dark:text-slate-300 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={allowReg}
                          onChange={(e) => setAllowReg(e.target.checked)}
                          className="rounded border-slate-300"
                        />
                        <span>Allow Student & Faculty Self-Registration</span>
                      </label>
                      <Button type="submit" variant="primary" loading={savingSettings}>
                        <Settings className="h-4 w-4" />
                        <span>Save Application Settings</span>
                      </Button>
                    </form>
                  </Surface>
                )}

                {settingsSection === 'activity' && (
                  <Surface>
                    <SectionHeader
                      title="System Activity Audit Log"
                      subtitle="Immutable operational events across users, departments, and content."
                    />
                    {activityLogs.length === 0 ? (
                      <p className="mt-4 text-sm text-slate-500 dark:text-slate-400">
                        No activity recorded yet.
                      </p>
                    ) : (
                      <div className="mt-4 divide-y divide-slate-200 dark:divide-slate-800 max-h-[540px] overflow-y-auto">
                        {activityLogs.map((log) => (
                          <div key={log.id} className="py-3 flex items-start justify-between gap-4">
                            <div className="flex items-start gap-2.5 min-w-0">
                              <Activity className="h-4 w-4 text-blue-600 dark:text-blue-400 shrink-0 mt-0.5" />
                              <div className="min-w-0">
                                <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
                                  {log.action}
                                </p>
                                <p className="text-xs text-slate-600 dark:text-slate-300 break-words">
                                  {log.details}
                                </p>
                              </div>
                            </div>
                            <span className="text-xs text-slate-500 dark:text-slate-400 whitespace-nowrap shrink-0">
                              {log.actorName} · {formatRoleLabel(log.actorRole)}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </Surface>
                )}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
