import type {
  CampusRole,
  DocumentAccessScope,
  DocumentRetrieverProvider,
  DocumentStorageAdapter,
  DocumentStorageProvider,
  RetrievalHit,
  RetrievalQuery,
} from './types.js';

export function isScopePermittedForRole(scope: DocumentAccessScope, role: CampusRole): boolean {
  if (role === 'admin') return true;
  if (role === 'faculty') return scope === 'public' || scope === 'student' || scope === 'faculty';
  return scope === 'public' || scope === 'student';
}

export class ExternalDocumentStorageAdapter implements DocumentStorageAdapter {
  readonly adapterName = 'Campus Document Storage Adapter';

  getStatus() {
    return {
      adapter: this.adapterName,
      configured: true,
      target: 'Offline Direct Storage Active',
    };
  }

  normalizeDocumentUrl(_storageProvider: DocumentStorageProvider, rawUri?: string): string | undefined {
    return rawUri?.trim() || undefined;
  }
}

export class MongoCampusRetrieverAdapter implements DocumentRetrieverProvider {
  readonly providerName = 'Offline Document Connector';

  isAvailable(): boolean {
    return false;
  }

  getConnectionSummary() {
    return {
      provider: this.providerName,
      configured: false,
      database: 'local',
      collection: 'campus_documents',
    };
  }

  async retrieve(_query: RetrievalQuery): Promise<RetrievalHit[]> {
    return [];
  }
}
