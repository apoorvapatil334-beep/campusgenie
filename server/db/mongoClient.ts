import crypto from 'crypto';
import { MongoClient, type Db } from 'mongodb';
import { performance } from 'perf_hooks';
import { getConnectionEnvConfig } from '../config/env.js';
import { hashPassword } from '../services/sessionToken.js';

export const REQUIRED_COLLECTIONS = ['users', 'notices', 'timetable', 'campus_info'] as const;
export type RequiredCollectionName = (typeof REQUIRED_COLLECTIONS)[number];

const PLACEHOLDER_URIS = new Set([
  'YOUR_MONGODB_CONNECTION_STRING',
  'CHANGEME',
  'REPLACE_ME',
]);

let activeClient: MongoClient | null = null;
let activeConfigHash: string | null = null;
let activeDatabaseName = 'campusgenie';
let pendingConnect: Promise<{ db: Db; reused: boolean }> | null = null;
let seededConfigHash: string | null = null;

function hashString(input: string): string {
  return crypto.createHash('sha256').update(input).digest('hex');
}

export function isMongoUriConfigured(uri: string): boolean {
  const trimmed = uri.trim();
  return Boolean(trimmed && !PLACEHOLDER_URIS.has(trimmed));
}

export function sanitizeMongoError(err: unknown, uri = ''): string {
  let message = err instanceof Error ? err.message : String(err || 'Unknown MongoDB connection error.');
  if (uri && uri.trim().length > 3) {
    message = message.split(uri.trim()).join('[MONGODB_URI]');
  }
  message = message.replace(/(mongodb(?:\+srv)?:\/\/)([^:@/\s]+):([^@/\s]+)@/gi, '$1[REDACTED]:[REDACTED]@');
  return message.slice(0, 400);
}

