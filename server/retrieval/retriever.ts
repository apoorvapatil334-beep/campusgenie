import { chunkApprovedDocument } from './chunker.js';
import {
  ExternalDocumentStorageAdapter,
  isScopePermittedForRole,
} from './mongoAdapter.js';
import type {
  ApprovedKnowledgeDocument,
  DocumentChunk,
  DocumentRetrieverProvider,
  RetrievalHit,
  RetrievalQuery,
} from './types.js';

const STOP_WORDS = new Set([
  'the',
  'and',
  'for',
  'are',
  'with',
  'that',
  'this',
  'from',
  'have',
  'what',
  'when',
  'where',
  'which',
  'who',
  'how',
  'about',
  'can',
  'you',
  'tell',
  'does',
  'campus',
  'college',
  'university',
]);

function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .split(/[^a-z0-9-]+/)
    .map((t) => t.trim())
    .filter((t) => t.length >= 2 && !STOP_WORDS.has(t));
}

function scoreLexicalChunk(queryTokens: string[], rawQuery: string, chunk: DocumentChunk): RetrievalHit {
  const titleLower = `${chunk.title} ${chunk.sectionTitle} ${chunk.department} ${chunk.category}`.toLowerCase();
  const bodyLower = chunk.text.toLowerCase();
  const matchedTerms: string[] = [];
  let score = 0;

  const trimmedPhrase = rawQuery.trim().toLowerCase();
  if (trimmedPhrase.length >= 4 && bodyLower.includes(trimmedPhrase)) {
    score += 3.0;
  }

  for (const term of queryTokens) {
    let hit = false;
    if (titleLower.includes(term)) {
      score += 1.6;
      hit = true;
    }
    if (bodyLower.includes(term)) {
      const isCodeLike = /\d/.test(term) || term.includes('-');
      score += isCodeLike ? 2.2 : 1.0;
      hit = true;
    }
    if (hit) matchedTerms.push(term);
  }

  const coverageBonus = queryTokens.length > 0 ? matchedTerms.length / queryTokens.length : 0;
  return {
    chunk,
    score: score + coverageBonus,
    matchedTerms,
  };
}

export class ApprovedCampusRetriever implements DocumentRetrieverProvider {
  readonly providerName = 'Approved Campus Knowledge Retriever';
  private readonly storageAdapter = new ExternalDocumentStorageAdapter();

  isAvailable(): boolean {
    return true;
  }

  async retrieve(
    query: RetrievalQuery,
    approvedDocs: ApprovedKnowledgeDocument[] = [],
  ): Promise<RetrievalHit[]> {
    const queryTokens = tokenize(query.queryText);
    const candidateChunks: DocumentChunk[] = [];

    for (const doc of approvedDocs) {
      if (!doc.isApproved) continue;
      if (!isScopePermittedForRole(doc.accessScope, query.role)) continue;
      if (query.categoryFilter && query.categoryFilter !== 'all' && doc.category !== query.categoryFilter) {
        continue;
      }

      const docChunks = chunkApprovedDocument(doc, (uri) =>
        this.storageAdapter.normalizeDocumentUrl(doc.storageProvider, uri),
      );
      candidateChunks.push(...docChunks);
    }

    const lexicalHits = candidateChunks
      .map((chunk) => scoreLexicalChunk(queryTokens, query.queryText, chunk))
      .filter((hit) => hit.score > 0 || query.categoryFilter !== 'all');

    return lexicalHits.sort((a, b) => b.score - a.score).slice(0, query.topK ?? 8);
  }
}

export async function retrieveWithSemanticRerank(params: {
  query: RetrievalQuery;
  approvedDocs: ApprovedKnowledgeDocument[];
}): Promise<{
  hits: RetrievalHit[];
  retrievalMode: 'hybrid-semantic' | 'lexical-bm25';
  connectorsUsed: string[];
}> {
  const retriever = new ApprovedCampusRetriever();

  const hits = await retriever.retrieve(
    { ...params.query, topK: params.query.topK ?? 6 },
    params.approvedDocs,
  );

  return {
    hits,
    retrievalMode: 'lexical-bm25',
    connectorsUsed: ['Campus Knowledge Base'],
  };
}
