import type { ApprovedKnowledgeDocument, DocumentChunk } from './types.js';

const PAGE_MARKER_REGEX = /(?:^|\n)\s*(?:\[Page\s+(\d+)\]|---\s*Page\s+(\d+)\s*---|\f)/gi;

interface PageSegment {
  pageNumber: number;
  text: string;
}

export function splitIntoPageSegments(rawContent: string): PageSegment[] {
  const normalized = rawContent.replace(/\r\n/g, '\n').trim();
  if (!normalized) return [];

  if (normalized.includes('\f')) {
    return normalized
      .split('\f')
      .map((part, idx) => ({ pageNumber: idx + 1, text: part.trim() }))
      .filter((p) => p.text.length > 0);
  }

  const markers: Array<{ index: number; length: number; pageNumber: number }> = [];
  let match: RegExpExecArray | null;
  const regex = new RegExp(PAGE_MARKER_REGEX.source, 'gi');
  while ((match = regex.exec(normalized)) !== null) {
    const pageStr = match[1] || match[2];
    if (pageStr) {
      markers.push({
        index: match.index,
        length: match[0].length,
        pageNumber: Math.max(1, parseInt(pageStr, 10)),
      });
    }
  }

  if (markers.length === 0) {
    return [{ pageNumber: 1, text: normalized }];
  }

  const segments: PageSegment[] = [];
  if (markers[0].index > 0) {
    const intro = normalized.slice(0, markers[0].index).trim();
    if (intro) {
      segments.push({ pageNumber: 1, text: intro });
    }
  }

  for (let i = 0; i < markers.length; i += 1) {
    const start = markers[i].index + markers[i].length;
    const end = i + 1 < markers.length ? markers[i + 1].index : normalized.length;
    const body = normalized.slice(start, end).trim();
    if (body) {
      segments.push({ pageNumber: markers[i].pageNumber, text: body });
    }
  }

  return segments.length > 0 ? segments : [{ pageNumber: 1, text: normalized }];
}

export function chunkApprovedDocument(
  doc: ApprovedKnowledgeDocument,
  normalizeStorageUrl?: (uri?: string) => string | undefined,
): DocumentChunk[] {
  const segments = splitIntoPageSegments(doc.content);
  const chunks: DocumentChunk[] = [];
  const MAX_CHUNK_CHARS = 950;
  const OVERLAP_CHARS = 120;

  let chunkIdx = 0;
  for (const segment of segments) {
    const paragraphs = segment.text
      .split(/\n{2,}/)
      .map((p) => p.trim())
      .filter(Boolean);

    let buffer = '';
    let currentHeading = '';

    const flushBuffer = (page: number) => {
      const cleaned = buffer.trim();
      if (!cleaned) return;
      chunkIdx += 1;
      chunks.push({
        chunkId: `${doc.id}::p${page}::c${chunkIdx}`,
        documentId: doc.id,
        title: doc.title,
        category: doc.category,
        department: doc.department,
        sourceFileName: doc.sourceFileName,
        storageProvider: doc.storageProvider,
        storageUrl: normalizeStorageUrl ? normalizeStorageUrl(doc.storageUri) : doc.storageUri || undefined,
        accessScope: doc.accessScope,
        pageStart: page,
        pageEnd: page,
        pageReference: doc.pageCount > 1 || page > 1 ? `Page ${page} of ${Math.max(doc.pageCount, page)}` : 'Page 1',
        sectionTitle: currentHeading || doc.title,
        text: cleaned,
      });
    };

    for (const para of paragraphs) {
      const headingMatch = para.match(/^#{1,3}\s+(.+)$/);
      if (headingMatch) {
        currentHeading = headingMatch[1].trim().slice(0, 120);
      }

      if (buffer.length + para.length + 2 <= MAX_CHUNK_CHARS) {
        buffer = buffer ? `${buffer}\n\n${para}` : para;
      } else {
        if (buffer) {
          flushBuffer(segment.pageNumber);
          const tail = buffer.slice(-OVERLAP_CHARS).trim();
          buffer = tail ? `${tail}\n${para}` : para;
        } else {
          // Single very long paragraph -> slice cleanly into bounded chunks
          for (let offset = 0; offset < para.length; offset += MAX_CHUNK_CHARS - OVERLAP_CHARS) {
            buffer = para.slice(offset, offset + MAX_CHUNK_CHARS);
            flushBuffer(segment.pageNumber);
          }
          buffer = '';
        }
      }
    }

    if (buffer) {
      flushBuffer(segment.pageNumber);
    }
  }

  return chunks;
}
