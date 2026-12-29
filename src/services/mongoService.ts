import { auth } from '../config/firebase.ts';
import type { UserRole } from '../types/index.ts';

export interface MongoSessionUser {
  uid: string;
  email: string;
  displayName: string;
  role: UserRole;
  department: string;
  institution: string;
  campusId: string;
}

export interface MongoHealthResult {
  ok: boolean;
  status: string;
  message: string;
  error?: string;
  database: string;
  responseTimeMs?: number;
  reusedConnection?: boolean;
  collections?: string[];
  counts?: {
    users: number;
    notices: number;
    timetable: number;
    campus_info: number;
  };
  timestamp?: string;
}

export interface MongoNoticeItem {
  id: string;
  title: string;
  category: string;
  department: string;
  location: string;
  effectiveDate: string;
  summary: string;
  authorUid: string;
  authorName: string;
  authorRole: string;
  published: boolean;
  createdAt: string;
}

export interface MongoTimetableItem {
  id: string;
  courseCode: string;
  courseTitle: string;
  day: string;
  startTime: string;
  endTime: string;
  room: string;
  instructor: string;
  department: string;
  ownerUid: string;
}

export interface MongoCampusInfoItem {
  id: string;
  title: string;
  category: string;
  location: string;
  hours: string;
  contactEmail: string;
  summary: string;
}

export interface AdminMongoSummary {
  ok: boolean;
  database: string;
  counts: {
    users: number;
    notices: number;
    timetable: number;
    campus_info: number;
  };
  users: Array<{
    uid: string;
    email: string;
    displayName: string;
    role: UserRole;
    department: string;
    institution: string;
    campusId: string;
    createdAt: string;
  }>;
}

// Held strictly in JS memory — never stored in localStorage or sessionStorage
let activeMongoToken: string | null = null;
let activeMongoUser: MongoSessionUser | null = null;

export function getActiveMongoToken(): string | null {
  return activeMongoToken;
}

export function getActiveMongoUser(): MongoSessionUser | null {
  return activeMongoUser;
}

export function setActiveMongoSession(token: string, user: MongoSessionUser): void {
  activeMongoToken = token;
  activeMongoUser = user;
}

export function clearActiveMongoSession(): void {
  activeMongoToken = null;
  activeMongoUser = null;
}

export async function getAnyAuthHeaders(): Promise<Record<string, string>> {
  if (activeMongoToken) {
    return {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${activeMongoToken}`,
    };
  }
  const currentUser = auth.currentUser;
  if (currentUser) {
    const token = await currentUser.getIdToken();
    return {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    };
  }
  return {
    'Content-Type': 'application/json',
  };
}

export async function checkMongoHealth(): Promise<MongoHealthResult> {
  const response = await fetch('/api/health');
  const data = (await response.json()) as MongoHealthResult;
  return data;
}

export async function loginWithMongoApi(params: {
  email: string;
  password: string;
  role?: UserRole;
}): Promise<{ token: string; user: MongoSessionUser }> {
  const response = await fetch('/api/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });

  const data = (await response.json()) as {
    ok?: boolean;
    token?: string;
    user?: MongoSessionUser;
    error?: string;
  };

  if (!response.ok || !data.token || !data.user) {
    throw new Error(data.error || 'Unable to sign in with MongoDB user credentials.');
  }

  setActiveMongoSession(data.token, data.user);
  return { token: data.token, user: data.user };
}

export async function fetchMongoNotices(category?: string): Promise<MongoNoticeItem[]> {
  const qs = category && category !== 'all' ? `?category=${encodeURIComponent(category)}` : '';
  const response = await fetch(`/api/notices${qs}`);
  const data = (await response.json()) as { notices?: MongoNoticeItem[]; error?: string };
  if (!response.ok) {
    throw new Error(data.error || 'Unable to load MongoDB notices.');
  }
  return Array.isArray(data.notices) ? data.notices : [];
}

export async function createMongoNotice(payload: {
  title: string;
  category: string;
  department: string;
  location?: string;
  effectiveDate?: string;
  summary: string;
  authorName?: string;
}): Promise<MongoNoticeItem> {
  const headers = await getAnyAuthHeaders();
  const response = await fetch('/api/notices', {
    method: 'POST',
    headers,
    body: JSON.stringify(payload),
  });
  const data = (await response.json()) as { notice?: MongoNoticeItem; error?: string };
  if (!response.ok || !data.notice) {
    throw new Error(data.error || 'Unable to save notice to MongoDB.');
  }
  return data.notice;
}

export async function fetchMongoTimetable(): Promise<MongoTimetableItem[]> {
  const response = await fetch('/api/timetable');
  const data = (await response.json()) as { timetable?: MongoTimetableItem[]; error?: string };
  if (!response.ok) {
    throw new Error(data.error || 'Unable to load MongoDB timetable.');
  }
  return Array.isArray(data.timetable) ? data.timetable : [];
}

export async function createMongoTimetableEntry(payload: {
  courseCode: string;
  courseTitle: string;
  day: string;
  startTime: string;
  endTime: string;
  room: string;
  instructor: string;
  department?: string;
}): Promise<MongoTimetableItem> {
  const headers = await getAnyAuthHeaders();
  const response = await fetch('/api/timetable', {
    method: 'POST',
    headers,
    body: JSON.stringify(payload),
  });
  const data = (await response.json()) as { entry?: MongoTimetableItem; error?: string };
  if (!response.ok || !data.entry) {
    throw new Error(data.error || 'Unable to add timetable entry to MongoDB.');
  }
  return data.entry;
}

export async function deleteMongoTimetableEntry(id: string): Promise<void> {
  const headers = await getAnyAuthHeaders();
  const response = await fetch(`/api/timetable/${encodeURIComponent(id)}`, {
    method: 'DELETE',
    headers,
  });
  if (!response.ok) {
    const data = (await response.json().catch(() => ({}))) as { error?: string };
    throw new Error(data.error || 'Unable to delete MongoDB timetable entry.');
  }
}

export async function fetchMongoCampusInfo(): Promise<MongoCampusInfoItem[]> {
  const response = await fetch('/api/campus-info');
  const data = (await response.json()) as { campusInfo?: MongoCampusInfoItem[]; error?: string };
  if (!response.ok) {
    throw new Error(data.error || 'Unable to load MongoDB campus directory.');
  }
  return Array.isArray(data.campusInfo) ? data.campusInfo : [];
}

export async function fetchAdminMongoSummary(): Promise<AdminMongoSummary> {
  const headers = await getAnyAuthHeaders();
  const response = await fetch('/api/admin/mongo-summary', { headers });
  const data = (await response.json()) as AdminMongoSummary & { error?: string };
  if (!response.ok) {
    throw new Error(data.error || 'Unable to load MongoDB admin summary.');
  }
  return data;
}
