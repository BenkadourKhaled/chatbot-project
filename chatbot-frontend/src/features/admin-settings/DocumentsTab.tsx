/* ============================================================
   CNAS — "Documents PDF" tab (Lot D 4.3): knowledge-base ingestion.

   Server-side list (newest first), multipart upload with sha256
   idempotence, extraction / OCR status, extracted-segment preview,
   reindexing and the approval gate. The chatbot only reads approved
   documents: an uploaded PDF stays invisible until an admin approves
   it here, after checking its segments.

   No file bytes and no uploader cross this screen: only counts,
   statuses and the extracted text (ADMIN-only endpoint).
   ============================================================ */

import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Eye,
  FileText,
  Loader2,
  RefreshCw,
  ShieldCheck,
  ShieldOff,
  Trash2,
  Upload,
} from 'lucide-react';
import { useI18n } from '@/config/I18nProvider';
import { ApiError } from '@/lib/api/client';
import {
  deleteKbDocument,
  listKbChunks,
  listKbDocuments,
  reindexKbDocument,
  updateKbApproval,
  uploadKbDocument,
  type KbChunk,
  type KbDocument,
  type KbIngestionStatus,
} from '@/lib/api/admin-kb';
import { Button } from '@/design/Button';
import { Badge } from '@/design/Badge';
import { Dialog } from '@/design/Dialog';
import { EmptyState } from '@/design/EmptyState';
import { toastSuccess, toastError } from '@/design/Toast';

const PAGE_SIZE = 20;
const CHUNK_PAGE_SIZE = 10;
const POLL_INTERVAL_MS = 4000;

type BusyAction = { id: string; kind: 'approval' | 'reindex' };

/** Ingestion is still running: poll the list so the badges update on their own. */
function isProcessing(doc: KbDocument): boolean {
  if (doc.status === 'FAILED' || doc.status === 'EMPTY_TEXT') return false;
  return doc.ingestionStatus !== 'DONE' && doc.ingestionStatus !== 'FAILED';
}

/**
 * Approval is only meaningful once chunks exist. The backend does not block
 * early approval, but the console keeps the workflow honest.
 */
function canApprove(doc: KbDocument): boolean {
  return (
    doc.approved ||
    (doc.ingestionStatus === 'DONE' &&
      (doc.status === 'READY' || doc.status === 'PARTIAL') &&
      doc.chunkCount > 0)
  );
}

/** API failure → translated message (statuses only, backend texts are not contractual). */
function useUploadErrorMessage() {
  const { t } = useI18n();
  return (error: unknown): string => {
    const status = error instanceof ApiError ? error.status : 0;
    if (status === 413) return t('admin.doc-too-large');
    if (status === 400) return t('admin.doc-rejected');
    if (status === 403) return t('admin.doc-forbidden');
    return t('admin.doc-upload-failed');
  };
}

