import { strict as assert } from 'assert';
import express from 'express';
import http from 'http';
import { errorHandler } from '../middleware/errorHandler.js';
import { requireAdmin } from '../middleware/requireAdmin.js';
import { adminConnectionRouter } from '../routes/adminConnectionRoutes.js';
import {
  getConnectionsStatusSnapshot,
  resetCachedConnectionStateForTests,
  sanitizeConnectionError,
  testMongoConnection,
  testPineconeConnection,
  type PineconeClientLike,
} from '../services/connectionService.js';

function saveEnv() {
  return {
    MONGODB_URI: process.env.MONGODB_URI,
    DB_NAME: process.env.DB_NAME,
    PINECONE_API_KEY: process.env.PINECONE_API_KEY,
    PINECONE_INDEX_NAME: process.env.PINECONE_INDEX_NAME,
  };
}

function restoreEnv(saved: ReturnType<typeof saveEnv>) {
  for (const [key, val] of Object.entries(saved)) {
    if (val === undefined) {
      delete process.env[key];
    } else {
      process.env[key] = val;
    }
  }
}

async function jsonRequest(
  baseUrl: string,
  method: 'GET' | 'POST',
  path: string,
  headers: Record<string, string> = {},
): Promise<{ status: number; headers: Headers; body: Record<string, unknown> }> {
  const res = await fetch(`${baseUrl}${path}`, {
    method,
    headers,
  });
  const body = (await res.json()) as Record<string, unknown>;
  return { status: res.status, headers: res.headers, body };
}