async function ensureCollectionsAndSeed(db: Db, configHash: string): Promise<void> {
  if (seededConfigHash === configHash) return;

  const existingCols = await db.listCollections({}, { nameOnly: true }).toArray();
  const existingSet = new Set(existingCols.map((c) => c.name));

  for (const name of REQUIRED_COLLECTIONS) {
    if (!existingSet.has(name)) {
      try {
        await db.createCollection(name);
      } catch (err) {
        const code = (err as { code?: number })?.code;
        if (code !== 48) throw err;
      }
    }
  }

  const usersCol = db.collection('users');
  await usersCol.createIndex({ email: 1 }, { unique: true }).catch(() => undefined);

  const userCount = await usersCol.countDocuments();
  if (userCount === 0) {
    const demoPassword = (process.env.DEMO_USER_PASSWORD || 'CampusGenie@2026').trim() || 'CampusGenie@2026';
    const now = new Date().toISOString();

    await usersCol.insertMany([
      {
        uid: 'mongo-demo-student',
        email: 'student@campusgenie.edu',
        displayName: 'Aarav Sharma',
        role: 'student',
        department: 'Computer Science & Engineering',
        institution: 'CampusGenie University',
        campusId: 'STU-2026-001',
        passwordHash: hashPassword(demoPassword),
        createdAt: now,
      },
      {
        uid: 'mongo-demo-faculty',
        email: 'faculty@campusgenie.edu',
        displayName: 'Dr. Meera Nair',
        role: 'faculty',
        department: 'Computer Science & Engineering',
        institution: 'CampusGenie University',
        campusId: 'FAC-2026-104',
        passwordHash: hashPassword(demoPassword),
        createdAt: now,
      },
      {
        uid: 'mongo-demo-admin',
        email: 'admin@campusgenie.edu',
        displayName: 'Apoorva Patil',
        role: 'admin',
        department: 'Campus Administration',
        institution: 'CampusGenie University',
        campusId: 'ADM-2026-001',
        passwordHash: hashPassword(demoPassword),
        createdAt: now,
      },
    ]);
  }

  const noticesCol = db.collection('notices');
  if ((await noticesCol.countDocuments()) === 0) {
    const now = new Date().toISOString();
    await noticesCol.insertMany([
      {
        title: 'Spring End-Semester Examination Schedule Published',
        category: 'exams',
        department: 'Controller of Examinations',
        location: 'Academic Block A & B',
        effectiveDate: 'May 12 - May 24',
        summary:
          'Final examination hall allocations and seating charts for all undergraduate and postgraduate programs are now live.',
        authorUid: 'mongo-demo-admin',
        authorName: 'Apoorva Patil',
        authorRole: 'admin',
        published: true,
        createdAt: now,
      },
      {
        title: 'Central Library 24/7 Study Wing Extended for Finals',
        category: 'academic',
        department: 'University Library',
        location: 'Central Knowledge Commons',
        effectiveDate: 'Effective Immediately',
        summary:
          'Reading rooms and quiet group pods remain open around the clock with Campus ID access.',
        authorUid: 'mongo-demo-faculty',
        authorName: 'Dr. Meera Nair',
        authorRole: 'faculty',
        published: true,
        createdAt: now,
      },
      {
        title: 'Campus Placement Drive & Tech Career Fair',
        category: 'placements',
        department: 'Training & Placement Cell',
        location: 'Main Auditorium',
        effectiveDate: 'Friday · 10:00 AM',
        summary:
          'Pre-placement talks and technical resume clinics for final-year students across engineering and management.',
        authorUid: 'mongo-demo-admin',
        authorName: 'Apoorva Patil',
        authorRole: 'admin',
        published: true,
        createdAt: now,
      },
    ]);
  }

  const timetableCol = db.collection('timetable');
  if ((await timetableCol.countDocuments()) === 0) {
    await timetableCol.insertMany([
      {
        courseCode: 'CS301',
        courseTitle: 'Operating Systems & Kernel Design',
        day: 'Mon',
        startTime: '09:00',
        endTime: '10:15',
        room: 'LH-204',
        instructor: 'Dr. Meera Nair',
        department: 'Computer Science & Engineering',
        ownerUid: 'mongo-demo-student',
      },
      {
        courseCode: 'CS305',
        courseTitle: 'Database Management Systems',
        day: 'Tue',
        startTime: '10:30',
        endTime: '11:45',
        room: 'LH-108',
        instructor: 'Prof. Rohan Kulkarni',
        department: 'Computer Science & Engineering',
        ownerUid: 'mongo-demo-student',
      },
      {
        courseCode: 'AI402',
        courseTitle: 'Applied Machine Learning & RAG',
        day: 'Wed',
        startTime: '14:00',
        endTime: '15:30',
        room: 'AI Lab 3',
        instructor: 'Dr. Meera Nair',
        department: 'Computer Science & Engineering',
        ownerUid: 'mongo-demo-student',
      },
      {
        courseCode: 'CS391',
        courseTitle: 'Distributed Cloud Systems Lab',
        day: 'Thu',
        startTime: '11:00',
        endTime: '13:00',
        room: 'Systems Lab 1',
        instructor: 'Dr. Kavita Rao',
        department: 'Computer Science & Engineering',
        ownerUid: 'mongo-demo-student',
      },
      {
        courseCode: 'HS201',
        courseTitle: 'Engineering Ethics & Communication',
        day: 'Fri',
        startTime: '09:30',
        endTime: '10:45',
        room: 'Seminar Hall B',
        instructor: 'Prof. Ananya Sen',
        department: 'Humanities & Management',
        ownerUid: 'mongo-demo-student',
      },
    ]);
  }

  const campusInfoCol = db.collection('campus_info');
  if ((await campusInfoCol.countDocuments()) === 0) {
    await campusInfoCol.insertMany([
      {
        title: 'Central Library & Digital Archive',
        category: 'library',
        location: 'Knowledge Commons, North Quad',
        hours: '07:00 AM - 11:00 PM (24/7 during finals)',
        contactEmail: 'library@campusgenie.edu',
        summary: '120,000+ physical volumes, IEEE/ACM digital subscriptions, and quiet collaborative study zones.',
      },
      {
        title: 'Student Hostels & Mess Dining',
        category: 'hostel',
        location: 'East & West Residential Blocks',
        hours: 'Breakfast 07:30-09:30 · Lunch 12:30-14:30 · Dinner 19:30-21:30',
        contactEmail: 'hostel.warden@campusgenie.edu',
        summary: 'High-speed Wi-Fi, 24/7 security desk, laundry rooms, and nutritious rotating weekly menus.',
      },
      {
        title: 'Tuition, Fees & Scholarship Office',
        category: 'fees',
        location: 'Admin Block, Ground Floor Counter 2',
        hours: 'Mon - Fri · 09:30 AM - 04:30 PM',
        contactEmail: 'accounts@campusgenie.edu',
        summary: 'Semester fee challans, merit scholarship disbursements, and educational loan documentation.',
      },
      {
        title: 'Training & Placement Cell',
        category: 'placement',
        location: 'Career Center, Innovation Tower',
        hours: 'Mon - Sat · 09:00 AM - 05:30 PM',
        contactEmail: 'placements@campusgenie.edu',
        summary: 'On-campus recruitment drives, summer internship matching, and mock technical interviews.',
      },
    ]);
  }

  seededConfigHash = configHash;
}

