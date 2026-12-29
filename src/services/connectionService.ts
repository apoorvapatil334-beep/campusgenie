import { auth } from '../config/firebase.ts';
import { getActiveMongoToken } from './mongoService.ts';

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

export interface ConnectionTestApiResponse {
  ok: boolean;
  service: ServiceConnectionResult;
}

async function getAdminAuthHeaders(): Promise<Record<string, string>> {
  const mongoToken = getActiveMongoToken();
  if (mongoToken) {
    return {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${mongoToken}`,
    };
  }

  const currentUser = auth.currentUser;
  if (!currentUser) {
    throw new Error('Administrator sign-in is required to test database connections.');
  }

  const token = await currentUser.getIdToken();
  return {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${token}`,
  };
}

async function parseErrorMessage(response: Response): Promise<string> {
  try {
    const data = (await response.json()) as { error?: unknown };
    if (typeof data?.error === 'string' && data.error.trim()) {
      return data.error;
    }
  } catch {
    // Fallback to HTTP status text
  }
  return response.statusText || `Request failed with status ${response.status}`;
}

export async function getAdminConnectionsStatus(): Promise<ConnectionsStatusSnapshot> {
  const headers = await getAdminAuthHeaders();
  const response = await fetch('/api/admin/connections/status', {
    method: 'GET',
    headers,
  });

  if (!response.ok) {
    throw new Error(await parseErrorMessage(response));
  }

  return (await response.json()) as ConnectionsStatusSnapshot;
}

export async function testMongoDbConnection(): Promise<ConnectionTestApiResponse> {
  const headers = await getAdminAuthHeaders();
  const response = await fetch('/api/admin/connections/mongodb/test', {
    method: 'POST',
    headers,
  });

  if (!response.ok) {
    throw new Error(await parseErrorMessage(response));
  }

  return (await response.json()) as ConnectionTestApiResponse;
}

export async function testPineconeDbConnection(): Promise<ConnectionTestApiResponse> {
  const headers = await getAdminAuthHeaders();
  const response = await fetch('/api/admin/connections/pinecone/test', {
    method: 'POST',
    headers,
  });

  if (!response.ok) {
    throw new Error(await parseErrorMessage(response));
  }

  return (await response.json()) as ConnectionTestApiResponse;
}
