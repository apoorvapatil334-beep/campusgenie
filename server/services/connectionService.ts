import { Pinecone } from '@pinecone-database/pinecone';
import crypto from 'crypto';
import { performance } from 'perf_hooks';
import { getConnectionEnvConfig } from '../config/env.js';
import {
  closeMongoClientForTests,
  isMongoUriConfigured,
  pingMongoDatabase,
} from '../db/mongoClient.js';

export type ConnectionStatusValue = 'NOT TESTED' | 'TESTING' | 'CONNECTED' | 'CONNECTION FAILED';

export interface MongoConnectionDetails {
  databaseName: string;
  reusedConnection: boolean;
  collectionCount?: number;
}

export interface PineconeIndexStatsSummary {
  indexName: string;
  dimension?: number;
  metric?: string;
  totalRecordCount: number;
  namespaceCount: number;
  indexFullness?: number;
  ready: boolean;
}

export interface ServiceConnectionResult {
  service: 'mongodb' | 'pinecone';
  name: string;
  targetName: string;
  configured: boolean;
  status: ConnectionStatusValue;
  responseTimeMs: number | null;
  testedAt: string | null;
  message: string;
  error: string | null;
  mongoDetails?: MongoConnectionDetails;
  pineconeStats?: PineconeIndexStatsSummary;
}

export interface ConnectionsStatusSnapshot {
  overallStatus: 'NOT TESTED' | 'CONNECTED' | 'PARTIAL FAILURE' | 'CONNECTION FAILED';
  checkedAt: string;
  services: {
    mongodb: ServiceConnectionResult;
    pinecone: ServiceConnectionResult;
  };
}

export interface PineconeClientLike {
  describeIndex: (indexName: string) => Promise<{
    name?: string;
    dimension?: number;
    metric?: string;
    host?: string;
    status?: {
      ready?: boolean;
      state?: string;
    };
  }>;
  index: (
    indexName: string,
    indexHost?: string,
  ) => {
    describeIndexStats: () => Promise<{
      dimension?: number;
      indexFullness?: number;
      totalRecordCount?: number;
      namespaces?: Record<string, { recordCount?: number }>;
    }>;
  };
}

const PLACEHOLDER_VALUES = new Set([
  'YOUR_MONGODB_CONNECTION_STRING',
  'YOUR_PINECONE_API_KEY',
  'CHANGEME',
  'REPLACE_ME',
]);

let cachedPineconeKeyHash: string | null = null;
let cachedPineconeClient: PineconeClientLike | null = null;

let lastMongoResult: ServiceConnectionResult | null = null;
let lastPineconeResult: ServiceConnectionResult | null = null;

function isPlaceholderOrEmpty(value: string): boolean {
  const trimmed = value.trim();
  return !trimmed || PLACEHOLDER_VALUES.has(trimmed);
}

function hashSecret(secret: string): string {
  return crypto.createHash('sha256').update(secret).digest('hex');
}

export function sanitizeConnectionError(err: unknown, secrets: string[] = []): string {
  let raw = err instanceof Error ? err.message : String(err || 'Unknown connection error.');

  for (const secret of secrets) {
    if (secret && secret.trim().length > 3) {
      raw = raw.split(secret.trim()).join('[REDACTED]');
    }
  }

  // Redact embedded credentials in MongoDB or HTTPS URIs
  raw = raw.replace(/(mongodb(?:\+srv)?:\/\/)([^:@/\s]+):([^@/\s]+)@/gi, '$1[REDACTED]:[REDACTED]@');
  raw = raw.replace(/(Api-Key|Authorization)\s*[:=]\s*\S+/gi, '$1: [REDACTED]');

  return raw.slice(0, 320);
}

