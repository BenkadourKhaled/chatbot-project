/* ============================================================
   Knowledge-base PDF ingestion (Lot D 4.3).

   Console-only endpoints (`/admin/kb/documents`, ADMIN role): paged
   list of metadata, multipart upload with sha256 idempotence
   (`created=false` when the same bytes were already ingested), hard
   delete (row + stored file). No file bytes and no uploader ever
   cross the API: only counts and status.
   ============================================================ */

import { apiFetch } from './client';
import { toQuery } from './query';
import type { PageResponse } from './types';

export type KbIngestionStatus =
  | 'PENDING'
  | 'EXTRACTING'
  | 'OCR'
  | 'CHUNKING'
  | 'EMBEDDING'
  | 'DONE'
  | 'FAILED';

export interface KbDocument {
  id: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  pages: number;
  textChars: number;
  status: 'PROCESSING' | 'READY' | 'EMPTY_TEXT' | 'PARTIAL' | 'FAILED';
  ingestionStatus: KbIngestionStatus;
  /** Retrieval gate: the chatbot only reads approved documents. */
  approved: boolean;
  visibility: 'INTERNAL' | 'PUBLIC';
  ocrUsed: boolean;
  ocrPages: number;
  chunkCount: number;
  indexedAt: string | null;
  createdAt: string;
}

export interface KbChunk {
  id: string;
  page: number;
  chunkIndex: number;
  tokenCount: number;
  chars: number;
  content: string;
}

export interface KbChunksParams {
  /** Zero-based page index (backend contract). */
  page?: number;
  size?: number;
}

export interface KbUploadResult {
  document: KbDocument;
  created: boolean;
}

export interface KbDocumentsParams {
  /** Zero-based page index (backend contract). */
  page?: number;
  size?: number;
}

/** Console list, newest first (no shared cache: mutations must show at once). */
export function listKbDocuments(
  params: KbDocumentsParams = {},
  signal?: AbortSignal,
): Promise<PageResponse<KbDocument>> {
  return apiFetch<PageResponse<KbDocument>>(`/admin/kb/documents${toQuery({ ...params })}`, { signal });
}

/** Uploads one PDF; the server extracts text and deduplicates by sha256. */
export function uploadKbDocument(file: File, signal?: AbortSignal): Promise<KbUploadResult> {
  const form = new FormData();
  form.append('file', file);
  return apiFetch<KbUploadResult>('/admin/kb/documents', {
    method: 'POST',
    body: form,
    signal,
  });
}

/** Hard delete: the metadata row (chunks cascade) and the stored file. */
export function deleteKbDocument(id: string, signal?: AbortSignal): Promise<void> {
  return apiFetch<void>(`/admin/kb/documents/${id}`, { method: 'DELETE', signal });
}

/**
 * Retrieval gate. `visibility` is omitted on purpose: the portal keeps every
 * approved PDF `INTERNAL` until the anonymous chat is explicitly approved.
 */
export function updateKbApproval(
  id: string,
  approved: boolean,
  signal?: AbortSignal,
): Promise<KbDocument> {
  return apiFetch<KbDocument>(`/admin/kb/documents/${id}/approval`, {
    method: 'PATCH',
    body: { approved },
    signal,
  });
}

/** Replaces chunks and embeddings (OCR runs again when needed). Async. */
export function reindexKbDocument(id: string, signal?: AbortSignal): Promise<KbDocument> {
  return apiFetch<KbDocument>(`/admin/kb/documents/${id}/reindex`, {
    method: 'POST',
    signal,
  });
}

/** Paged extracted segments, for checking OCR/extraction before approval. */
export function listKbChunks(
  id: string,
  params: KbChunksParams = {},
  signal?: AbortSignal,
): Promise<PageResponse<KbChunk>> {
  return apiFetch<PageResponse<KbChunk>>(
    `/admin/kb/documents/${id}/chunks${toQuery({ ...params })}`,
    { signal },
  );
}
