import { useState, useEffect, useMemo, useCallback } from 'react';
import {
  Search, CheckSquare, Square, FileText, Download,
  TrendingUp, ArrowUpDown, X, CheckCircle2, Save, Columns3,
  BookOpen,
} from 'lucide-react';
import { useI18n } from '@/config/I18nProvider';
import { useConfig } from '@/config/ConfigProvider';
import { fetchQuestionStats, patchQuestion, questionCoverage, searchQuestionsFull } from '@/lib/api/questions';
import { getQaPair, createQaPair, updateQaPair } from '@/lib/api/qa';
import type { Question, QuestionSearchParams, QuestionStats, QAPair } from '@/lib/api/types';
import { Pager } from '@/design/Pager';
import { getIcon } from '@/lib/icons';
import { exportCsv } from '@/lib/export';
import { openQaDetail } from '@/lib/nav';
import { Badge } from '@/design/Badge';
import { Button } from '@/design/Button';
import { Input, Textarea } from '@/design/Input';
import { KpiCard } from '@/design/KpiCard';
import { Drawer } from '@/design/Drawer';
import { Dialog } from '@/design/Dialog';
import { Chip } from '@/design/Chip';
import { EmptyState } from '@/design/EmptyState';
import { toastSuccess, toastError } from '@/design/Toast';
import type { SavedView } from '@/config/schema';

type SortField = 'volume' | 'label' | 'created_at';
type SortDir = 'asc' | 'desc';

const PAGE_SIZE = 10;
/** Cap of the export walk: 25 pages of 200 (same ceiling as the other screens). */
const EXPORT_SIZE = 200;

/* Column ratio fallbacks (col.width lives in the user config; these are only
   safety defaults if a column ships without one). */
const DEFAULT_COL_WIDTH: Record<string, number> = {
  question: 300,
  variants: 200,
  category: 140,
  volume: 100,
  trend: 100,
  status: 120,
  createdAt: 140,
};

/* Fixed column sleeves: selection + row action. The data columns share the
   remaining width proportionally (see the <colgroup> below). */
const COL_SELECT_PX = 40;
/* Rail d'action dimensionné au libellé complet « Convertir en Q/R » :
   95 (texte mesuré) + 14 (icône) + 6 (gap) + 24 (padding bouton) + 24 (padding cellule) + 5 (marge) = 168.
   Aucune troncature sur la CTA principale, quelle que soit la largeur d'écran. */
const COL_ACTION_PX = 168;

const sortableHeaders: Record<string, SortField> = {
  question: 'label',
  volume: 'volume',
  createdAt: 'created_at',
};

