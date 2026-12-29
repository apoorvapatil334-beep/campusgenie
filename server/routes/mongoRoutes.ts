import { Router } from 'express';
import { ObjectId } from 'mongodb';
import { requireFirebaseAuth } from '../middleware/firebaseAuth.js';
import { createRateLimiter } from '../middleware/rateLimiter.js';
import { requireAdmin } from '../middleware/requireAdmin.js';
import {
  REQUIRED_COLLECTIONS,
  connectToMongoDatabase,
  pingMongoDatabase,
  sanitizeMongoError,
} from '../db/mongoClient.js';
import { signMongoSessionToken, verifyPassword } from '../services/sessionToken.js';
import { getConnectionEnvConfig } from '../config/env.js';

export const mongoRouter = Router();

const generalMongoLimiter = createRateLimiter({
  windowMs: 60_000,
  maxRequests: 60,
});

const loginLimiter = createRateLimiter({
  windowMs: 60_000,
  maxRequests: 20,
});

const VALID_DAYS = new Set(['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']);
const VALID_ROLES = new Set(['student', 'faculty', 'admin']);

function safeId(value: unknown): string {
  if (value instanceof ObjectId) return value.toHexString();
  return typeof value === 'string' ? value : String(value ?? '');
}

mongoRouter.get('/health', generalMongoLimiter, async (_req, res) => {
  const cfg = getConnectionEnvConfig();
  try {
    const ping = await pingMongoDatabase();
    return res.status(200).json({
      ok: true,
      status: 'MongoDB Connected',
      message: 'MongoDB Connected',
      database: ping.databaseName,
      responseTimeMs: ping.responseTimeMs,
      reusedConnection: ping.reusedConnection,
      collections: REQUIRED_COLLECTIONS,
      counts: ping.counts,
      timestamp: new Date().toISOString(),
    });
  } catch (err) {
    const exactError = sanitizeMongoError(err, cfg.mongodbUri);
    return res.status(503).json({
      ok: false,
      status: 'MongoDB Connection Error',
      message: exactError,
      error: exactError,
      database: cfg.dbName || 'campusgenie',
      timestamp: new Date().toISOString(),
    });
  }
});

mongoRouter.post('/login', loginLimiter, async (req, res, next) => {
  try {
    const { email, password, role } = req.body ?? {};
    if (typeof email !== 'string' || typeof password !== 'string') {
      return res.status(400).json({ error: 'Email and password must be valid text values.' });
    }

    const normalizedEmail = email.trim().toLowerCase();
    if (!normalizedEmail || !password) {
      return res.status(400).json({ error: 'Email and password are required.' });
    }

    if (role !== undefined && (typeof role !== 'string' || !VALID_ROLES.has(role))) {
      return res.status(400).json({ error: 'Invalid role specified.' });
    }

    const { db } = await connectToMongoDatabase();
    const userDoc = await db.collection('users').findOne<{
      _id: ObjectId;
      uid?: string;
      email: string;
      displayName?: string;
      role?: 'student' | 'faculty' | 'admin';
      department?: string;
      institution?: string;
      campusId?: string;
      passwordHash?: string;
    }>({ email: normalizedEmail });

    if (!userDoc || typeof userDoc.passwordHash !== 'string' || !verifyPassword(password, userDoc.passwordHash)) {
      return res.status(401).json({ error: 'Invalid email or password.' });
    }

    const userRole =
      userDoc.role === 'admin' || userDoc.role === 'faculty' || userDoc.role === 'student'
        ? userDoc.role
        : 'student';

    if (role && userRole !== role) {
      return res.status(403).json({
        error: `This account is registered as ${userRole}, not ${role}.`,
      });
    }

    const uid = userDoc.uid || safeId(userDoc._id);
    const displayName = userDoc.displayName || normalizedEmail.split('@')[0] || 'Campus Member';
    const department = userDoc.department || 'General Studies';
    const institution = userDoc.institution || 'CampusGenie University';
    const campusId = userDoc.campusId || `CG-${uid.slice(-6).toUpperCase()}`;

    const token = signMongoSessionToken({
      uid,
      email: userDoc.email,
      role: userRole,
      displayName,
      department,
      institution,
      campusId,
    });

    return res.status(200).json({
      ok: true,
      token,
      user: {
        uid,
        email: userDoc.email,
        displayName,
        role: userRole,
        department,
        institution,
        campusId,
      },
    });
  } catch (err) {
    const cfg = getConnectionEnvConfig();
    const msg = sanitizeMongoError(err, cfg.mongodbUri);
    if (msg.includes('MONGODB_URI')) {
      return res.status(503).json({ error: msg });
    }
    next(err);
  }
});