async function runTests() {
  console.log('[CampusGenie Connections Test Suite] Starting verification...');
  const originalEnv = saveEnv();

  try {
    // -------------------------------------------------------------------------
    // Test 1: Initial Snapshot (NOT TESTED) & No Secret Exposure
    // -------------------------------------------------------------------------
    await resetCachedConnectionStateForTests();
    process.env.MONGODB_URI = 'mongodb+srv://user:TopSecretPass@cluster0.example.mongodb.net';
    process.env.DB_NAME = 'campusgenie';
    process.env.PINECONE_API_KEY = 'pcsk_super_secret_pinecone_key_value';
    process.env.PINECONE_INDEX_NAME = 'campusgenie-knowledge';

    const initialSnapshot = getConnectionsStatusSnapshot();
    assert.equal(initialSnapshot.overallStatus, 'NOT TESTED');
    assert.equal(initialSnapshot.services.mongodb.status, 'NOT TESTED');
    assert.equal(initialSnapshot.services.mongodb.targetName, 'campusgenie');
    assert.equal(initialSnapshot.services.mongodb.configured, true);
    assert.equal(initialSnapshot.services.pinecone.status, 'NOT TESTED');
    assert.equal(initialSnapshot.services.pinecone.targetName, 'campusgenie-knowledge');
    assert.equal(initialSnapshot.services.pinecone.configured, true);

    const serializedInitial = JSON.stringify(initialSnapshot);
    assert.equal(serializedInitial.includes('TopSecretPass'), false);
    assert.equal(serializedInitial.includes('pcsk_super_secret_pinecone_key_value'), false);
    console.log('✓ Test 1: Initial status & zero secret exposure passed');

    // -------------------------------------------------------------------------
    // Test 2: Missing / Placeholder Environment Variables
    // -------------------------------------------------------------------------
    await resetCachedConnectionStateForTests();
    process.env.MONGODB_URI = 'YOUR_MONGODB_CONNECTION_STRING';
    process.env.PINECONE_API_KEY = '';

    const missingMongo = await testMongoConnection();
    assert.equal(missingMongo.status, 'CONNECTION FAILED');
    assert.equal(missingMongo.configured, false);
    assert.ok(missingMongo.error?.includes('MONGODB_URI'));

    const missingPinecone = await testPineconeConnection();
    assert.equal(missingPinecone.status, 'CONNECTION FAILED');
    assert.equal(missingPinecone.configured, false);
    assert.ok(missingPinecone.error?.includes('PINECONE_API_KEY'));
    console.log('✓ Test 2: Missing & placeholder env variable handling passed');

    // -------------------------------------------------------------------------
    // Test 3: Malformed / Unreachable MongoDB URI & Secret Sanitization
    // -------------------------------------------------------------------------
    await resetCachedConnectionStateForTests();
    process.env.MONGODB_URI = 'https://not-a-mongo-uri.invalid';
    const malformedMongo = await testMongoConnection();
    assert.equal(malformedMongo.status, 'CONNECTION FAILED');
    assert.ok(malformedMongo.error?.includes('mongodb://'));

    const sanitized = sanitizeConnectionError(
      new Error('Failed for mongodb+srv://adminUser:MySecretPass99@cluster.mongodb.net and Api-Key: pcsk_abc123'),
      ['pcsk_abc123'],
    );
    assert.equal(sanitized.includes('MySecretPass99'), false);
    assert.equal(sanitized.includes('pcsk_abc123'), false);

    // Unreachable closed local port with short timeout (verify no credential leak)
    process.env.MONGODB_URI = 'mongodb://dbadmin:UltraSecret99@127.0.0.1:1/campusgenie';
    const unreachableMongo = await testMongoConnection();
    assert.equal(unreachableMongo.status, 'CONNECTION FAILED');
    assert.equal(JSON.stringify(unreachableMongo).includes('UltraSecret99'), false);
    console.log('✓ Test 3: Invalid MongoDB credentials/URI & secret sanitization passed');

    // -------------------------------------------------------------------------
    // Test 4: Pinecone Success, 401 Invalid API Key, 404 Index Missing, Not Ready
    // -------------------------------------------------------------------------
    await resetCachedConnectionStateForTests();
    process.env.PINECONE_API_KEY = 'pcsk_test_fake_key_999';
    process.env.PINECONE_INDEX_NAME = 'campusgenie-knowledge';

    // 4a: Invalid API key (401)
    const unauthorizedClient: PineconeClientLike = {
      describeIndex: async () => {
        const err = Object.assign(new Error('401 Unauthorized for pcsk_test_fake_key_999'), { status: 401 });
        throw err;
      },
      index: () => ({
        describeIndexStats: async () => ({}),
      }),
    };
    const invalidKeyRes = await testPineconeConnection({ clientFactory: () => unauthorizedClient });
    assert.equal(invalidKeyRes.status, 'CONNECTION FAILED');
    assert.ok(invalidKeyRes.error?.includes('PINECONE_API_KEY'));
    assert.equal(JSON.stringify(invalidKeyRes).includes('pcsk_test_fake_key_999'), false);

    // 4b: Index Not Found (404)
    const missingIndexClient: PineconeClientLike = {
      describeIndex: async () => {
        const err = Object.assign(new Error('Index not found'), { status: 404 });
        throw err;
      },
      index: () => ({
        describeIndexStats: async () => ({}),
      }),
    };
    const notFoundRes = await testPineconeConnection({ clientFactory: () => missingIndexClient });
    assert.equal(notFoundRes.status, 'CONNECTION FAILED');
    assert.ok(notFoundRes.error?.includes('campusgenie-knowledge'));

    // 4c: Index Initializing (not ready)
    const initializingClient: PineconeClientLike = {
      describeIndex: async () => ({
        name: 'campusgenie-knowledge',
        status: { ready: false, state: 'Initializing' },
      }),
      index: () => ({
        describeIndexStats: async () => ({}),
      }),
    };
    const initRes = await testPineconeConnection({ clientFactory: () => initializingClient });
    assert.equal(initRes.status, 'CONNECTION FAILED');
    assert.ok(initRes.error?.includes('Initializing'));

    // 4d: Connected with live index stats
    const healthyClient: PineconeClientLike = {
      describeIndex: async (name) => ({
        name,
        dimension: 768,
        metric: 'cosine',
        host: 'campusgenie-knowledge-test.svc.pinecone.io',
        status: { ready: true, state: 'Ready' },
      }),
      index: () => ({
        describeIndexStats: async () => ({
          dimension: 768,
          indexFullness: 0.04,
          totalRecordCount: 1280,
          namespaces: { handbook: { recordCount: 800 }, syllabus: { recordCount: 480 } },
        }),
      }),
    };
    const connectedPinecone = await testPineconeConnection({ clientFactory: () => healthyClient });
    assert.equal(connectedPinecone.status, 'CONNECTED');
    assert.equal(connectedPinecone.pineconeStats?.totalRecordCount, 1280);
    assert.equal(connectedPinecone.pineconeStats?.namespaceCount, 2);
    assert.equal(connectedPinecone.pineconeStats?.dimension, 768);
    assert.ok(typeof connectedPinecone.responseTimeMs === 'number' && connectedPinecone.responseTimeMs >= 1);
    assert.ok(Boolean(connectedPinecone.testedAt));
    console.log('✓ Test 4: Pinecone auth failure, missing index, readiness, and connected stats passed');

    // -------------------------------------------------------------------------
    // Test 5: Real MongoDB Atlas Ping & Pooled Connection Reuse (via MongoMemoryServer if available)
    // -------------------------------------------------------------------------
    let mongoMemoryStarted = false;
    try {
      const { MongoMemoryServer } = await import('mongodb-memory-server');
      const mongod = await MongoMemoryServer.create({
        instance: { launchTimeout: 8000 } as Record<string, unknown>,
      });
      mongoMemoryStarted = true;
      try {
        await resetCachedConnectionStateForTests();
        process.env.MONGODB_URI = mongod.getUri();
        process.env.DB_NAME = 'campusgenie';

        const firstPing = await testMongoConnection();
        assert.equal(firstPing.status, 'CONNECTED');
        assert.equal(firstPing.mongoDetails?.databaseName, 'campusgenie');
        assert.equal(firstPing.mongoDetails?.reusedConnection, false);

        const secondPing = await testMongoConnection();
        assert.equal(secondPing.status, 'CONNECTED');
        assert.equal(secondPing.mongoDetails?.reusedConnection, true);

        const snapshotAfterBoth = getConnectionsStatusSnapshot();
        assert.equal(snapshotAfterBoth.services.mongodb.status, 'CONNECTED');
        console.log('✓ Test 5: Real MongoDB ping & connection reuse passed');
      } finally {
        await resetCachedConnectionStateForTests();
        await mongod.stop();
      }
    } catch (memErr) {
      if (mongoMemoryStarted) {
        throw memErr;
      }
      console.log('• Test 5 skipped live MongoMemoryServer binary download in sandbox:', (memErr as Error).message.slice(0, 120));
    }

    // -------------------------------------------------------------------------
    // Test 6: Backend API Auth, Role Enforcement, Endpoints & Rate Limiting
    // -------------------------------------------------------------------------
    await resetCachedConnectionStateForTests();
    process.env.MONGODB_URI = '';
    process.env.PINECONE_API_KEY = '';

    // 6a: Mounted production router (requireFirebaseAuth + requireAdmin + rate limiter)
    const prodApp = express();
    prodApp.use(express.json());
    prodApp.use('/api', adminConnectionRouter);
    prodApp.use(errorHandler);

    const prodServer = http.createServer(prodApp);
    await new Promise<void>((resolve) => prodServer.listen(0, '127.0.0.1', resolve));
    const prodAddr = prodServer.address();
    assert.ok(prodAddr && typeof prodAddr === 'object');
    const prodUrl = `http://127.0.0.1:${prodAddr.port}`;

    try {
      const noAuth = await jsonRequest(prodUrl, 'GET', '/api/admin/connections/status');
      assert.equal(noAuth.status, 401);

      const guestStudent = await jsonRequest(prodUrl, 'GET', '/api/admin/connections/status', {
        Authorization: 'Bearer offline-guest-token',
      });
      assert.equal(guestStudent.status, 403);

      const guestPostMongo = await jsonRequest(prodUrl, 'POST', '/api/admin/connections/mongodb/test', {
        Authorization: 'Bearer offline-guest-token',
      });
      assert.equal(guestPostMongo.status, 403);

      const guestPostPinecone = await jsonRequest(prodUrl, 'POST', '/api/admin/connections/pinecone/test', {
        Authorization: 'Bearer offline-guest-token',
      });
      assert.equal(guestPostPinecone.status, 403);

      // Verify rate limiter engages after 30 requests (4 requests sent above + 27 more = 31st triggers 429)
      let hitRateLimit = false;
      for (let i = 0; i < 28; i++) {
        const res = await jsonRequest(prodUrl, 'GET', '/api/admin/connections/status');
        if (res.status === 429) {
          hitRateLimit = true;
          assert.ok(res.headers.get('retry-after'));
          break;
        }
      }
      assert.equal(hitRateLimit, true);
    } finally {
      await new Promise<void>((resolve, reject) => prodServer.close((err) => (err ? reject(err) : resolve())));
    }

    // 6b: Verify requireAdmin denies faculty and permits admin
    let mockRole: 'faculty' | 'admin' = 'faculty';
    const roleApp = express();
    roleApp.use(express.json());
    roleApp.use('/api/admin/connections', (req, _res, next) => {
      req.authUser = {
        uid: 'test-uid',
        email: mockRole === 'admin' ? 'admin@campus.edu' : 'faculty@campus.edu',
        emailVerified: true,
        isBootstrappedAdmin: mockRole === 'admin',
        role: mockRole,
      };
      next();
    }, requireAdmin);
    roleApp.get('/api/admin/connections/status', (_req, res) => {
      res.json(getConnectionsStatusSnapshot());
    });
    roleApp.post('/api/admin/connections/mongodb/test', async (_req, res) => {
      const service = await testMongoConnection();
      res.json({ ok: service.status === 'CONNECTED', service });
    });
    roleApp.post('/api/admin/connections/pinecone/test', async (_req, res) => {
      const service = await testPineconeConnection();
      res.json({ ok: service.status === 'CONNECTED', service });
    });

    const roleServer = http.createServer(roleApp);
    await new Promise<void>((resolve) => roleServer.listen(0, '127.0.0.1', resolve));
    const roleAddr = roleServer.address();
    assert.ok(roleAddr && typeof roleAddr === 'object');
    const roleUrl = `http://127.0.0.1:${roleAddr.port}`;

    try {
      mockRole = 'faculty';
      const facultyRes = await jsonRequest(roleUrl, 'GET', '/api/admin/connections/status');
      assert.equal(facultyRes.status, 403);

      mockRole = 'admin';
      const adminStatus = await jsonRequest(roleUrl, 'GET', '/api/admin/connections/status');
      assert.equal(adminStatus.status, 200);
      assert.ok((adminStatus.body.services as Record<string, unknown>).mongodb);
      assert.ok((adminStatus.body.services as Record<string, unknown>).pinecone);

      const adminMongo = await jsonRequest(roleUrl, 'POST', '/api/admin/connections/mongodb/test');
      assert.equal(adminMongo.status, 200);
      assert.equal(adminMongo.body.ok, false);

      const adminPinecone = await jsonRequest(roleUrl, 'POST', '/api/admin/connections/pinecone/test');
      assert.equal(adminPinecone.status, 200);
      assert.equal(adminPinecone.body.ok, false);
    } finally {
      await new Promise<void>((resolve, reject) => roleServer.close((err) => (err ? reject(err) : resolve())));
    }

    console.log('✓ Test 6: Backend admin authorization, rate limiting & endpoints passed');
    console.log('[CampusGenie Connections Test Suite] All automated tests passed!');
  } finally {
    await resetCachedConnectionStateForTests();
    restoreEnv(originalEnv);
  }
}

runTests().catch((err) => {
  console.error('[CampusGenie Connections Test Suite] FAILED:', err);
  process.exit(1);
});