export async function connectToMongoDatabase(): Promise<{
  db: Db;
  databaseName: string;
  reused: boolean;
}> {
  const cfg = getConnectionEnvConfig();
  const uri = cfg.mongodbUri;
  const dbName = cfg.dbName || 'campusgenie';

  if (!isMongoUriConfigured(uri)) {
    throw new Error('MONGODB_URI is not configured in server Secrets / environment variables.');
  }

  if (!/^mongodb(\+srv)?:\/\//i.test(uri)) {
    throw new Error('MONGODB_URI format is invalid. Expected a mongodb:// or mongodb+srv:// connection string.');
  }

  const configHash = hashString(`${uri}::${dbName}`);

  if (activeClient && activeConfigHash === configHash) {
    const db = activeClient.db(dbName);
    await ensureCollectionsAndSeed(db, configHash);
    return { db, databaseName: dbName, reused: true };
  }

  if (pendingConnect && activeConfigHash === configHash) {
    const result = await pendingConnect;
    await ensureCollectionsAndSeed(result.db, configHash);
    return { db: result.db, databaseName: dbName, reused: true };
  }

  if (activeClient) {
    await activeClient.close().catch(() => undefined);
    activeClient = null;
    seededConfigHash = null;
  }

  activeConfigHash = configHash;
  activeDatabaseName = dbName;

  pendingConnect = (async () => {
    const client = new MongoClient(uri, {
      serverSelectionTimeoutMS: 5000,
      connectTimeoutMS: 5000,
      socketTimeoutMS: 8000,
      maxPoolSize: 10,
    });
    try {
      await client.connect();
      const db = client.db(dbName);
      await db.admin().ping();
      await ensureCollectionsAndSeed(db, configHash);
      activeClient = client;
      return { db, reused: false };
    } catch (err) {
      await client.close().catch(() => undefined);
      throw err;
    }
  })();

  try {
    const { db, reused } = await pendingConnect;
    return { db, databaseName: dbName, reused };
  } catch (err) {
    activeConfigHash = null;
    seededConfigHash = null;
    activeClient = null;
    throw err;
  } finally {
    pendingConnect = null;
  }
}

export async function pingMongoDatabase(): Promise<{
  connected: boolean;
  databaseName: string;
  reusedConnection: boolean;
  responseTimeMs: number;
  collectionCount: number;
  collections: string[];
  counts: Record<RequiredCollectionName, number>;
}> {
  const startedAt = performance.now();
  const { db, databaseName, reused } = await connectToMongoDatabase();
  await db.admin().ping();

  const existing = await db.listCollections({}, { nameOnly: true }).toArray();
  const collectionNames = existing.map((c) => c.name);

  const [users, notices, timetable, campus_info] = await Promise.all([
    db.collection('users').countDocuments(),
    db.collection('notices').countDocuments(),
    db.collection('timetable').countDocuments(),
    db.collection('campus_info').countDocuments(),
  ]);

  const responseTimeMs = Math.max(1, Math.round(performance.now() - startedAt));

  return {
    connected: true,
    databaseName: activeDatabaseName || databaseName,
    reusedConnection: reused,
    responseTimeMs,
    collectionCount: collectionNames.length,
    collections: collectionNames,
    counts: { users, notices, timetable, campus_info },
  };
}

export async function closeMongoClientForTests(): Promise<void> {
  pendingConnect = null;
  activeConfigHash = null;
  seededConfigHash = null;
  if (activeClient) {
    await activeClient.close().catch(() => undefined);
    activeClient = null;
  }
}