function formatFriendlyMongoError(err: unknown, uri: string): string {
  const sanitized = sanitizeConnectionError(err, [uri]);
  const lower = sanitized.toLowerCase();

  if (lower.includes('authentication failed') || lower.includes('bad auth') || lower.includes('auth failed')) {
    return 'MongoDB Atlas authentication failed. Verify database username, password, and user permissions.';
  }
  if (lower.includes('enotfound') || lower.includes('eai_again') || lower.includes('querysrv')) {
    return 'Unable to resolve the MongoDB Atlas cluster host. Check MONGODB_URI and DNS connectivity.';
  }
  if (
    lower.includes('econnrefused') ||
    lower.includes('etimedout') ||
    lower.includes('server selection timed out') ||
    lower.includes('timed out')
  ) {
    return 'Could not reach MongoDB Atlas within 5 seconds. Verify cluster availability and IP network access.';
  }

  return sanitized || 'Failed to connect to MongoDB Atlas.';
}

function formatFriendlyPineconeError(err: unknown, apiKey: string, indexName: string): string {
  const sanitized = sanitizeConnectionError(err, [apiKey]);
  const lower = sanitized.toLowerCase();
  const status = (err as { status?: number; statusCode?: number })?.status ??
    (err as { statusCode?: number })?.statusCode;

  if (status === 401 || status === 403 || lower.includes('401') || lower.includes('unauthorized') || lower.includes('invalid api key')) {
    return 'Pinecone API authentication failed. Verify PINECONE_API_KEY is valid and active.';
  }
  if (status === 404 || lower.includes('404') || lower.includes('not found')) {
    return `Pinecone index "${indexName}" was not found. Verify PINECONE_INDEX_NAME exists in your project.`;
  }
  if (lower.includes('enotfound') || lower.includes('etimedout') || lower.includes('fetch failed') || lower.includes('network')) {
    return 'Unable to reach Pinecone service endpoints. Check outbound network access and try again.';
  }

  return sanitized || `Failed to verify Pinecone index "${indexName}".`;
}

function createInitialMongoResult(): ServiceConnectionResult {
  const cfg = getConnectionEnvConfig();
  const configured = !isPlaceholderOrEmpty(cfg.mongodbUri);
  return {
    service: 'mongodb',
    name: 'MongoDB Atlas',
    targetName: cfg.dbName,
    configured,
    status: 'NOT TESTED',
    responseTimeMs: null,
    testedAt: null,
    message: configured
      ? 'Configuration detected. Click Test Connection to verify cluster availability.'
      : 'MONGODB_URI is not configured on the server.',
    error: null,
  };
}

function createInitialPineconeResult(): ServiceConnectionResult {
  const cfg = getConnectionEnvConfig();
  const configured = !isPlaceholderOrEmpty(cfg.pineconeApiKey);
  return {
    service: 'pinecone',
    name: 'Pinecone Vector Database',
    targetName: cfg.pineconeIndexName,
    configured,
    status: 'NOT TESTED',
    responseTimeMs: null,
    testedAt: null,
    message: configured
      ? 'Configuration detected. Click Test Connection to verify index availability.'
      : 'PINECONE_API_KEY is not configured on the server.',
    error: null,
  };
}