export function DocumentsTab() {
  const { t, lang, dir } = useI18n();
  const uploadErrorLabel = useUploadErrorMessage();

  const [items, setItems] = useState<KbDocument[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1); // 1-based for the UI
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);

  const [uploading, setUploading] = useState(false);
  const [deleting, setDeleting] = useState<KbDocument | null>(null);
  const [reindexTarget, setReindexTarget] = useState<KbDocument | null>(null);
  const [busy, setBusy] = useState(false);
  const [busyAction, setBusyAction] = useState<BusyAction | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const [chunksTarget, setChunksTarget] = useState<KbDocument | null>(null);
  const [chunks, setChunks] = useState<KbChunk[]>([]);
  const [chunksTotal, setChunksTotal] = useState(0);
  const [chunksPage, setChunksPage] = useState(1); // 1-based for the UI
  const [chunksLoading, setChunksLoading] = useState(false);
  const [chunksError, setChunksError] = useState(false);

  const params = useMemo(() => ({ page: page - 1, size: PAGE_SIZE }), [page]);

  useEffect(() => {
    const controller = new AbortController();
    let active = true;
    setRefreshing(true);
    listKbDocuments(params, controller.signal)
      .then((res) => {
        if (!active) return;
        setItems(res.items);
        setTotal(res.total);
        setError(false);
      })
      .catch(() => {
        if (active && !controller.signal.aborted) setError(true);
      })
      .finally(() => {
        if (!active) return;
        setLoading(false);
        setRefreshing(false);
      });
    return () => {
      active = false;
      controller.abort();
    };
  }, [params, reloadKey]);

  // While OCR / chunking / embeddings run, refresh quietly until every row settles.
  const processing = items.some(isProcessing);
  useEffect(() => {
    if (!processing) return;
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') setReloadKey((key) => key + 1);
    }, POLL_INTERVAL_MS);
    return () => window.clearInterval(timer);
  }, [processing]);

  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  useEffect(() => {
    if (page > totalPages) setPage(totalPages);
  }, [page, totalPages]);

  const reload = () => setReloadKey((k) => k + 1);

  const handleFile = async (file: File) => {
    if (uploading) return;
    setUploading(true);
    try {
      const result = await uploadKbDocument(file);
      toastSuccess(result.created ? t('admin.doc-uploaded') : t('admin.doc-duplicate'));
      setPage(1);
      reload();
    } catch (err) {
      toastError(uploadErrorLabel(err));
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  const confirmDelete = async () => {
    if (!deleting || busy) return;
    setBusy(true);
    try {
      await deleteKbDocument(deleting.id);
      toastSuccess(t('admin.doc-deleted'));
      setDeleting(null);
      reload();
    } catch {
      toastError(t('admin.doc-delete-failed'));
    } finally {
      setBusy(false);
    }
  };

  const actionError = (err: unknown, fallback: string): string =>
    err instanceof ApiError && err.status === 403 ? t('admin.doc-forbidden') : fallback;

  const toggleApproval = async (doc: KbDocument) => {
    if (busyAction) return;
    setBusyAction({ id: doc.id, kind: 'approval' });
    try {
      const updated = await updateKbApproval(doc.id, !doc.approved);
      setItems((prev) => prev.map((item) => (item.id === updated.id ? updated : item)));
      toastSuccess(
        updated.approved ? t('admin.doc-approved-toast') : t('admin.doc-unapproved-toast'),
      );
    } catch (err) {
      toastError(actionError(err, t('admin.doc-approval-failed')));
    } finally {
      setBusyAction(null);
    }
  };

  const confirmReindex = async () => {
    if (!reindexTarget || busyAction) return;
    const target = reindexTarget;
    setBusyAction({ id: target.id, kind: 'reindex' });
    try {
      const updated = await reindexKbDocument(target.id);
      setItems((prev) => prev.map((item) => (item.id === updated.id ? updated : item)));
      setReindexTarget(null);
      toastSuccess(t('admin.doc-reindexed'));
    } catch (err) {
      toastError(actionError(err, t('admin.doc-reindex-failed')));
    } finally {
      setBusyAction(null);
    }
  };

  const openChunks = (doc: KbDocument) => {
    setChunksPage(1);
    setChunks([]);
    setChunksTotal(0);
    setChunksError(false);
    setChunksTarget(doc);
  };

  useEffect(() => {
    if (!chunksTarget) return;
    const controller = new AbortController();
    setChunksLoading(true);
    setChunksError(false);
    listKbChunks(
      chunksTarget.id,
      { page: chunksPage - 1, size: CHUNK_PAGE_SIZE },
      controller.signal,
    )
      .then((res) => {
        setChunks(res.items);
        setChunksTotal(res.total);
      })
      .catch(() => {
        if (!controller.signal.aborted) setChunksError(true);
      })
      .finally(() => {
        if (!controller.signal.aborted) setChunksLoading(false);
      });
    return () => controller.abort();
  }, [chunksTarget, chunksPage]);

  const locale = lang === 'fr' ? 'fr-DZ' : 'ar-DZ';
  const numberFormat = useMemo(() => new Intl.NumberFormat(locale), [locale]);
  const dateFormat = useMemo(
    () => new Intl.DateTimeFormat(locale, { day: '2-digit', month: 'short', year: 'numeric' }),
    [locale],
  );

  const formatSize = (bytes: number): string => {
    if (bytes < 1024) return `${numberFormat.format(bytes)} ${t('admin.doc-unit-b')}`;
    if (bytes < 1024 * 1024) {
      return `${numberFormat.format(Math.round((bytes / 1024) * 10) / 10)} ${t('admin.doc-unit-kb')}`;
    }
    return `${numberFormat.format(Math.round((bytes / (1024 * 1024)) * 10) / 10)} ${t('admin.doc-unit-mb')}`;
  };

  const ingestionLabel = (status: KbIngestionStatus): string => {
    switch (status) {
      case 'EXTRACTING':
        return t('admin.doc-ingestion-extracting');
      case 'OCR':
        return t('admin.doc-ingestion-ocr');
      case 'CHUNKING':
        return t('admin.doc-ingestion-chunking');
      case 'EMBEDDING':
        return t('admin.doc-ingestion-embedding');
      case 'DONE':
        return t('admin.doc-status-ready');
      case 'FAILED':
        return t('admin.doc-status-failed');
      default:
        return t('admin.doc-ingestion-pending');
    }
  };

  const stateBadge = (doc: KbDocument) => {
    if (doc.status === 'FAILED' || doc.ingestionStatus === 'FAILED') {
      return (
        <Badge color="error" icon={<AlertTriangle size={12} />}>
          {t('admin.doc-status-failed')}
        </Badge>
      );
    }
    if (doc.status === 'EMPTY_TEXT') {
      return (
        <span title={t('admin.doc-empty-title-hint')}>
          <Badge color="accent" icon={<FileText size={12} />}>
            {t('admin.doc-status-empty')}
          </Badge>
        </span>
      );
    }
    if (doc.ingestionStatus !== 'DONE' || doc.status === 'PROCESSING') {
      return (
        <Badge color="warning" icon={<RefreshCw size={12} className="animate-spin" />}>
          {ingestionLabel(doc.ingestionStatus)}
        </Badge>
      );
    }
    if (doc.status === 'PARTIAL') {
      return (
        <Badge color="warning" icon={<FileText size={12} />}>
          {t('admin.doc-status-partial')}
        </Badge>
      );
    }
    return (
      <Badge color="success" icon={<BookOpen size={12} />}>
        {t('admin.doc-status-ready')}
      </Badge>
    );
  };

  const approvalBadge = (doc: KbDocument) =>
    doc.approved ? (
      <Badge color="success" icon={<ShieldCheck size={12} />}>
        {t('admin.doc-approved')}
      </Badge>
    ) : (
      <Badge color="neutral" icon={<ShieldOff size={12} />}>
        {t('admin.doc-not-approved')}
      </Badge>
    );

  const PrevChevron = dir === 'rtl' ? ChevronRight : ChevronLeft;
  const NextChevron = dir === 'rtl' ? ChevronLeft : ChevronRight;

  const iconButtonClass =
    'inline-flex h-8 w-8 items-center justify-center rounded-md border border-neutral-200 text-neutral-500 transition-colors hover:bg-neutral-50 hover:text-neutral-700 disabled:cursor-not-allowed disabled:opacity-40 focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary-500';

  const chunksTotalPages = Math.max(1, Math.ceil(chunksTotal / CHUNK_PAGE_SIZE));

  return (
    <div className="space-y-4">
      {/* Import card */}
      <div className="flex flex-col gap-3 rounded-lg border border-dashed border-neutral-300 bg-white p-4 sm:flex-row sm:items-center">
        <div className="min-w-0 flex-1">
          <p className="text-sm font-medium text-neutral-800">{t('admin.doc-upload')}</p>
          <p className="mt-0.5 text-xs text-neutral-500">{t('admin.doc-upload-hint')}</p>
          <p className="mt-1.5 flex items-start gap-1.5 text-xs leading-relaxed text-neutral-500">
            <ShieldCheck size={14} className="mt-0.5 shrink-0 text-primary-500" />
            <span>{t('admin.doc-workflow-hint')}</span>
          </p>
        </div>
        <input
          ref={fileRef}
          type="file"
          accept="application/pdf,.pdf"
          className="hidden"
          aria-label={t('admin.doc-upload')}
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) handleFile(file);
          }}
        />
        <Button
          variant="primary"
          icon={uploading ? <RefreshCw size={16} className="animate-spin" /> : <Upload size={16} />}
          onClick={() => fileRef.current?.click()}
          disabled={uploading}
        >
          {t('admin.doc-upload')}
        </Button>
      </div>

      {/* Count + manual refresh */}
      <div className="flex items-center justify-between gap-3">
        <p aria-live="polite" className="text-sm text-neutral-500">
          {t('admin.doc-count')}
          <span className="ms-1.5 tnum text-neutral-400">({numberFormat.format(total)})</span>
        </p>
        <button
          type="button"
          onClick={reload}
          disabled={refreshing}
          aria-label={t('admin.doc-refresh')}
          title={t('admin.doc-refresh')}
          className={iconButtonClass}
        >
          <RefreshCw size={14} className={refreshing ? 'animate-spin' : ''} />
        </button>
      </div>

      {/* States */}
      {loading && (
        <div className="space-y-2">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-24 rounded-lg cnas-skeleton" />
          ))}
        </div>
      )}

      {!loading && error && (
        <EmptyState
          icon={<AlertTriangle size={28} />}
          title={t('admin.doc-load-error')}
          description={t('admin.doc-upload-failed')}
          action={
            <Button
              variant="outline"
              icon={<RefreshCw size={16} />}
              onClick={() => {
                setError(false);
                setLoading(true);
                reload();
              }}
            >
              {t('admin.doc-retry')}
            </Button>
          }
        />
      )}

      {!loading && !error && items.length === 0 && (
        <EmptyState
          icon={<FileText size={28} />}
          title={t('admin.doc-empty')}
          description={t('admin.doc-empty-hint')}
        />
      )}

      {!loading && !error && items.length > 0 && (
        <div className="space-y-3">
          <div
            className={`space-y-2 transition-opacity ${refreshing ? 'opacity-60' : ''}`}
            aria-busy={refreshing}
          >
            {items.map((doc) => {
              const rowActionBusy = busyAction?.id === doc.id;
              const processingThis = isProcessing(doc);
              return (
                <div
                  key={doc.id}
                  className="rounded-lg border border-neutral-200 bg-white p-3"
                >
                  <div className="flex flex-wrap items-start gap-3">
                    <div
                      className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-primary-50 text-primary-600"
                      aria-hidden="true"
                    >
                      <FileText size={18} />
                    </div>

                    <div className="min-w-0 flex-1">
                      <p dir="auto" className="truncate text-sm font-medium text-neutral-800">
                        {doc.fileName}
                      </p>
                      <p className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-neutral-400">
                        <span className="tnum">
                          {numberFormat.format(doc.pages)} {t('admin.doc-pages')}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="tnum">
                          {numberFormat.format(doc.textChars)} {t('admin.doc-chars')}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="tnum">
                          {numberFormat.format(doc.chunkCount)} {t('admin.doc-chunks')}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="tnum">{formatSize(doc.sizeBytes)}</span>
                        <span aria-hidden="true">·</span>
                        <span>{dateFormat.format(new Date(doc.createdAt))}</span>
                      </p>

                      <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                        {stateBadge(doc)}
                        {approvalBadge(doc)}
                        {doc.ocrUsed && (
                          <Badge color="accent" icon={<FileText size={12} />}>
                            {t('admin.doc-ocr-used', { pages: numberFormat.format(doc.ocrPages) })}
                          </Badge>
                        )}
                      </div>

                      {!doc.approved && canApprove(doc) && (
                        <p className="mt-1.5 text-[11px] leading-relaxed text-neutral-500">
                          {t('admin.doc-awaiting-approval')}
                        </p>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center justify-end gap-1.5">
                      <button
                        type="button"
                        onClick={() => openChunks(doc)}
                        disabled={doc.chunkCount === 0}
                        aria-label={`${t('admin.doc-chunks-open')} — ${doc.fileName}`}
                        title={
                          doc.chunkCount === 0
                            ? t('admin.doc-chunks-none')
                            : t('admin.doc-chunks-open')
                        }
                        className={iconButtonClass}
                      >
                        <Eye size={15} />
                      </button>

                      {doc.approved ? (
                        <Button
                          variant="outline"
                          size="sm"
                          icon={
                            rowActionBusy && busyAction?.kind === 'approval' ? (
                              <Loader2 size={14} className="animate-spin" />
                            ) : (
                              <ShieldOff size={14} />
                            )
                          }
                          onClick={() => void toggleApproval(doc)}
                          disabled={busyAction !== null}
                          title={t('admin.doc-unapprove-hint')}
                        >
                          {t('admin.doc-unapprove')}
                        </Button>
                      ) : (
                        <Button
                          variant="primary"
                          size="sm"
                          icon={
                            rowActionBusy && busyAction?.kind === 'approval' ? (
                              <Loader2 size={14} className="animate-spin" />
                            ) : (
                              <ShieldCheck size={14} />
                            )
                          }
                          onClick={() => void toggleApproval(doc)}
                          disabled={!canApprove(doc) || busyAction !== null}
                          title={
                            canApprove(doc)
                              ? t('admin.doc-approve-hint')
                              : t('admin.doc-approval-requires-index')
                          }
                        >
                          {t('admin.doc-approve')}
                        </Button>
                      )}

                      <button
                        type="button"
                        onClick={() => setReindexTarget(doc)}
                        disabled={processingThis || busyAction !== null || deleting !== null}
                        aria-label={`${t('admin.doc-reindex')} — ${doc.fileName}`}
                        title={
                          processingThis ? t('admin.doc-reindex-disabled') : t('admin.doc-reindex')
                        }
                        className={iconButtonClass}
                      >
                        {rowActionBusy && busyAction?.kind === 'reindex' ? (
                          <Loader2 size={15} className="animate-spin" />
                        ) : (
                          <RefreshCw size={15} />
                        )}
                      </button>

                      <button
                        type="button"
                        onClick={() => setDeleting(doc)}
                        disabled={busyAction !== null}
                        aria-label={`${t('admin.doc-delete')} — ${doc.fileName}`}
                        title={t('admin.doc-delete')}
                        className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-neutral-200 text-neutral-500 transition-colors hover:bg-neutral-100 hover:text-error-600 disabled:cursor-not-allowed disabled:opacity-40 focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary-500"
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Pagination */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <span className="text-xs text-neutral-500 tnum">
              {numberFormat.format(total === 0 ? 0 : (page - 1) * PAGE_SIZE + 1)}–
              {numberFormat.format(Math.min(page * PAGE_SIZE, total))} / {numberFormat.format(total)}
            </span>
            <div className="flex items-center gap-1">
              <span className="me-1 text-xs text-neutral-500 tnum">
                {numberFormat.format(page)} / {numberFormat.format(totalPages)}
              </span>
              <button
                type="button"
                onClick={() => setPage(Math.max(1, page - 1))}
                disabled={page === 1}
                aria-label={t('common.previous')}
                className={iconButtonClass}
              >
                <PrevChevron size={16} />
              </button>
              <button
                type="button"
                onClick={() => setPage(Math.min(totalPages, page + 1))}
                disabled={page >= totalPages}
                aria-label={t('common.next')}
                className={iconButtonClass}
              >
                <NextChevron size={16} />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Extracted segments preview (verify OCR before approving) */}
      <Dialog
        open={chunksTarget !== null}
        onClose={() => setChunksTarget(null)}
        size="lg"
        title={
          chunksTarget
            ? `${t('admin.doc-chunks-title')} — ${chunksTarget.fileName}`
            : t('admin.doc-chunks-title')
        }
        footer={
          <div className="flex w-full flex-wrap items-center justify-between gap-2">
            <span className="text-xs text-neutral-500 tnum">
              {t('admin.doc-count')}: {numberFormat.format(chunksTotal)}
            </span>
            <div className="flex items-center gap-1">
              <span className="me-1 text-xs text-neutral-500 tnum">
                {numberFormat.format(chunksPage)} / {numberFormat.format(chunksTotalPages)}
              </span>
              <button
                type="button"
                onClick={() => setChunksPage(Math.max(1, chunksPage - 1))}
                disabled={chunksPage === 1 || chunksLoading}
                aria-label={t('common.previous')}
                className={iconButtonClass}
              >
                <PrevChevron size={16} />
              </button>
              <button
                type="button"
                onClick={() => setChunksPage(Math.min(chunksTotalPages, chunksPage + 1))}
                disabled={chunksPage >= chunksTotalPages || chunksLoading}
                aria-label={t('common.next')}
                className={iconButtonClass}
              >
                <NextChevron size={16} />
              </button>
              <Button variant="outline" size="sm" onClick={() => setChunksTarget(null)}>
                {t('common.close')}
              </Button>
            </div>
          </div>
        }
      >
        {chunksLoading && (
          <div className="space-y-2" aria-busy="true">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-20 rounded-md cnas-skeleton" />
            ))}
          </div>
        )}

        {!chunksLoading && chunksError && (
          <div className="flex items-start gap-2 rounded-md border border-error-100 bg-error-50 px-3 py-2 text-sm text-error-700">
            <AlertTriangle size={16} className="mt-0.5 shrink-0" />
            <span>{t('admin.doc-chunks-load-error')}</span>
          </div>
        )}

        {!chunksLoading && !chunksError && chunks.length === 0 && (
          <p className="py-6 text-center text-sm text-neutral-500">{t('admin.doc-chunks-empty')}</p>
        )}

        {!chunksLoading && !chunksError && chunks.length > 0 && (
          <ol className="space-y-2">
            {chunks.map((chunk) => (
              <li key={chunk.id} className="rounded-md border border-neutral-200 bg-neutral-50 p-3">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-neutral-500">
                  <Badge color="neutral">
                    {t('admin.doc-chunk-page', { page: numberFormat.format(chunk.page) })}
                  </Badge>
                  <span className="tnum">
                    {t('admin.doc-chunk-index', {
                      index: numberFormat.format(chunk.chunkIndex + 1),
                    })}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="tnum">
                    {t('admin.doc-chunk-chars', { count: numberFormat.format(chunk.chars) })}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="tnum">
                    {t('admin.doc-chunk-tokens', { count: numberFormat.format(chunk.tokenCount) })}
                  </span>
                </div>
                <p
                  dir="auto"
                  className="mt-2 whitespace-pre-wrap break-words text-xs leading-relaxed text-neutral-700"
                >
                  {chunk.content}
                </p>
              </li>
            ))}
          </ol>
        )}
      </Dialog>

      {/* Reindex confirmation */}
      <Dialog
        open={reindexTarget !== null}
        onClose={() => setReindexTarget(null)}
        title={t('admin.doc-reindex-title')}
        footer={
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setReindexTarget(null)} disabled={busyAction !== null}>
              {t('common.cancel')}
            </Button>
            <Button
              variant="primary"
              onClick={() => void confirmReindex()}
              disabled={busyAction !== null}
            >
              {t('admin.doc-reindex')}
            </Button>
          </div>
        }
      >
        {reindexTarget && (
          <div className="space-y-2">
            <p dir="auto" className="break-all text-sm font-medium text-neutral-800">
              {reindexTarget.fileName}
            </p>
            <p className="text-sm leading-relaxed text-neutral-600">
              {t('admin.doc-reindex-confirm')}
            </p>
          </div>
        )}
      </Dialog>

      {/* Delete confirmation */}
      <Dialog
        open={deleting !== null}
        onClose={() => setDeleting(null)}
        title={t('admin.doc-delete-title')}
        footer={
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setDeleting(null)}>
              {t('common.cancel')}
            </Button>
            <Button variant="danger" onClick={confirmDelete} disabled={busy}>
              {t('admin.doc-delete')}
            </Button>
          </div>
        }
      >
        {deleting && (
          <div className="space-y-2">
            <p className="break-all text-sm text-neutral-800">{deleting.fileName}</p>
            <p className="text-sm text-neutral-600">{t('admin.doc-delete-confirm')}</p>
          </div>
        )}
      </Dialog>
    </div>
  );
}