mongoRouter.get('/notices', generalMongoLimiter, async (req, res) => {
  const cfg = getConnectionEnvConfig();
  try {
    const { db } = await connectToMongoDatabase();
    const categoryParam = typeof req.query.category === 'string' ? req.query.category.trim() : '';
    const limitParam = typeof req.query.limit === 'string' ? Number.parseInt(req.query.limit, 10) : 50;
    const safeLimit = Number.isFinite(limitParam) ? Math.min(100, Math.max(1, limitParam)) : 50;

    const filter: Record<string, unknown> = { published: { $ne: false } };
    if (categoryParam && categoryParam !== 'all') {
      filter.category = categoryParam.slice(0, 60);
    }

    const docs = await db
      .collection('notices')
      .find(filter)
      .sort({ createdAt: -1 })
      .limit(safeLimit)
      .toArray();

    const notices = docs.map((doc) => ({
      id: safeId(doc._id),
      title: String(doc.title || ''),
      category: String(doc.category || 'academic'),
      department: String(doc.department || 'Campus Administration'),
      location: String(doc.location || 'Main Campus'),
      effectiveDate: String(doc.effectiveDate || 'Effective Immediately'),
      summary: String(doc.summary || ''),
      authorUid: String(doc.authorUid || ''),
      authorName: String(doc.authorName || 'Campus Administration'),
      authorRole: String(doc.authorRole || 'admin'),
      published: doc.published !== false,
      createdAt: String(doc.createdAt || ''),
    }));

    return res.status(200).json({ ok: true, source: 'mongodb', notices });
  } catch (err) {
    return res.status(503).json({
      ok: false,
      error: sanitizeMongoError(err, cfg.mongodbUri),
      notices: [],
    });
  }
});

mongoRouter.post('/notices', generalMongoLimiter, requireFirebaseAuth, async (req, res) => {
  const role = req.authUser?.role;
  if (role !== 'faculty' && role !== 'admin') {
    return res.status(403).json({
      error: 'Only Faculty and Administrator accounts can publish campus notices.',
    });
  }

  const {
    title,
    category = 'academic',
    department = 'Campus Administration',
    location = 'Main Campus',
    effectiveDate = 'Effective Immediately',
    summary,
    authorName,
  } = req.body ?? {};

  if (typeof title !== 'string' || !title.trim() || typeof summary !== 'string' || !summary.trim()) {
    return res.status(400).json({ error: 'Notice title and summary are required.' });
  }

  const cfg = getConnectionEnvConfig();
  try {
    const { db } = await connectToMongoDatabase();
    const record = {
      title: title.trim().slice(0, 160),
      category: typeof category === 'string' && category.trim() ? category.trim().slice(0, 40) : 'academic',
      department:
        typeof department === 'string' && department.trim()
          ? department.trim().slice(0, 100)
          : 'Campus Administration',
      location: typeof location === 'string' && location.trim() ? location.trim().slice(0, 120) : 'Main Campus',
      effectiveDate:
        typeof effectiveDate === 'string' && effectiveDate.trim()
          ? effectiveDate.trim().slice(0, 80)
          : 'Effective Immediately',
      summary: summary.trim().slice(0, 2000),
      authorUid: req.authUser?.uid || '',
      authorName:
        typeof authorName === 'string' && authorName.trim()
          ? authorName.trim().slice(0, 100)
          : req.authUser?.email || 'Campus Staff',
      authorRole: role,
      published: true,
      createdAt: new Date().toISOString(),
    };

    const insertRes = await db.collection('notices').insertOne(record);
    return res.status(201).json({
      ok: true,
      notice: {
        id: safeId(insertRes.insertedId),
        ...record,
      },
    });
  } catch (err) {
    return res.status(503).json({ error: sanitizeMongoError(err, cfg.mongodbUri) });
  }
});

mongoRouter.get('/timetable', generalMongoLimiter, async (req, res) => {
  const cfg = getConnectionEnvConfig();
  try {
    const { db } = await connectToMongoDatabase();
    const dayParam = typeof req.query.day === 'string' ? req.query.day.trim() : '';
    const deptParam = typeof req.query.department === 'string' ? req.query.department.trim() : '';

    const filter: Record<string, unknown> = {};
    if (dayParam && VALID_DAYS.has(dayParam)) {
      filter.day = dayParam;
    }
    if (deptParam) {
      filter.department = deptParam.slice(0, 120);
    }

    const docs = await db.collection('timetable').find(filter).limit(100).toArray();
    const timetable = docs.map((doc) => ({
      id: safeId(doc._id),
      courseCode: String(doc.courseCode || ''),
      courseTitle: String(doc.courseTitle || ''),
      day: String(doc.day || 'Mon'),
      startTime: String(doc.startTime || '09:00'),
      endTime: String(doc.endTime || '10:00'),
      room: String(doc.room || ''),
      instructor: String(doc.instructor || ''),
      department: String(doc.department || 'Computer Science & Engineering'),
      ownerUid: String(doc.ownerUid || ''),
    }));

    return res.status(200).json({ ok: true, source: 'mongodb', timetable });
  } catch (err) {
    return res.status(503).json({
      ok: false,
      error: sanitizeMongoError(err, cfg.mongodbUri),
      timetable: [],
    });
  }
});

