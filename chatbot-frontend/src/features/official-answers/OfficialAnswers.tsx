import { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import {
  Search, LayoutGrid, Rows3, Download, AlertTriangle, RefreshCw,
  FolderTree, ChevronDown, ChevronLeft, ChevronRight, X, BookOpen, Filter,
} from 'lucide-react';
import { useI18n } from '@/config/I18nProvider';
import { useConfig } from '@/config/ConfigProvider';
import { useAuth } from '@/config/AuthProvider';
import { Button } from '@/design/Button';
import { Badge } from '@/design/Badge';
import { EmptyState } from '@/design/EmptyState';
import { HighlightedText } from '@/design/HighlightedText';
import { toastSuccess, toastWarning } from '@/design/Toast';
import {
  fetchPublishedQaById, fetchPublishedQaStats, searchPublishedQa,
  type QaPublished,
} from '@/lib/qa';
import { tokenize } from '@/lib/text';
import { formatDate } from '@/lib/format';
import { exportCsv } from '@/lib/export';
import { checkDlp } from '@/lib/dlp';
import { openQuickEntryPrefill, replaceHash } from '@/lib/nav';
import type { QaSearchParams, QaSort, QaStats } from '@/lib/api/types';
import { QaDetailDrawer } from './QaDetailDrawer';

type ViewMode = 'cards' | 'table';
type SortMode = 'recent' | 'alpha';

const VIEW_KEY = 'cnas-official-answers-view';

/** Server ceiling per page; the CSV export walks that many rows per request. */
const EXPORT_PAGE_SIZE = 200;
/** Safety bound for the export walk (25 × 200 = 5 000 answers). */
const EXPORT_PAGE_CAP = 25;

interface OfficialAnswersProps {
  initialQaId?: string | null;
}

function readHashParams(): URLSearchParams {
  const raw = window.location.hash.slice(1);
  const idx = raw.indexOf('?');
  return new URLSearchParams(idx >= 0 ? raw.slice(idx + 1) : '');
}

function makeWindow(current: number, total: number): (number | '…')[] {
  if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1);
  const pages: (number | '…')[] = [1];
  const start = Math.max(2, current - 1);
  const end = Math.min(total - 1, current + 1);
  if (start > 2) pages.push('…');
  for (let p = start; p <= end; p++) pages.push(p);
  if (end < total - 1) pages.push('…');
  pages.push(total);
  return pages;
}