export async function testMongoConnection(): Promise<ServiceConnectionResult> {
  const startedAt = performance.now();
  const testedAt = new Date().toISOString();
  const cfg = getConnectionEnvConfig();
  const uri = cfg.mongodbUri;
  const dbName = cfg.dbName;

  if (!isMongoUriConfigured(uri)) {
    const result: ServiceConnectionResult = {
      service: 'mongodb',
      name: 'MongoDB Atlas',
      targetName: dbName,
      configured: false,
      status: 'CONNECTION FAILED',
      responseTimeMs: Math.max(1, Math.round(performance.now() - startedAt)),
      testedAt,
      message: 'MongoDB Atlas connection failed.',
      error: 'MONGODB_URI environment variable is not configured on the server.',
    };
    lastMongoResult = result;
    return result;
  }

  if (!/^mongodb(\+srv)?:\/\//i.test(uri)) {
    const result: ServiceConnectionResult = {
      service: 'mongodb',
      name: 'MongoDB Atlas',
      targetName: dbName,
      configured: false,
      status: 'CONNECTION FAILED',
      responseTimeMs: Math.max(1, Math.round(performance.now() - startedAt)),
      testedAt,
      message: 'MongoDB Atlas connection failed.',
      error: 'MONGODB_URI format is invalid. Expected a mongodb:// or mongodb+srv:// connection string.',
    };
    lastMongoResult = result;
    return result;
  }

  try {
    const ping = await pingMongoDatabase();
    const responseTimeMs = Math.max(1, Math.round(performance.now() - startedAt));

    const result: ServiceConnectionResult = {
      service: 'mongodb',
      name: 'MongoDB Atlas',
      targetName: ping.databaseName,
      configured: true,
      status: 'CONNECTED',
      responseTimeMs,
      testedAt,
      message: ping.reusedConnection
        ? `Ping verified on database "${ping.databaseName}" (pooled connection reused).`
        : `Connected and ping verified on database "${ping.databaseName}".`,
      error: null,
      mongoDetails: {
        databaseName: ping.databaseName,
        reusedConnection: ping.reusedConnection,
        collectionCount: ping.collectionCount,
      },
    };
    lastMongoResult = result;
    return result;
  } catch (err) {
    const responseTimeMs = Math.max(1, Math.round(performance.now() - startedAt));
    const result: ServiceConnectionResult = {
      service: 'mongodb',
      name: 'MongoDB Atlas',
      targetName: dbName,
      configured: true,
      status: 'CONNECTION FAILED',
      responseTimeMs,
      testedAt,
      message: 'MongoDB Atlas connection failed.',
      error: formatFriendlyMongoError(err, uri),
    };
    lastMongoResult = result;
    return result;
  }
}

function getOrCreatePineconeClient(
  apiKey: string,
  clientFactory?: (key: string) => PineconeClientLike,
): PineconeClientLike {
  if (clientFactory) {
    return clientFactory(apiKey);
  }
  const keyHash = hashSecret(apiKey);
  if (cachedPineconeClient && cachedPineconeKeyHash === keyHash) {
    return cachedPineconeClient;
  }
  const client = new Pinecone({ apiKey }) as unknown as PineconeClientLike;
  cachedPineconeClient = client;
  cachedPineconeKeyHash = keyHash;
  return client;
}

