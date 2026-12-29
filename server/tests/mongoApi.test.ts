import { strict as assert } from 'assert';
import express from 'express';
import http from 'http';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { closeMongoClientForTests } from '../db/mongoClient.js';
import { errorHandler } from '../middleware/errorHandler.js';
import { mongoRouter } from '../routes/mongoRoutes.js';

async function jsonReq(
  baseUrl: string,
  method: 'GET' | 'POST' | 'DELETE',
  path: string,
  options: { body?: unknown; token?: string } = {},
) {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (options.token) {
    headers.Authorization = `Bearer ${options.token}`;
  }
  const res = await fetch(`${baseUrl}${path}`, {
    method,
    headers,
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
  });
  const body = (await res.json()) as Record<string, unknown>;
  return { status: res.status, body };
}

async function runMongoApiTests() {
  console.log('[CampusGenie MongoDB API Test Suite] Starting tests...');
  const origUri = process.env.MONGODB_URI;
  const origDb = process.env.DB_NAME;

  const app = express();
  app.use(express.json());
  app.use('/api', mongoRouter);
  app.use(errorHandler);

  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const addr = server.address();
  assert.ok(addr && typeof addr === 'object');
  const baseUrl = `http://127.0.0.1:${addr.port}`;

  let mongod: MongoMemoryServer | null = null;

  try {
    // 1. Missing MONGODB_URI reports exact error cleanly on /api/health
    await closeMongoClientForTests();
    process.env.MONGODB_URI = '';
    process.env.DB_NAME = 'campusgenie';

    const downHealth = await jsonReq(baseUrl, 'GET', '/api/health');
    assert.equal(downHealth.status, 503);
    assert.equal(downHealth.body.ok, false);
    assert.ok(String(downHealth.body.error || '').includes('MONGODB_URI'));
    console.log('✓ Test 1: /api/health reports exact error when MONGODB_URI is missing');

    // 2. Start MongoMemoryServer and test live collections + demo seeding
    mongod = await MongoMemoryServer.create({
      instance: { launchTimeout: 10000 } as Record<string, unknown>,
    });
    await closeMongoClientForTests();
    process.env.MONGODB_URI = mongod.getUri();
    process.env.DB_NAME = 'campusgenie';

    const upHealth = await jsonReq(baseUrl, 'GET', '/api/health');
    assert.equal(upHealth.status, 200);
    assert.equal(upHealth.body.ok, true);
    assert.equal(upHealth.body.status, 'MongoDB Connected');
    assert.equal(upHealth.body.database, 'campusgenie');
    const counts = upHealth.body.counts as Record<string, number>;
    assert.equal(counts.users, 3);
    assert.ok(counts.notices >= 3);
    assert.ok(counts.timetable >= 5);
    assert.ok(counts.campus_info >= 4);
    console.log('✓ Test 2: /api/health connects to campusgenie, creates collections, and seeds demo data');

    // 3. /api/login for student, faculty, admin + security checks
    const badLogin = await jsonReq(baseUrl, 'POST', '/api/login', {
      body: { email: 'student@campusgenie.edu', password: 'WrongPassword!' },
    });
    assert.equal(badLogin.status, 401);

    const noSqlInjectionAttempt = await jsonReq(baseUrl, 'POST', '/api/login', {
      body: { email: { $ne: '' }, password: 'CampusGenie@2026' },
    });
    assert.equal(noSqlInjectionAttempt.status, 400);

    const studentLogin = await jsonReq(baseUrl, 'POST', '/api/login', {
      body: { email: 'student@campusgenie.edu', password: 'CampusGenie@2026' },
    });
    assert.equal(studentLogin.status, 200);
    assert.equal((studentLogin.body.user as Record<string, unknown>).role, 'student');
    assert.equal('passwordHash' in (studentLogin.body.user as Record<string, unknown>), false);
    const studentToken = String(studentLogin.body.token);

    const roleMismatch = await jsonReq(baseUrl, 'POST', '/api/login', {
      body: { email: 'student@campusgenie.edu', password: 'CampusGenie@2026', role: 'admin' },
    });
    assert.equal(roleMismatch.status, 403);

    const facultyLogin = await jsonReq(baseUrl, 'POST', '/api/login', {
      body: { email: 'faculty@campusgenie.edu', password: 'CampusGenie@2026', role: 'faculty' },
    });
    assert.equal(facultyLogin.status, 200);
    const facultyToken = String(facultyLogin.body.token);

    const adminLogin = await jsonReq(baseUrl, 'POST', '/api/login', {
      body: { email: 'admin@campusgenie.edu', password: 'CampusGenie@2026', role: 'admin' },
    });
    assert.equal(adminLogin.status, 200);
    const adminToken = String(adminLogin.body.token);
    console.log('✓ Test 3: /api/login authenticates student/faculty/admin and blocks bad credentials/injection');

    // 4. GET/POST /api/notices role enforcement
    const unauthNotice = await jsonReq(baseUrl, 'POST', '/api/notices', {
      body: { title: 'Test', summary: 'Blocked' },
    });
    assert.equal(unauthNotice.status, 401);

    const studentNotice = await jsonReq(baseUrl, 'POST', '/api/notices', {
      token: studentToken,
      body: { title: 'Test', summary: 'Blocked for student' },
    });
    assert.equal(studentNotice.status, 403);

    const facultyNotice = await jsonReq(baseUrl, 'POST', '/api/notices', {
      token: facultyToken,
      body: {
        title: 'AI Lab Workshop on Friday',
        category: 'events',
        department: 'Computer Science & Engineering',
        summary: 'Bring laptops for vector search practice.',
      },
    });
    assert.equal(facultyNotice.status, 201);

    const allNotices = await jsonReq(baseUrl, 'GET', '/api/notices');
    assert.equal(allNotices.status, 200);
    const noticeList = allNotices.body.notices as Array<Record<string, unknown>>;
    assert.ok(noticeList.some((n) => n.title === 'AI Lab Workshop on Friday'));
    console.log('✓ Test 4: GET & POST /api/notices enforce roles and persist to MongoDB');

    // 5. GET /api/timetable, GET /api/campus-info, GET /api/admin/mongo-summary
    const ttRes = await jsonReq(baseUrl, 'GET', '/api/timetable');
    assert.equal(ttRes.status, 200);
    assert.ok((ttRes.body.timetable as unknown[]).length >= 5);

    const infoRes = await jsonReq(baseUrl, 'GET', '/api/campus-info');
    assert.equal(infoRes.status, 200);
    assert.ok((infoRes.body.campusInfo as unknown[]).length >= 4);

    const studentAdminSummary = await jsonReq(baseUrl, 'GET', '/api/admin/mongo-summary', {
      token: studentToken,
    });
    assert.equal(studentAdminSummary.status, 403);

    const adminSummary = await jsonReq(baseUrl, 'GET', '/api/admin/mongo-summary', {
      token: adminToken,
    });
    assert.equal(adminSummary.status, 200);
    const adminUsers = adminSummary.body.users as Array<Record<string, unknown>>;
    assert.equal(adminUsers.length, 3);
    assert.equal(adminUsers.some((u) => 'passwordHash' in u), false);
    console.log('✓ Test 5: /api/timetable, /api/campus-info, and /api/admin/mongo-summary passed');

    console.log('[CampusGenie MongoDB API Test Suite] All automated tests passed!');
  } finally {
    await closeMongoClientForTests();
    if (mongod) {
      await mongod.stop().catch(() => undefined);
    }
    await new Promise<void>((resolve, reject) => server.close((err) => (err ? reject(err) : resolve())));
    if (origUri === undefined) delete process.env.MONGODB_URI;
    else process.env.MONGODB_URI = origUri;
    if (origDb === undefined) delete process.env.DB_NAME;
    else process.env.DB_NAME = origDb;
  }
}

runMongoApiTests().catch((err) => {
  console.error('[CampusGenie MongoDB API Test Suite] FAILED:', err);
  process.exit(1);
});