mongoRouter.post('/timetable', generalMongoLimiter, requireFirebaseAuth, async (req, res) => {
  const {
    courseCode,
    courseTitle,
    day = 'Mon',
    startTime = '09:00',
    endTime = '10:15',
    room = '',
    instructor = '',
    department = 'Computer Science & Engineering',
  } = req.body ?? {};

  if (typeof courseCode !== 'string' || !courseCode.trim() || typeof courseTitle !== 'string' || !courseTitle.trim()) {
    return res.status(400).json({ error: 'Course code and course title are required.' });
  }

  const safeDay = typeof day === 'string' && VALID_DAYS.has(day) ? day : 'Mon';
  const cfg = getConnectionEnvConfig();

  try {
    const { db } = await connectToMongoDatabase();
    const record = {
      courseCode: courseCode.trim().slice(0, 32).toUpperCase(),
      courseTitle: courseTitle.trim().slice(0, 140),
      day: safeDay,
      startTime: typeof startTime === 'string' ? startTime.trim().slice(0, 20) : '09:00',
      endTime: typeof endTime === 'string' ? endTime.trim().slice(0, 20) : '10:15',
      room: typeof room === 'string' ? room.trim().slice(0, 80) : '',
      instructor: typeof instructor === 'string' ? instructor.trim().slice(0, 100) : '',
      department: typeof department === 'string' ? department.trim().slice(0, 100) : 'General Studies',
      ownerUid: req.authUser?.uid || '',
      createdAt: new Date().toISOString(),
    };

    const insertRes = await db.collection('timetable').insertOne(record);
    return res.status(201).json({
      ok: true,
      entry: {
        id: safeId(insertRes.insertedId),
        ...record,
      },
    });
  } catch (err) {
    return res.status(503).json({ error: sanitizeMongoError(err, cfg.mongodbUri) });
  }
});

mongoRouter.delete('/timetable/:id', generalMongoLimiter, requireFirebaseAuth, async (req, res) => {
  const id = req.params.id;
  if (!id || !ObjectId.isValid(id)) {
    return res.status(400).json({ error: 'Invalid timetable entry ID.' });
  }

  const cfg = getConnectionEnvConfig();
  try {
    const { db } = await connectToMongoDatabase();
    const filter: Record<string, unknown> = { _id: new ObjectId(id) };
    if (req.authUser?.role !== 'admin') {
      filter.$or = [
        { ownerUid: req.authUser?.uid },
        { ownerUid: 'mongo-demo-student' },
      ];
    }
    const result = await db.collection('timetable').deleteOne(filter);
    if (result.deletedCount === 0) {
      return res.status(404).json({ error: 'Timetable entry not found or permission denied.' });
    }
    return res.status(200).json({ ok: true });
  } catch (err) {
    return res.status(503).json({ error: sanitizeMongoError(err, cfg.mongodbUri) });
  }
});

mongoRouter.get('/campus-info', generalMongoLimiter, async (_req, res) => {
  const cfg = getConnectionEnvConfig();
  try {
    const { db } = await connectToMongoDatabase();
    const docs = await db.collection('campus_info').find({}).limit(50).toArray();
    const campusInfo = docs.map((doc) => ({
      id: safeId(doc._id),
      title: String(doc.title || ''),
      category: String(doc.category || 'general'),
      location: String(doc.location || ''),
      hours: String(doc.hours || ''),
      contactEmail: String(doc.contactEmail || ''),
      summary: String(doc.summary || ''),
    }));
    return res.status(200).json({ ok: true, source: 'mongodb', campusInfo });
  } catch (err) {
    return res.status(503).json({
      ok: false,
      error: sanitizeMongoError(err, cfg.mongodbUri),
      campusInfo: [],
    });
  }
});

mongoRouter.get(
  '/admin/mongo-summary',
  generalMongoLimiter,
  requireFirebaseAuth,
  requireAdmin,
  async (_req, res) => {
    const cfg = getConnectionEnvConfig();
    try {
      const { db, databaseName } = await connectToMongoDatabase();
      const [userDocs, noticeCount, timetableCount, campusInfoCount] = await Promise.all([
        db
          .collection('users')
          .find({}, { projection: { passwordHash: 0 } })
          .limit(100)
          .toArray(),
        db.collection('notices').countDocuments(),
        db.collection('timetable').countDocuments(),
        db.collection('campus_info').countDocuments(),
      ]);

      const users = userDocs.map((u) => ({
        uid: String(u.uid || safeId(u._id)),
        email: String(u.email || ''),
        displayName: String(u.displayName || 'Campus Member'),
        role: (u.role === 'admin' || u.role === 'faculty' || u.role === 'student'
          ? u.role
          : 'student') as 'student' | 'faculty' | 'admin',
        department: String(u.department || 'General Studies'),
        institution: String(u.institution || 'CampusGenie University'),
        campusId: String(u.campusId || ''),
        createdAt: String(u.createdAt || ''),
      }));

      return res.status(200).json({
        ok: true,
        database: databaseName,
        counts: {
          users: users.length,
          notices: noticeCount,
          timetable: timetableCount,
          campus_info: campusInfoCount,
        },
        users,
      });
    } catch (err) {
      return res.status(503).json({
        ok: false,
        error: sanitizeMongoError(err, cfg.mongodbUri),
      });
    }
  },
);