export async function testPineconeConnection(options?: {
  clientFactory?: (apiKey: string) => PineconeClientLike;
}): Promise<ServiceConnectionResult> {
  const startedAt = performance.now();
  const testedAt = new Date().toISOString();
  const cfg = getConnectionEnvConfig();
  const apiKey = cfg.pineconeApiKey;
  const indexName = cfg.pineconeIndexName;

  if (isPlaceholderOrEmpty(apiKey)) {
    const result: ServiceConnectionResult = {
      service: 'pinecone',
      name: 'Pinecone Vector Database',
      targetName: indexName,
      configured: false,
      status: 'CONNECTION FAILED',
      responseTimeMs: Math.max(1, Math.round(performance.now() - startedAt)),
      testedAt,
      message: 'Pinecone connection failed.',
      error: 'PINECONE_API_KEY environment variable is not configured on the server.',
    };
    lastPineconeResult = result;
    return result;
  }

  if (!indexName) {
    const result: ServiceConnectionResult = {
      service: 'pinecone',
      name: 'Pinecone Vector Database',
      targetName: 'campusgenie-knowledge',
      configured: false,
      status: 'CONNECTION FAILED',
      responseTimeMs: Math.max(1, Math.round(performance.now() - startedAt)),
      testedAt,
      message: 'Pinecone connection failed.',
      error: 'PINECONE_INDEX_NAME environment variable is empty.',
    };
    lastPineconeResult = result;
    return result;
  }

  try {
    const pc = getOrCreatePineconeClient(apiKey, options?.clientFactory);
    const indexInfo = await pc.describeIndex(indexName);

    const isReady = indexInfo.status?.ready !== false;
    if (!isReady) {
      const responseTimeMs = Math.max(1, Math.round(performance.now() - startedAt));
      const stateText = indexInfo.status?.state || 'Initializing';
      const result: ServiceConnectionResult = {
        service: 'pinecone',
        name: 'Pinecone Vector Database',
        targetName: indexName,
        configured: true,
        status: 'CONNECTION FAILED',
        responseTimeMs,
        testedAt,
        message: 'Pinecone index is not ready yet.',
        error: `Index "${indexName}" reported state "${stateText}". Retry once provisioning completes.`,
      };
      lastPineconeResult = result;
      return result;
    }

    let stats: {
      dimension?: number;
      indexFullness?: number;
      totalRecordCount?: number;
      namespaces?: Record<string, { recordCount?: number }>;
    } | null = null;

    try {
      const idx = pc.index(indexName, indexInfo.host);
      stats = await idx.describeIndexStats();
    } catch {
      // Index metadata succeeded even if stats endpoint is unavailable on a specific index plan
      stats = null;
    }

    const responseTimeMs = Math.max(1, Math.round(performance.now() - startedAt));
    const totalRecordCount = stats?.totalRecordCount ?? 0;
    const namespaceCount = stats?.namespaces ? Object.keys(stats.namespaces).length : 0;
    const dimension = indexInfo.dimension ?? stats?.dimension;

    const result: ServiceConnectionResult = {
      service: 'pinecone',
      name: 'Pinecone Vector Database',
      targetName: indexName,
      configured: true,
      status: 'CONNECTED',
      responseTimeMs,
      testedAt,
      message: `Index "${indexName}" is active and reachable (${totalRecordCount} vectors).`,
      error: null,
      pineconeStats: {
        indexName,
        dimension,
        metric: indexInfo.metric,
        totalRecordCount,
        namespaceCount,
        indexFullness: stats?.indexFullness,
        ready: true,
      },
    };
    lastPineconeResult = result;
    return result;
  } catch (err) {
    const responseTimeMs = Math.max(1, Math.round(performance.now() - startedAt));
    const result: ServiceConnectionResult = {
      service: 'pinecone',
      name: 'Pinecone Vector Database',
      targetName: indexName,
      configured: true,
      status: 'CONNECTION FAILED',
      responseTimeMs,
      testedAt,
      message: 'Pinecone connection failed.',
      error: formatFriendlyPineconeError(err, apiKey, indexName),
    };
    lastPineconeResult = result;
    return result;
  }
}

export function getConnectionsStatusSnapshot(): ConnectionsStatusSnapshot {
  const cfg = getConnectionEnvConfig();

  const mongo: ServiceConnectionResult = lastMongoResult
    ? {
        ...lastMongoResult,
        targetName: lastMongoResult.mongoDetails?.databaseName || cfg.dbName,
        configured: !isPlaceholderOrEmpty(cfg.mongodbUri),
      }
    : createInitialMongoResult();

  const pinecone: ServiceConnectionResult = lastPineconeResult
    ? {
        ...lastPineconeResult,
        targetName: cfg.pineconeIndexName,
        configured: !isPlaceholderOrEmpty(cfg.pineconeApiKey),
      }
    : createInitialPineconeResult();

  let overallStatus: ConnectionsStatusSnapshot['overallStatus'] = 'NOT TESTED';
  if (mongo.status === 'CONNECTED' && pinecone.status === 'CONNECTED') {
    overallStatus = 'CONNECTED';
  } else if (mongo.status === 'CONNECTION FAILED' && pinecone.status === 'CONNECTION FAILED') {
    overallStatus = 'CONNECTION FAILED';
  } else if (mongo.status === 'CONNECTION FAILED' || pinecone.status === 'CONNECTION FAILED') {
    overallStatus = 'PARTIAL FAILURE';
  }

  return {
    overallStatus,
    checkedAt: new Date().toISOString(),
    services: {
      mongodb: mongo,
      pinecone,
    },
  };
}

export async function resetCachedConnectionStateForTests(): Promise<void> {
  lastMongoResult = null;
  lastPineconeResult = null;
  cachedPineconeKeyHash = null;
  cachedPineconeClient = null;
  await closeMongoClientForTests();
}