export function OfficialAnswers({ initialQaId }: OfficialAnswersProps) {
  const { t, lang, dir } = useI18n();
  const { config } = useConfig();
  const { user } = useAuth();
  const pa = config.publishedAnswers;

  const params = useMemo(() => readHashParams(), []);

  const [items, setItems] = useState<QaPublished[]>([]);
  /** Total of the current server filters (browse mode). */
  const [total, setTotal] = useState(0);
  /** Published counters: total, last update, per-category (sidebar). */
  const [stats, setStats] = useState<QaStats | null>(null);
  const [loading, setLoading] = useState(true);
  /** True while a later page/filters are in flight (the rows swap in place). */
  const [refreshing, setRefreshing] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [error, setError] = useState(false);

  const [query, setQuery] = useState(params.get('q') ?? '');
  const [debouncedQuery, setDebouncedQuery] = useState(params.get('q') ?? '');
  const [categoryFilter, setCategoryFilter] = useState(params.get('cat') ?? '');
  const [subDirectionFilter, setSubDirectionFilter] = useState(params.get('dir') ?? '');
  const [languageFilter, setLanguageFilter] = useState(params.get('lang') ?? '');
  const [periodFilter, setPeriodFilter] = useState(params.get('period') ?? '');
  const [sort, setSort] = useState<SortMode>('recent');
  const [view, setView] = useState<ViewMode>(() => {
    const stored = localStorage.getItem(VIEW_KEY);
    return stored === 'table' || stored === 'cards' ? stored : pa.defaultView;
  });
  const [page, setPage] = useState(1);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  // Bumped after a write so the page and the counters refetch.
  const [reloadKey, setReloadKey] = useState(0);

  const [detailId, setDetailId] = useState<string | null>(initialQaId ?? params.get('id'));
  const [detailQa, setDetailQa] = useState<QaPublished | null>(null);
  const [detailLoading, setDetailLoading] = useState<boolean>(!!(initialQaId ?? params.get('id')));
  const [detailNotFound, setDetailNotFound] = useState(false);

  const searchRef = useRef<HTMLInputElement>(null);
  const resultsRef = useRef<HTMLDivElement>(null);

  const isEditor = user?.role === 'supervisor' || user?.role === 'admin';

  const reload = useCallback(() => setReloadKey((k) => k + 1), []);

  useEffect(() => {
    searchRef.current?.focus();
  }, []);

  // Debounced query (250 ms). The page reset is folded in so a keystroke
  // produces one request, not "current page, then page 1".
  useEffect(() => {
    const id = window.setTimeout(() => {
      setDebouncedQuery(query);
      setPage(1);
    }, 250);
    return () => window.clearTimeout(id);
  }, [query]);

  // React to external deep-links (e.g. from Ranking / Dashboard / QuickEntry).
  useEffect(() => {
    if (initialQaId) setDetailId(initialQaId);
  }, [initialQaId]);

  // The two halves of this screen are server queries now (§3.2 arbitrage):
  // the server owns paging, filtering, matching (reference question +
  // variants, FR/AR) and sorting; a query below `minQueryLength` browses the
  // pages, a real query walks the same paged engine. No local whole-table
  // scoring anymore.
  const tokens = useMemo(() => {
    const q = debouncedQuery.trim();
    if (q.length < pa.minQueryLength) return [];
    return tokenize(q);
  }, [debouncedQuery, pa.minQueryLength]);

  // Published counters, read once (and after a write) instead of being counted
  // out of a downloaded table.
  useEffect(() => {
    const controller = new AbortController();
    fetchPublishedQaStats(controller.signal)
      .then((res) => setStats(res))
      .catch(() => undefined);
    return () => controller.abort();
  }, [reloadKey]);

  // Category counts (published only) and available sub-directions.
  const categoryCounts = useMemo(() => {
    const map = new Map<string, number>();
    for (const row of stats?.by_category ?? []) {
      if (row.category) map.set(row.category, row.count);
    }
    return map;
  }, [stats]);

  // A sub-direction is a *set* of categories; sending the intersection is what
  // keeps the pager counting the right rows.
  const serverCategory = useMemo(() => {
    if (!categoryFilter && !subDirectionFilter) return '';
    return config.categories
      .filter(
        (c) =>
          (!subDirectionFilter || c.subDirection === subDirectionFilter) &&
          (!categoryFilter || c.id === categoryFilter)
      )
      .map((c) => c.id)
      .join(',');
  }, [categoryFilter, subDirectionFilter, config.categories]);
  // Filters matching no category at all: the result is empty by definition, and
  // asking the server for "no category" would return everything instead.
  const emptyFilters =
    (categoryFilter !== '' || subDirectionFilter !== '') && serverCategory === '';

  // "Published within N days" becomes an explicit lower bound.
  const periodStart = useMemo(() => {
    const days = Number(periodFilter);
    if (!periodFilter || !Number.isFinite(days) || days <= 0) return '';
    return new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString();
  }, [periodFilter]);

  // One params shape for both modes (browse + search): the query joins when
  // it is long enough; 'relevance' no longer exists since the ranking is the
  // server's (recent recency or A–Z).
  const serverParams = useMemo<QaSearchParams>(() => {
    const sortMode: QaSort = sort === 'alpha' ? 'alpha' : 'recent';
    return {
      page: Math.max(0, page - 1),
      size: pa.pageSize,
      sort: sortMode,
      dir: sortMode === 'alpha' ? 'asc' : 'desc',
      ...(serverCategory ? { category: serverCategory } : {}),
      ...(languageFilter === 'ar' ? { lang: 'ar' } : {}),
      ...(periodStart ? { publishedFrom: periodStart } : {}),
      ...(tokens.length > 0 ? { q: debouncedQuery.trim() } : {}),
    };
  }, [page, pa.pageSize, sort, serverCategory, languageFilter, periodStart, tokens, debouncedQuery]);

  // One paged request per (page, filters, query) change — browse and search
  // share it (§3.2). Aborting keeps a fast click on the pager or a fast
  // typist from rendering an out-of-date page.
  useEffect(() => {
    const controller = new AbortController();
    let active = true;
    if (emptyFilters) {
      setItems([]);
      setTotal(0);
      setLoading(false);
      return () => controller.abort();
    }
    setRefreshing(true);
    searchPublishedQa(serverParams, controller.signal)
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
  }, [serverParams, emptyFilters, reloadKey]);

  const subDirections = useMemo(() => {
    const set = new Set<string>();
    for (const c of config.categories) if (c.subDirection) set.add(c.subDirection);
    return Array.from(set).sort();
  }, [config.categories]);

  // Same source in both modes since §3.2: the server page (matches included,
  // the query filters server-side; ranking is the server's: recency or A–Z).
  const listTotal = total;
  const totalPages = Math.max(1, Math.ceil(listTotal / pa.pageSize));
  const currentPage = Math.min(page, totalPages);
  const pagedItems = items;

  // Never stay on a page the current filters no longer have.
  useEffect(() => {
    if (page > totalPages) setPage(totalPages);
  }, [page, totalPages]);

  // Sync filters to the URL (shareable), without triggering a route change.
  useEffect(() => {
    const next: Record<string, string> = {};
    if (query) next.q = query;
    if (categoryFilter) next.cat = categoryFilter;
    if (subDirectionFilter) next.dir = subDirectionFilter;
    if (languageFilter) next.lang = languageFilter;
    if (periodFilter) next.period = periodFilter;
    if (detailId) next.id = detailId;
    replaceHash('official-answers', next);
  }, [query, categoryFilter, subDirectionFilter, languageFilter, periodFilter, detailId]);

  // Load the detail (from the loaded list, or by id for deep-links).
  useEffect(() => {
    let cancelled = false;
    if (!detailId) {
      setDetailQa(null);
      setDetailNotFound(false);
      return;
    }
    const local = items.find((qa) => qa.id === detailId);
    if (local) {
      setDetailQa(local);
      setDetailNotFound(false);
      setDetailLoading(false);
      return;
    }
    setDetailLoading(true);
    setDetailNotFound(false);
    fetchPublishedQaById(detailId)
      .then((qa) => {
        if (cancelled) return;
        setDetailQa(qa);
        setDetailNotFound(!qa);
      })
      .catch(() => {
        if (cancelled) return;
        setDetailNotFound(true);
        setDetailQa(null);
      })
      .finally(() => {
        if (!cancelled) setDetailLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [detailId, items]);

  // Newest update over *all* published answers, so the header does not change
  // meaning when the visible page changes.
  const lastUpdate = stats?.last_updated_at ?? null;
  const totalPublished = stats?.total_published ?? 0;

  const setViewMode = (v: ViewMode) => {
    setView(v);
    localStorage.setItem(VIEW_KEY, v);
  };

  const changeView = (v: ViewMode) => setViewMode(v);

  const PrevChevron = dir === 'rtl' ? ChevronRight : ChevronLeft;
  const NextChevron = dir === 'rtl' ? ChevronLeft : ChevronRight;

  const handleReportToCollection = () => {
    const dlp = checkDlp(debouncedQuery, config.dlpRules);
    if (dlp.blocked.length > 0 || dlp.warnings.length > 0) {
      toastWarning(t('toast.dlp-warned'));
      openQuickEntryPrefill('');
      return;
    }
    openQuickEntryPrefill(debouncedQuery.trim());
  };

  // Every matching answer, not just the visible page: the export walks the
  // paged contract in either mode (the §3.2 search runs on the same engine),
  // so this never reads a whole table; the bound is a safety rail, not an
  // expected cost.
  const collectForExport = useCallback(async (): Promise<QaPublished[]> => {
    if (emptyFilters) return [];
    const first = await searchPublishedQa({ ...serverParams, page: 0, size: EXPORT_PAGE_SIZE });
    const all = [...first.items];
    const pages = Math.min(Math.ceil(first.total / EXPORT_PAGE_SIZE), EXPORT_PAGE_CAP);
    for (let p = 1; p < pages; p += 1) {
      const next = await searchPublishedQa({ ...serverParams, page: p, size: EXPORT_PAGE_SIZE });
      all.push(...next.items);
    }
    return all;
  }, [emptyFilters, serverParams]);

  const handleExport = () => {
    if (exporting) return;
    const cols = pa.columns
      .filter((c) => c.visible)
      .sort((a, b) => a.order - b.order)
      .map((c) => ({
        key: c.id,
        label: lang === 'fr' ? c.labelFr : c.labelAr,
      }));
    setExporting(true);
    collectForExport()
      .then((all) => {
        const rows = all.map((qa) => {
          const cat = config.categories.find((c) => c.id === qa.categoryId);
          return {
            question: qa.questionFr,
            category: cat ? (lang === 'fr' ? cat.labelFr : cat.labelAr) : '',
            variants: qa.variants.join(' | '),
            publishedAt: formatDate(qa.publishedAt, lang),
          } as Record<string, unknown>;
        });
        exportCsv(rows, cols, 'reponses-officielles.csv');
        toastSuccess(t('export.done'));
      })
      .catch(() => {
        toastWarning(t('official-answers.error-desc'));
      })
      .finally(() => setExporting(false));
  };

  const onListKeyDown = (e: React.KeyboardEvent) => {
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
    const nodes = Array.from(
      (e.currentTarget as HTMLElement).querySelectorAll<HTMLElement>('[data-qa-item]')
    );
    if (nodes.length === 0) return;
    const activeEl = document.activeElement as HTMLElement | null;
    const idx = activeEl ? nodes.indexOf(activeEl) : -1;
    const next = e.key === 'ArrowDown' ? Math.min(nodes.length - 1, idx + 1) : Math.max(0, idx - 1);
    e.preventDefault();
    nodes[next]?.focus();
  };

  const activeCategories = config.categories.filter((c) => c.active);

  return (
    <div className="w-full px-6 py-6 space-y-4">
      {/* Header */}
      <div className="flex items-start justify-between gap-3 flex-wrap">
        <div>
          <h2 className="text-xl font-semibold text-neutral-800 inline-flex items-center gap-2">
            <BookOpen size={20} className="text-primary-600" />
            {t('official-answers.title')}
          </h2>
          <p className="text-sm text-neutral-500 mt-0.5">{t('official-answers.subtitle')}</p>
          <p className="text-xs text-neutral-400 mt-1">
            <span className="tnum">{t('official-answers.count', { count: totalPublished })}</span>
            {lastUpdate && (
              <>
                {' · '}
                {t('official-answers.last-update', { date: formatDate(lastUpdate, lang) })}
              </>
            )}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <div className="inline-flex rounded-md border border-neutral-300 overflow-hidden">
            <button
              type="button"
              onClick={() => changeView('cards')}
              aria-pressed={view === 'cards'}
              aria-label={t('official-answers.view-cards')}
              className={[
                'inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium transition-colors',
                view === 'cards' ? 'bg-primary-600 text-white' : 'bg-white text-neutral-600 hover:bg-neutral-50',
              ].join(' ')}
            >
              <LayoutGrid size={14} />
              <span className="hidden sm:inline">{t('official-answers.view-cards')}</span>
            </button>
            <button
              type="button"
              onClick={() => changeView('table')}
              aria-pressed={view === 'table'}
              aria-label={t('official-answers.view-table')}
              className={[
                'inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium transition-colors border-s border-neutral-300',
                view === 'table' ? 'bg-primary-600 text-white' : 'bg-white text-neutral-600 hover:bg-neutral-50',
              ].join(' ')}
            >
              <Rows3 size={14} />
              <span className="hidden sm:inline">{t('official-answers.view-table')}</span>
            </button>
          </div>
          {isEditor && (
            <Button variant="ghost" size="sm" icon={<Download size={14} />} onClick={handleExport} disabled={exporting}>
              {t('official-answers.export')}
            </Button>
          )}
        </div>
      </div>

      {/* Search */}
      <div className="relative">
        <Search size={20} className="absolute top-1/2 -translate-y-1/2 start-3.5 text-neutral-400 pointer-events-none" />
        <input
          ref={searchRef}
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={t('official-answers.search-placeholder')}
          aria-label={t('official-answers.search-placeholder')}
          className="w-full bg-white border border-neutral-300 rounded-lg text-base text-neutral-800 placeholder:text-neutral-500 ps-11 pe-4 py-3 transition-all duration-fast focus:border-primary-500 focus:shadow-[0_0_0_2px_#fff,0_0_0_4px_var(--cnas-primary-600)] focus:outline-none"
        />
        {query && (
          <button
            type="button"
            onClick={() => setQuery('')}
            aria-label={t('common.close')}
            className="absolute top-1/2 -translate-y-1/2 end-3 p-1 rounded text-neutral-400 hover:text-neutral-700 hover:bg-neutral-100"
          >
            <X size={16} />
          </button>
        )}
      </div>

      <div className="flex gap-4 items-start">
        {/* Category sidebar */}
        {pa.filters.categories && (
          <aside className="hidden lg:block w-56 flex-shrink-0">
            <div className="bg-white border border-neutral-200 rounded-lg p-3">
              <button
                type="button"
                onClick={() => setSidebarOpen((v) => !v)}
                aria-expanded={sidebarOpen}
                className="w-full flex items-center gap-1.5 text-xs font-semibold text-neutral-500 uppercase mb-2 hover:text-neutral-700"
              >
                <FolderTree size={14} />
                {t('official-answers.categories')}
                <ChevronDown size={13} className={`ms-auto transition-transform ${sidebarOpen ? '' : '-rotate-90'}`} />
              </button>
              {sidebarOpen && (
                <ul className="space-y-0.5">
                  <li>
                    <button
                      type="button"
                      onClick={() => {
                        setCategoryFilter('');
                        setPage(1);
                      }}
                      className={[
                        'w-full text-start text-sm px-2 py-1.5 rounded-md transition-colors flex items-center justify-between gap-2',
                        categoryFilter === '' ? 'bg-primary-50 text-primary-700 font-medium' : 'text-neutral-600 hover:bg-neutral-50',
                      ].join(' ')}
                    >
                      <span className="truncate">{t('common.all')}</span>
                      <span className="text-xs tnum text-neutral-400">{totalPublished}</span>
                    </button>
                  </li>
                  {activeCategories.map((cat) => {
                    const count = categoryCounts.get(cat.id) ?? 0;
                    return (
                      <li key={cat.id}>
                        <button
                          type="button"
                          disabled={count === 0}
                          onClick={() => {
                            setCategoryFilter(cat.id === categoryFilter ? '' : cat.id);
                            setPage(1);
                          }}
                          className={[
                            'w-full text-start text-sm px-2 py-1.5 rounded-md transition-colors flex items-center justify-between gap-2',
                            categoryFilter === cat.id ? 'bg-primary-50 text-primary-700 font-medium' : 'text-neutral-600 hover:bg-neutral-50',
                            count === 0 ? 'opacity-40 cursor-not-allowed' : '',
                          ].join(' ')}
                        >
                          <span className="truncate">{lang === 'fr' ? cat.labelFr : cat.labelAr}</span>
                          <span className="text-xs tnum text-neutral-400">{count}</span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          </aside>
        )}

        <div className="flex-1 min-w-0 space-y-3" aria-busy={refreshing}>
          {/* Filters bar */}
          <div className="bg-white border border-neutral-200 rounded-lg p-3 flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-neutral-500 uppercase">
              <Filter size={13} />
              {t('official-answers.filters')}
            </span>

            {pa.filters.subDirection && subDirections.length > 0 && (
              <select
                value={subDirectionFilter}
                onChange={(e) => {
                  setSubDirectionFilter(e.target.value);
                  setPage(1);
                }}
                aria-label={t('official-answers.filter-subdirection')}
                className="border border-neutral-300 rounded-md text-sm px-2 py-1.5 bg-white cursor-pointer focus:border-primary-500 focus:outline-none"
              >
                <option value="">{t('official-answers.filter-subdirection')}: {t('common.all')}</option>
                {subDirections.map((sd) => (
                  <option key={sd} value={sd}>{sd}</option>
                ))}
              </select>
            )}

            {pa.filters.language && (
              <select
                value={languageFilter}
                onChange={(e) => {
                  setLanguageFilter(e.target.value);
                  setPage(1);
                }}
                aria-label={t('official-answers.filter-language')}
                className="border border-neutral-300 rounded-md text-sm px-2 py-1.5 bg-white cursor-pointer focus:border-primary-500 focus:outline-none"
              >
                <option value="">{t('official-answers.filter-language')}: {t('common.all')}</option>
                <option value="ar">{t('official-answers.lang-ar')}</option>
              </select>
            )}

            {pa.filters.period && (
              <select
                value={periodFilter}
                onChange={(e) => {
                  setPeriodFilter(e.target.value);
                  setPage(1);
                }}
                aria-label={t('official-answers.filter-period')}
                className="border border-neutral-300 rounded-md text-sm px-2 py-1.5 bg-white cursor-pointer focus:border-primary-500 focus:outline-none"
              >
                <option value="">{t('official-answers.filter-period')}: {t('official-answers.period-all')}</option>
                <option value="30">{t('official-answers.period-30')}</option>
                <option value="90">{t('official-answers.period-90')}</option>
                <option value="365">{t('official-answers.period-365')}</option>
              </select>
            )}

            <div className="flex-1" />

            <select
              value={sort}
              onChange={(e) => {
                setSort(e.target.value as SortMode);
                setPage(1);
              }}
              aria-label={t('official-answers.sort')}
              className="border border-neutral-300 rounded-md text-sm px-2 py-1.5 bg-white cursor-pointer focus:border-primary-500 focus:outline-none"
            >
              <option value="recent">{t('official-answers.sort-recent')}</option>
              <option value="alpha">{t('official-answers.sort-alpha')}</option>
            </select>
          </div>

          {/* Results count announcement */}
          <p aria-live="polite" className="text-xs text-neutral-500">
            {t('official-answers.results', { count: listTotal })}
            {tokens.length > 0 && <span className="text-neutral-400"> · {t('official-answers.hint-server')}</span>}
          </p>

          {/* States */}
          {loading && (
            <div className="space-y-2">
              {[1, 2, 3, 4].map((i) => (
                <div key={i} className="h-24 rounded-lg cnas-skeleton" />
              ))}
            </div>
          )}

          {!loading && error && (
            <EmptyState
              icon={<AlertTriangle size={28} />}
              title={t('official-answers.error-title')}
              description={t('official-answers.error-desc')}
              action={
                <Button variant="outline" icon={<RefreshCw size={14} />} onClick={reload}>
                  {t('official-answers.retry')}
                </Button>
              }
            />
          )}

          {!loading && !error && listTotal === 0 && (
            <EmptyState
              icon={<BookOpen size={28} />}
              title={t('official-answers.empty-title')}
              description={t('official-answers.empty-desc')}
              action={
                <Button variant="primary" onClick={handleReportToCollection}>
                  {t('official-answers.report-to-collection')}
                </Button>
              }
            />
          )}

          {!loading && !error && listTotal > 0 && (
            <>
              {view === 'cards' ? (
                <div ref={resultsRef} onKeyDown={onListKeyDown} className="space-y-2">
                  {pagedItems.map((qa) => {
                    const cat = config.categories.find((c) => c.id === qa.categoryId);
                    return (
                      <button
                        key={qa.id}
                        type="button"
                        data-qa-item
                        onClick={() => setDetailId(qa.id)}
                        className="group w-full text-start bg-white border border-neutral-200 rounded-lg px-4 py-3 hover:border-primary-300 hover:shadow-sm transition-all duration-fast focus:outline-none focus:border-primary-500 focus:shadow-[0_0_0_2px_#fff,0_0_0_4px_var(--cnas-primary-600)]"
                      >
                        <p className="text-sm font-medium text-neutral-800">
                          <HighlightedText text={qa.questionFr} tokens={tokens} />
                        </p>
                        {qa.questionAr && (
                          <p className="text-xs text-neutral-500 mt-0.5" dir="rtl">
                            {qa.questionAr}
                          </p>
                        )}
                        {qa.answerFr && (
                          <p className="text-xs text-neutral-500 mt-1.5 line-clamp-3">
                            <HighlightedText
                              text={
                                qa.answerFr.length > pa.excerptLength
                                  ? `${qa.answerFr.slice(0, pa.excerptLength)}…`
                                  : qa.answerFr
                              }
                              tokens={tokens}
                            />
                          </p>
                        )}
                        <div className="flex flex-wrap items-center gap-2 mt-2">
                          {cat && (
                            <Badge color={cat.color}>{lang === 'fr' ? cat.labelFr : cat.labelAr}</Badge>
                          )}
                          <span className="text-[11px] text-neutral-400 tnum">{formatDate(qa.publishedAt, lang)}</span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              ) : (
                <div ref={resultsRef} onKeyDown={onListKeyDown} className="bg-white border border-neutral-200 rounded-lg overflow-hidden">
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="border-b border-neutral-200 bg-neutral-50 text-xs text-neutral-500 uppercase tracking-wide">
                          {pa.columns
                            .filter((c) => c.visible)
                            .sort((a, b) => a.order - b.order)
                            .map((col) => (
                              <th key={col.id} className="text-start font-medium px-3 py-2.5" style={col.width ? { width: col.width } : undefined}>
                                {lang === 'fr' ? col.labelFr : col.labelAr}
                              </th>
                            ))}
                        </tr>
                      </thead>
                      <tbody>
                        {pagedItems.map((qa) => {
                          const cat = config.categories.find((c) => c.id === qa.categoryId);
                          return (
                            <tr
                              key={qa.id}
                              data-qa-item
                              tabIndex={0}
                              onClick={() => setDetailId(qa.id)}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') setDetailId(qa.id);
                              }}
                              className="border-b border-neutral-100 hover:bg-neutral-50 cursor-pointer transition-colors focus:outline-none focus:bg-primary-50"
                            >
                              {pa.columns
                                .filter((c) => c.visible)
                                .sort((a, b) => a.order - b.order)
                                .map((col) => {
                                  if (col.id === 'question') {
                                    return (
                                      <td key={col.id} className="px-3 py-2.5 text-neutral-800 max-w-xs">
                                        <p className="truncate">
                                          <HighlightedText text={qa.questionFr} tokens={tokens} />
                                        </p>
                                        {qa.questionAr && (
                                          <p className="text-xs text-neutral-400 truncate mt-0.5" dir="rtl">{qa.questionAr}</p>
                                        )}
                                      </td>
                                    );
                                  }
                                  if (col.id === 'category') {
                                    return (
                                      <td key={col.id} className="px-3 py-2.5">
                                        {cat ? (
                                          <Badge color={cat.color}>{lang === 'fr' ? cat.labelFr : cat.labelAr}</Badge>
                                        ) : (
                                          <span className="text-xs text-neutral-300">—</span>
                                        )}
                                      </td>
                                    );
                                  }
                                  if (col.id === 'variants') {
                                    return (
                                      <td key={col.id} className="px-3 py-2.5 text-neutral-500 text-xs">
                                        {qa.variants.length > 0 ? qa.variants.join(' · ') : '—'}
                                      </td>
                                    );
                                  }
                                  if (col.id === 'publishedAt') {
                                    return (
                                      <td key={col.id} className="px-3 py-2.5 text-neutral-500 text-xs tnum">
                                        {formatDate(qa.publishedAt, lang)}
                                      </td>
                                    );
                                  }
                                  return <td key={col.id} className="px-3 py-2.5" />;
                                })}
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* Pagination */}
              {listTotal > 0 && (
                <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                  <span className="text-xs text-neutral-500 tnum">
                    {listTotal === 0 ? 0 : (currentPage - 1) * pa.pageSize + 1}–
                    {Math.min(currentPage * pa.pageSize, listTotal)} / {listTotal}
                  </span>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => setPage(Math.max(1, currentPage - 1))}
                      disabled={currentPage === 1}
                      aria-label={t('common.previous')}
                      className="inline-flex items-center justify-center w-8 h-8 rounded-md border border-neutral-200 text-neutral-600 hover:bg-neutral-50 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                    >
                      <PrevChevron size={16} />
                    </button>
                    {makeWindow(currentPage, totalPages).map((item, i) =>
                      item === '…' ? (
                        <span key={`gap-${i}`} className="px-1.5 text-sm text-neutral-400">…</span>
                      ) : (
                        <button
                          key={item}
                          type="button"
                          onClick={() => setPage(item)}
                          aria-current={item === currentPage ? 'page' : undefined}
                          className={[
                            'inline-flex items-center justify-center min-w-[2rem] h-8 px-2 rounded-md border text-sm font-medium tnum transition-colors',
                            item === currentPage
                              ? 'bg-primary-600 text-white border-primary-600'
                              : 'bg-white text-neutral-600 border-neutral-200 hover:bg-neutral-50',
                          ].join(' ')}
                        >
                          {item}
                        </button>
                      )
                    )}
                    <button
                      type="button"
                      onClick={() => setPage(Math.min(totalPages, currentPage + 1))}
                      disabled={currentPage === totalPages}
                      aria-label={t('common.next')}
                      className="inline-flex items-center justify-center w-8 h-8 rounded-md border border-neutral-200 text-neutral-600 hover:bg-neutral-50 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                    >
                      <NextChevron size={16} />
                    </button>
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </div>

      <QaDetailDrawer
        open={detailId !== null}
        qa={detailQa}
        loading={detailLoading}
        notFound={detailNotFound}
        highlight={tokens}
        onClose={() => setDetailId(null)}
      />
    </div>
  );
}