export function Ranking({ editQaId, initialSearch }: { editQaId?: string; initialSearch?: string }) {
  const { t, lang } = useI18n();
  const { config, updateConfig } = useConfig();
  /** Current page only — full rows so the visible AR-formulation columns render. */
  const [rows, setRows] = useState<Question[]>([]);
  const [total, setTotal] = useState(0);
  const [stats, setStats] = useState<QuestionStats | null>(null);
  /** question id → published Q/R id, page-scoped (server coverage contract). */
  const [coverage, setCoverage] = useState<Map<string, string>>(new Map());
  const [loading, setLoading] = useState(true);
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('');
  const [categoryFilter, setCategoryFilter] = useState<string>('');
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [sortField, setSortField] = useState<SortField>('volume');
  const [sortDir, setSortDir] = useState<SortDir>('desc');
  const [conversionOpen, setConversionOpen] = useState(false);
  const [conversionQuestion, setConversionQuestion] = useState<Question | null>(null);
  const [saveViewOpen, setSaveViewOpen] = useState(false);
  const [viewName, setViewName] = useState('');
  const [columnsOpen, setColumnsOpen] = useState(false);
  const [page, setPage] = useState(1);
  const [conversionEditQa, setConversionEditQa] = useState<QAPair | null>(null);
  const [pendingEditId, setPendingEditId] = useState<string | null>(editQaId ?? null);
  /** Bumped after every write so the page, coverage and stats refetch. */
  const [reloadKey, setReloadKey] = useState(0);

  /** Query params shared by the page call, the coverage call and the export. */
  const appliedQuery = useMemo<QuestionSearchParams>(
    () => ({
      q: search.trim() || undefined,
      status: statusFilter || undefined,
      category: categoryFilter || undefined,
      // Server contract: `created_at` maps to the `created` sort key (B0b).
      sort: sortField === 'created_at' ? 'created' : sortField,
      dir: sortDir,
    }),
    [search, statusFilter, categoryFilter, sortField, sortDir],
  );

  const loadPage = useCallback(async () => {
    setLoading(true);
    try {
      // fields=full: the visible-by-default columns carry the AR formulations
      // ("Variantes"), which the lean summary does not ship.
      const pageData = await searchQuestionsFull({ ...appliedQuery, page: page - 1, size: PAGE_SIZE });
      setRows(pageData.items);
      setTotal(pageData.total);
    } catch {
      // Keep the table empty on failure.
    }
    setLoading(false);
  }, [appliedQuery, page]);

  useEffect(() => { void loadPage(); }, [loadPage, reloadKey]);

  // Dashboard aggregates (global totals, converted, published Q/R) — reload
  // only on writes, page navigation does not change them.
  useEffect(() => {
    let cancelled = false;
    fetchQuestionStats()
      .then((s) => { if (!cancelled) setStats(s); })
      .catch(() => undefined);
    return () => { cancelled = true; };
  }, [reloadKey]);

  // Applied search trails the input by 300 ms: every change is a server
  // round-trip, so a keystroke must not fire a request per character.
  useEffect(() => {
    const id = setTimeout(() => setSearch(searchInput), 300);
    return () => clearTimeout(id);
  }, [searchInput]);

  // Deep-link (from the official answers module): edit an existing Q/R
  // through the same conversion drawer — no duplicated form, no whole-table
  // download: the pair is fetched by id when the link opens.
  useEffect(() => {
    setPendingEditId(editQaId ?? null);
  }, [editQaId]);

  useEffect(() => {
    if (!pendingEditId) return undefined;
    let cancelled = false;
    getQaPair(pendingEditId)
      .then((data) => {
        if (cancelled) return;
        setConversionEditQa(data);
        setConversionOpen(true);
        setPendingEditId(null);
      })
      .catch(() => {
        if (cancelled) return;
        toastError(t('toast.error'));
        setPendingEditId(null);
      });
    return () => {
      cancelled = true;
    };
  }, [pendingEditId, t]);

  // Deep-link (from the official answers module): prefilter the list.
  useEffect(() => {
    if (initialSearch) {
      setSearchInput(initialSearch);
      setSearch(initialSearch);
    }
  }, [initialSearch]);

  // Page-scoped coverage (Lot B0c): first published Q/R per on-screen id.
  useEffect(() => {
    if (rows.length === 0) {
      setCoverage(new Map());
      return undefined;
    }
    let cancelled = false;
    questionCoverage(rows.map((r) => r.id))
      .then((pairs) => {
        if (!cancelled) setCoverage(new Map(pairs.map((p) => [p.question_id, p.qa_id])));
      })
      .catch(() => {
        if (!cancelled) setCoverage(new Map());
      });
    return () => {
      cancelled = true;
    };
  }, [rows]);

  const visibleColumns = useMemo(
    () => config.tableColumns.filter((c) => c.visible).sort((a, b) => a.order - b.order),
    [config.tableColumns]
  );

  /* Ratios des colonnes visibles, drainés de la config (source de vérité du
     gestionnaire de colonnes). Le colgroup en layout fixe les applique comme
     poids relatifs : le tableau tient TOUJOURS dans son conteneur — zéro
     scroll horizontal à partir de md — et les cellules tronquent avec
     infobulle (title) au lieu de repousser la table. */
  const colRatios = useMemo(() => {
    const sum =
      visibleColumns.reduce((n, c) => n + (c.width ?? DEFAULT_COL_WIDTH[c.id] ?? 120), 0) || 1;
    const map: Record<string, string> = {};
    for (const c of visibleColumns) {
      map[c.id] = `${(((c.width ?? DEFAULT_COL_WIDTH[c.id] ?? 120) / sum) * 100).toFixed(2)}%`;
    }
    return map;
  }, [visibleColumns]);

  // Back to the first page whenever the filters or the sort order change.
  useEffect(() => {
    setPage(1);
  }, [search, statusFilter, categoryFilter, sortField, sortDir]);

  const toggleSelect = (id: string) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  /** Select-all scopes to the page the server just served. */
  const toggleSelectAll = () => {
    const allRowsSelected = rows.length > 0 && rows.every((q) => selected.has(q.id));
    if (allRowsSelected) setSelected(new Set());
    else setSelected(new Set(rows.map((q) => q.id)));
  };

  const handleSort = (field: SortField) => {
    if (sortField === field) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortField(field);
      setSortDir('desc');
    }
  };

  const handleBatchStatus = async (status: string) => {
    if (selected.size === 0) return;
    const ids = Array.from(selected);
    try {
      await Promise.all(ids.map((id) => patchQuestion(id, { status })));
      toastSuccess(t('toast.saved'));
      setSelected(new Set());
      setReloadKey((k) => k + 1);
    } catch {
      toastError(t('toast.error'));
    }
  };

  const handleBatchCategory = async (category: string) => {
    if (selected.size === 0) return;
    const ids = Array.from(selected);
    try {
      await Promise.all(ids.map((id) => patchQuestion(id, { category })));
      toastSuccess(t('toast.saved'));
      setSelected(new Set());
      setReloadKey((k) => k + 1);
    } catch {
      toastError(t('toast.error'));
    }
  };

  const openConversion = (q: Question) => {
    setConversionEditQa(null);
    setConversionQuestion(q);
    setConversionOpen(true);
  };

  const handleSaveView = () => {
    const name = viewName.trim();
    if (!name) return;
    const view: SavedView = {
      id: `view-${Date.now()}`,
      name,
      filters: { search, status: statusFilter, category: categoryFilter },
      columns: visibleColumns.map((c) => c.id),
      sortBy: sortField,
      sortDir,
    };
    updateConfig({ savedViews: [...config.savedViews, view] });
    setViewName('');
    setSaveViewOpen(false);
    toastSuccess(t('saved-views.saved'));
  };

  const applyView = (view: SavedView) => {
    setSearch(view.filters.search || '');
    setStatusFilter(view.filters.status || '');
    setCategoryFilter(view.filters.category || '');
    if (view.sortBy) setSortField(view.sortBy as SortField);
    setSortDir(view.sortDir);
    if (view.columns.length > 0) {
      const updatedColumns = config.tableColumns.map((c) => ({
        ...c,
        visible: view.columns.includes(c.id),
      }));
      updateConfig({ tableColumns: updatedColumns });
    }
  };

  const deleteView = (id: string) => {
    updateConfig({ savedViews: config.savedViews.filter((v) => v.id !== id) });
  };

  const toggleColumnVisible = (id: string) => {
    updateConfig({
      tableColumns: config.tableColumns.map((c) =>
        c.id === id ? { ...c, visible: !c.visible } : c
      ),
    });
  };

  const handleExportCsv = () => {
    void (async () => {
      const cols = [
        { key: 'label', label: t('common.question') },
        { key: 'category', label: t('common.category') },
        { key: 'volume', label: t('common.volume') },
        { key: 'status', label: t('common.status') },
        { key: 'created_at', label: t('common.created') },
      ];
      /** Same paged contract as the screen, at the export ceiling. */
      const rowsOut: Record<string, unknown>[] = [];
      try {
        for (let p = 0; p < 25; p += 1) {
          const data = await searchQuestionsFull({ ...appliedQuery, page: p, size: EXPORT_SIZE });
          rowsOut.push(...data.items);
          if (rowsOut.length >= data.total) break;
        }
      } catch {
        toastError(t('toast.error'));
        return;
      }
      exportCsv(rowsOut, cols, 'classement.csv');
      toastSuccess(t('export.done'));
    })();
  };

  const totalVolume = stats?.total_volume ?? 0;
  const convertedCount = (stats?.by_status ?? [])
    .filter((s) => s.status === 'CONVERTED' || s.status === 'PUBLISHED')
    .reduce((n, s) => n + s.count, 0);
  const publishedQA = stats?.published_qa ?? 0;

  const renderCell = (colId: string, q: Question) => {
    const cat = config.categories.find((c) => c.id === q.category);
    const status = config.statuses.find((s) => s.id === q.status);
    const Icon = cat ? getIcon(cat.icon) : null;
    switch (colId) {
      case 'question': {
        const covered = coverage.get(q.id);
        return (
          <td key={colId} className="px-3 py-2.5 text-neutral-800 overflow-hidden">
            <p className="truncate" title={q.label}>{q.label}</p>
            {(q.formulation_ar || q.formulation_darija) && (
              <p className="text-xs text-neutral-400 truncate mt-0.5" dir="rtl">
                {q.formulation_ar || q.formulation_darija}
              </p>
            )}
            {covered && (
              <div className="flex items-center gap-2 mt-1.5 flex-wrap">
                <Badge color="success" icon={<BookOpen size={12} />}>
                  {t('ranking.covered-by-qa')}
                </Badge>
                <button
                  type="button"
                  onClick={() => openQaDetail(covered)}
                  className="text-xs text-secondary-600 hover:text-secondary-800 underline"
                >
                  {t('ranking.view-published-qa')}
                </button>
              </div>
            )}
          </td>
        );
      }
      case 'variants':
        return (
          <td key={colId} className="px-3 py-2.5 hidden sm:table-cell text-neutral-500 text-xs overflow-hidden" title={q.formulation_ar || q.formulation_darija || undefined}>
            <p className="truncate" dir="rtl">{q.formulation_ar || q.formulation_darija || '—'}</p>
          </td>
        );
      case 'category':
        return (
          <td key={colId} className="px-3 py-2.5 hidden sm:table-cell overflow-hidden" title={cat ? (lang === 'fr' ? cat.labelFr : cat.labelAr) : undefined}>
            <div className="min-w-0 max-w-full">
              {cat ? (
                <Badge color={cat.color} icon={Icon && <Icon size={12} />} className="max-w-full">
                  <span className="min-w-0 truncate">{lang === 'fr' ? cat.labelFr : cat.labelAr}</span>
                </Badge>
              ) : (
                <span className="text-xs text-neutral-300">—</span>
              )}
            </div>
          </td>
        );
      case 'volume':
        return <td key={colId} className="px-3 py-2.5 text-end tnum font-medium text-neutral-700 whitespace-nowrap overflow-hidden">{q.volume}</td>;
      case 'trend':
        return (
          <td key={colId} className="px-3 py-2.5 hidden md:table-cell">
            {q.volume > 5 ? <TrendingUp size={14} className="text-success-600" /> : <span className="text-neutral-300">—</span>}
          </td>
        );
      case 'status':
        return (
          <td key={colId} className="px-3 py-2.5 hidden md:table-cell overflow-hidden" title={status ? (lang === 'fr' ? status.labelFr : status.labelAr) : undefined}>
            <div className="min-w-0 max-w-full">
              {status && (
                <Badge color={status.color} className="max-w-full">
                  <span className="min-w-0 truncate">{lang === 'fr' ? status.labelFr : status.labelAr}</span>
                </Badge>
              )}
            </div>
          </td>
        );
      case 'createdAt':
        return (
          <td key={colId} className="px-3 py-2.5 hidden lg:table-cell text-neutral-400 text-xs tnum whitespace-nowrap overflow-hidden">
            {new Date(q.created_at).toLocaleDateString(lang === 'fr' ? 'fr-FR' : 'ar-DZ')}
          </td>
        );
      default:
        return null;
    }
  };

  return (
    <div className="w-full px-6 py-6 space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-semibold text-neutral-800">{t('ranking.title')}</h2>
          <p className="text-sm text-neutral-500 mt-0.5">{t('ranking.subtitle')}</p>
        </div>
        <div className="flex items-center gap-2">
          {config.savedViews.length > 0 && (
            <select
              onChange={(e) => {
                const v = config.savedViews.find((sv) => sv.id === e.target.value);
                if (v) applyView(v);
                e.target.value = '';
              }}
              defaultValue=""
              className="text-sm border border-neutral-300 rounded-md px-2 py-1.5 bg-white cursor-pointer"
            >
              <option value="" disabled>{t('saved-views.title')}...</option>
              {config.savedViews.map((v) => (
                <option key={v.id} value={v.id}>{v.name}</option>
              ))}
            </select>
          )}
          {config.savedViews.length > 0 && (
            <select
              onChange={(e) => {
                if (e.target.value) deleteView(e.target.value);
                e.target.value = '';
              }}
              defaultValue=""
              className="text-sm border border-neutral-300 rounded-md px-2 py-1.5 bg-white cursor-pointer"
              title={t('saved-views.delete')}
            >
              <option value="" disabled>{t('saved-views.delete')}...</option>
              {config.savedViews.map((v) => (
                <option key={v.id} value={v.id}>{v.name}</option>
              ))}
            </select>
          )}
          <Button variant="outline" size="sm" icon={<Save size={14} />} onClick={() => setSaveViewOpen(true)}>
            {t('saved-views.save')}
          </Button>
          <Button variant="ghost" size="sm" icon={<Columns3 size={14} />} onClick={() => setColumnsOpen(true)}>
            {t('saved-views.columns')}
          </Button>
          <Button variant="ghost" size="sm" icon={<Download size={14} />} onClick={handleExportCsv}>
            {t('export.csv')}
          </Button>
        </div>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <KpiCard label={lang === 'fr' ? 'Questions' : 'أسئلة'} value={stats?.total_questions ?? 0} icon={<FileText size={20} />} color="primary" />
        <KpiCard label={lang === 'fr' ? 'Volume total' : 'الحجم الإجمالي'} value={totalVolume} icon={<TrendingUp size={20} />} color="secondary" />
        <KpiCard label={lang === 'fr' ? 'Converties' : 'محولة'} value={convertedCount} icon={<CheckCircle2 size={20} />} color="primary" />
        <KpiCard label={lang === 'fr' ? 'Q/R publiées' : 'س/ج منشورة'} value={publishedQA} icon={<FileText size={20} />} color="accent" />
      </div>

      {/* Filters bar */}
      <div className="bg-white border border-neutral-200 rounded-lg p-3 space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative flex-1 min-w-[200px]">
            <Search size={16} className="absolute top-1/2 -translate-y-1/2 start-3 text-neutral-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t('ranking.search')}
              className="w-full border border-neutral-300 rounded-md text-sm ps-9 pe-3 py-2 focus:border-primary-500 focus:outline-none focus:shadow-[0_0_0_2px_#fff,0_0_0_4px_var(--cnas-primary-600)]"
            />
          </div>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="border border-neutral-300 rounded-md text-sm px-3 py-2 bg-white cursor-pointer focus:border-primary-500 focus:outline-none"
          >
            <option value="">{t('ranking.status-all')}</option>
            {config.statuses.map((s) => (
              <option key={s.id} value={s.id}>{lang === 'fr' ? s.labelFr : s.labelAr}</option>
            ))}
          </select>
        </div>
        <div className="flex flex-wrap gap-1.5">
          <Chip label={t('common.all')} active={categoryFilter === ''} onClick={() => setCategoryFilter('')} />
          {config.categories.filter((c) => c.active).map((cat) => {
            const Icon = getIcon(cat.icon);
            return (
              <Chip
                key={cat.id}
                label={lang === 'fr' ? cat.labelFr : cat.labelAr}
                active={categoryFilter === cat.id}
                onClick={() => setCategoryFilter(cat.id === categoryFilter ? '' : cat.id)}
                icon={<Icon size={14} />}
              />
            );
          })}
        </div>
      </div>

      {/* Batch actions */}
      {selected.size > 0 && (
        <div className="flex items-center gap-3 px-4 py-2.5 bg-primary-50 border border-primary-200 rounded-lg cnas-animate-slide-up">
          <span className="text-sm font-medium text-primary-700">
            {t('ranking.selection', { count: selected.size })}
          </span>
          <div className="flex-1" />
          <select
            onChange={(e) => { if (e.target.value) handleBatchStatus(e.target.value); e.target.value = ''; }}
            className="text-sm border border-neutral-300 rounded-md px-2 py-1.5 bg-white cursor-pointer"
            defaultValue=""
          >
            <option value="" disabled>{t('common.status')}...</option>
            {config.statuses.map((s) => (
              <option key={s.id} value={s.id}>{lang === 'fr' ? s.labelFr : s.labelAr}</option>
            ))}
          </select>
          <select
            onChange={(e) => { if (e.target.value) handleBatchCategory(e.target.value); e.target.value = ''; }}
            className="text-sm border border-neutral-300 rounded-md px-2 py-1.5 bg-white cursor-pointer"
            defaultValue=""
          >
            <option value="" disabled>{t('common.category')}...</option>
            {config.categories.filter((c) => c.active).map((c) => (
              <option key={c.id} value={c.id}>{lang === 'fr' ? c.labelFr : c.labelAr}</option>
            ))}
          </select>
          <Button variant="ghost" size="sm" onClick={() => setSelected(new Set())}>
            <X size={14} />
          </Button>
        </div>
      )}

      {/* Table */}
      <div className="bg-white border border-neutral-200 rounded-lg overflow-hidden">
        {loading ? (
          <div className="p-4 space-y-2">
            {[1, 2, 3, 4, 5].map((i) => <div key={i} className="h-12 rounded cnas-skeleton" />)}
          </div>
        ) : rows.length === 0 ? (
          <EmptyState title={t('common.no-results')} />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm md:table-fixed">
              {/* Layout fixe : les ratios viennent de la config des colonnes,
                  la sélection et l'action sont des tringles en px — la table
                  s'ajuste TOUJOURS au conteneur (zéro scroll horizontal à
                  partir de md ; en dessous l'auto layout naturel reste). */}
              <colgroup>
                <col style={{ width: COL_SELECT_PX }} />
                {visibleColumns.map((col) => (
                  <col key={col.id} style={{ width: colRatios[col.id] }} />
                ))}
                <col style={{ width: COL_ACTION_PX }} />
              </colgroup>
              <thead>
                <tr className="border-b border-neutral-200 bg-neutral-50 text-xs text-neutral-500 uppercase tracking-wide">
                  <th className="px-3 py-2.5 overflow-hidden">
                    <button onClick={toggleSelectAll} className="text-neutral-400 hover:text-neutral-600">
                      {rows.length > 0 && rows.every((q) => selected.has(q.id)) ? <CheckSquare size={16} /> : <Square size={16} />}
                    </button>
                  </th>
                  {visibleColumns.map((col) => {
                    const sortKey = sortableHeaders[col.id];
                    const label = lang === 'fr' ? col.labelFr : col.labelAr;
                    return (
                      <th
                        key={col.id}
                        className={`font-medium px-3 py-2.5 overflow-hidden ${col.id === 'volume' ? 'text-end' : 'text-start'}`}
                      >
                        {col.sortable && sortKey ? (
                          <button onClick={() => handleSort(sortKey)} title={label} className={`flex items-center gap-1 min-w-0 hover:text-neutral-700 ${col.id === 'volume' ? 'ms-auto' : ''}`}>
                            <span className="truncate">{label}</span>
                            <ArrowUpDown size={12} className="flex-shrink-0" />
                          </button>
                        ) : (
                          <span className="block truncate" title={label}>{label}</span>
                        )}
                      </th>
                    );
                  })}
                  <th className="px-3 py-2.5"></th>
                </tr>
              </thead>
              <tbody>
                {rows.map((q) => {
                  const isSelected = selected.has(q.id);
                  return (
                    <tr
                      key={q.id}
                      className={`border-b border-neutral-100 hover:bg-neutral-50 transition-colors ${isSelected ? 'bg-[color-mix(in_srgb,var(--cnas-primary-50)_50%,transparent)]' : ''}`}
                    >
                      <td className="px-3 py-2.5">
                        <button onClick={() => toggleSelect(q.id)} className="text-neutral-400 hover:text-neutral-600">
                          {isSelected ? <CheckSquare size={16} className="text-primary-600" /> : <Square size={16} />}
                        </button>
                      </td>
                      {visibleColumns.map((col) => renderCell(col.id, q))}
                      <td className="px-3 py-2.5">
                        <Button
                          variant="primary"
                          size="sm"
                          icon={<FileText size={14} />}
                          onClick={() => openConversion(q)}
                          title={t('ranking.convert')}
                          className="max-w-full"
                        >
                          <span className="min-w-0 truncate">{t('ranking.convert')}</span>
                        </Button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {!loading && <Pager page={page} total={total} pageSize={PAGE_SIZE} onChange={setPage} />}
      </div>

      <ConversionDrawer
        open={conversionOpen}
        question={conversionQuestion}
        editQa={conversionEditQa}
        onClose={() => { setConversionOpen(false); setConversionQuestion(null); setConversionEditQa(null); }}
        onSaved={() => { setReloadKey((k) => k + 1); setConversionOpen(false); setConversionQuestion(null); setConversionEditQa(null); }}
      />

      {/* Save View Dialog */}
      <Dialog open={saveViewOpen} onClose={() => setSaveViewOpen(false)} title={t('saved-views.save')}>
        <div className="space-y-4">
          <Input
            label={t('saved-views.name')}
            value={viewName}
            onChange={(e) => setViewName(e.target.value)}
            placeholder={t('saved-views.name-placeholder')}
          />
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setSaveViewOpen(false)}>{t('common.cancel')}</Button>
            <Button variant="primary" onClick={handleSaveView} disabled={!viewName.trim()}>
              {t('common.save')}
            </Button>
          </div>
        </div>
      </Dialog>

      {/* Column manager Dialog */}
      <Dialog open={columnsOpen} onClose={() => setColumnsOpen(false)} title={t('saved-views.columns')}>
        <div className="space-y-2">
          {config.tableColumns.sort((a, b) => a.order - b.order).map((col) => (
            <label key={col.id} className="flex items-center gap-3 px-3 py-2 rounded-md hover:bg-neutral-50 cursor-pointer">
              <input
                type="checkbox"
                checked={col.visible}
                onChange={() => toggleColumnVisible(col.id)}
                className="w-4 h-4 rounded border-neutral-300 text-primary-600 focus:ring-primary-500"
              />
              <span className="text-sm text-neutral-700">{lang === 'fr' ? col.labelFr : col.labelAr}</span>
            </label>
          ))}
          <div className="flex justify-end pt-2">
            <Button variant="ghost" onClick={() => setColumnsOpen(false)}>{t('common.close')}</Button>
          </div>
        </div>
      </Dialog>
    </div>
  );
}

function ConversionDrawer({
  open,
  question,
  editQa,
  onClose,
  onSaved,
}: {
  open: boolean;
  question: Question | null;
  editQa?: QAPair | null;
  onClose: () => void;
  onSaved: () => void;
}) {
  const { t, lang } = useI18n();
  const [formData, setFormData] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (editQa) {
      setFormData({
        refQuestionFr: editQa.ref_question_fr || '',
        refQuestionAr: editQa.ref_question_ar || '',
        variants: (editQa.variants || []).join('\n'),
        officialAnswer: editQa.official_answer || '',
        legalReference: editQa.legal_reference || '',
        teleserviceLink: editQa.teleservice_link || '',
        category: editQa.category || '',
      });
    } else if (question) {
      setFormData({
        refQuestionFr: question.formulation_fr || question.label,
        refQuestionAr: question.formulation_ar || '',
        officialAnswer: question.guichet_response || '',
        legalReference: '',
        teleserviceLink: '',
        category: question.category || '',
      });
    }
  }, [question, editQa]);

  if (!question && !editQa) return null;

  const checklist = [
    { id: 'refQuestionFr', label: t('conversion.question-fr'), done: !!formData['refQuestionFr']?.trim() },
    { id: 'refQuestionAr', label: t('conversion.question-ar'), done: !!formData['refQuestionAr']?.trim() },
    { id: 'variants', label: t('conversion.variants'), done: !!(formData['variants']?.trim()) },
    { id: 'officialAnswer', label: t('conversion.answer'), done: !!formData['officialAnswer']?.trim() },
    { id: 'category', label: t('conversion.category'), done: !!formData['category']?.trim() },
  ];
  const completedCount = checklist.filter((c) => c.done).length;
  const allComplete = completedCount === checklist.length;

  const handleSave = async (publish: boolean) => {
    if (!question && !editQa) return;
    setSaving(true);
    const variants = (formData['variants'] || '').split('\n').map((v) => v.trim()).filter(Boolean);
    const payload = {
      ref_question_fr: formData['refQuestionFr'] || question?.label || '',
      ref_question_ar: formData['refQuestionAr'] || null,
      variants,
      official_answer: formData['officialAnswer'] || null,
      legal_reference: formData['legalReference'] || null,
      teleservice_link: formData['teleserviceLink'] || null,
      category: formData['category'] || question?.category || null,
      status: publish ? 'published' : 'draft',
    };

    try {
      if (editQa) {
        await updateQaPair(editQa.id, payload);
      } else if (question) {
        await createQaPair({ ...payload, source_question_ids: [question.id] });
        await patchQuestion(question.id, { status: publish ? 'PUBLISHED' : 'CONVERTED' });
      }
    } catch {
      setSaving(false);
      toastError(t('toast.error'));
      return;
    }

    setSaving(false);
    toastSuccess(publish ? t('toast.published') : t('toast.saved'));
    onSaved();
  };

  return (
    <Drawer
      open={open}
      onClose={onClose}
      title={editQa ? t('conversion.edit-title') : t('conversion.title')}
      width="520px"
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>{t('common.cancel')}</Button>
          <Button variant="outline" onClick={() => handleSave(false)} disabled={saving}>
            {t('conversion.save-draft')}
          </Button>
          <Button
            variant="primary"
            onClick={() => handleSave(true)}
            disabled={saving || !allComplete}
            title={allComplete ? t('conversion.completed') : t('conversion.publish-disabled')}
          >
            {t('conversion.publish')}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        {/* Completeness checklist */}
        <div className="border border-neutral-200 rounded-lg p-3 bg-neutral-50">
          <p className="text-xs font-semibold text-neutral-500 uppercase mb-2">{t('conversion.checklist')}</p>
          <div className="space-y-1.5">
            {checklist.map((item) => (
              <div key={item.id} className="flex items-center gap-2 text-sm">
                {item.done ? (
                  <CheckCircle2 size={14} className="text-success-600 flex-shrink-0" />
                ) : (
                  <div className="w-3.5 h-3.5 rounded-full border-2 border-neutral-300 flex-shrink-0" />
                )}
                <span className={item.done ? 'text-neutral-700' : 'text-neutral-400'}>{item.label}</span>
              </div>
            ))}
          </div>
          <div className="mt-2 h-1.5 bg-neutral-200 rounded-full overflow-hidden">
            <div
              className="h-full bg-success-500 transition-all duration-normal"
              style={{ width: `${(completedCount / checklist.length) * 100}%` }}
            />
          </div>
        </div>

        <Input
          label={t('conversion.question-fr')}
          required
          value={formData['refQuestionFr'] || ''}
          onChange={(e) => setFormData((p) => ({ ...p, refQuestionFr: e.target.value }))}
        />
        <Input
          label={t('conversion.question-ar')}
          required
          value={formData['refQuestionAr'] || ''}
          onChange={(e) => setFormData((p) => ({ ...p, refQuestionAr: e.target.value }))}
          dir="rtl"
        />
        <Textarea
          label={t('conversion.variants')}
          hint={lang === 'fr' ? 'Une variante par ligne' : 'نمط واحد في كل سطر'}
          value={formData['variants'] || ''}
          onChange={(e) => setFormData((p) => ({ ...p, variants: e.target.value }))}
          rows={3}
        />
        <Textarea
          label={t('conversion.answer')}
          required
          value={formData['officialAnswer'] || ''}
          onChange={(e) => setFormData((p) => ({ ...p, officialAnswer: e.target.value }))}
          rows={4}
        />
        <Input
          label={t('conversion.legal-ref')}
          value={formData['legalReference'] || ''}
          onChange={(e) => setFormData((p) => ({ ...p, legalReference: e.target.value }))}
        />
        <Input
          label={lang === 'fr' ? 'Lien télédéclaration' : 'رابط التصريح عن بعد'}
          value={formData['teleserviceLink'] || ''}
          onChange={(e) => setFormData((p) => ({ ...p, teleserviceLink: e.target.value }))}
        />
      </div>
    </Drawer>
  );
}
