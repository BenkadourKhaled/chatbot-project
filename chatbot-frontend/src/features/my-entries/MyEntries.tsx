import { useState, useEffect, useCallback, useRef } from 'react';
import { Undo2, Clock, TrendingUp, Timer, RotateCcw, Download } from 'lucide-react';
import { useI18n } from '@/config/I18nProvider';
import { useConfig } from '@/config/ConfigProvider';
import { searchQuestions, searchQuestionsFull, createQuestion, getQuestion, deleteQuestion } from '@/lib/api/questions';
import type { Question, QuestionSummary } from '@/lib/api/types';
import { getIcon } from '@/lib/icons';
import { Badge } from '@/design/Badge';
import { Button } from '@/design/Button';
import { KpiCard } from '@/design/KpiCard';
import { Pager } from '@/design/Pager';
import { EmptyState } from '@/design/EmptyState';
import { toastSuccess, toastError } from '@/design/Toast';
import { exportCsv } from '@/lib/export';

/** One page of today's captures; the count travels with the same response. */
const PAGE_SIZE = 15;
/** Cap of the export walk: 25 pages of 200 (same ceiling as the other screens). */
const EXPORT_SIZE = 200;

export function MyEntries() {
  const { t, lang } = useI18n();
  const { config } = useConfig();
  const [items, setItems] = useState<QuestionSummary[]>([]);
  const [total, setTotal] = useState(0);
  const [reusedCount, setReusedCount] = useState(0);
  const [page, setPage] = useState(1);
  /** Bumped after a write so the page, the totals and the KPIs refetch. */
  const [reloadKey, setReloadKey] = useState(0);
  const [loading, setLoading] = useState(true);
  const [undoEntry, setUndoEntry] = useState<QuestionSummary | null>(null);
  const [undoCountdown, setUndoCountdown] = useState(0);
  /** Full-row snapshots taken while the row still exists (restore needs them). */
  const [undoneEntries, setUndoneEntries] = useState<Question[]>([]);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  /** Today's captures of the signed-in agent only, paged + counted server-side. */
  const loadEntries = useCallback(async () => {
    setLoading(true);
    const today = new Date().toISOString().split('T')[0];
    try {
      const pageData = await searchQuestions({
        mine: true, createdFrom: today, sort: 'created', dir: 'desc', page: page - 1, size: PAGE_SIZE,
      });
      const reused = await searchQuestions({
        mine: true, createdFrom: today, volumeFrom: 2, page: 0, size: 1,
      });
      setItems(pageData.items);
      setTotal(pageData.total);
      setReusedCount(reused.total);
    } catch {
      toastError(t('toast.error'));
    }
    setLoading(false);
  }, [page, t]);

  useEffect(() => { void loadEntries(); }, [loadEntries, reloadKey]);

  // Undo countdown
  useEffect(() => {
    if (undoCountdown <= 0) {
      if (timerRef.current) {
        clearInterval(timerRef.current);
        timerRef.current = null;
      }
      if (undoEntry) {
        setUndoEntry(null);
      }
      return;
    }
    timerRef.current = setInterval(() => {
      setUndoCountdown((c) => c - 1);
    }, 1000);
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [undoCountdown, undoEntry]);

  // Ctrl+Z to undo
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 'z' && items.length > 0) {
        e.preventDefault();
        handleUndoRequest();
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  });

  const handleUndoRequest = () => {
    if (items.length === 0) return;
    const lastEntry = items[0];
    setUndoEntry(lastEntry);
    setUndoCountdown(config.thresholds.undoCountdownSeconds);
  };

  const handleUndoConfirm = async () => {
    if (!undoEntry) return;
    try {
      // Snapshot the full row BEFORE deleting it: the undone list offers
      // restore, which needs the long text the lean page does not carry.
      const snapshot = await getQuestion(undoEntry.id);
      await deleteQuestion(undoEntry.id);
      setUndoneEntries((prev) => [snapshot, ...prev]);
    } catch {
      toastError(t('toast.error'));
      return;
    }
    setItems((prev) => prev.filter((e) => e.id !== undoEntry.id));
    setTotal((prev) => Math.max(0, prev - 1));
    toastSuccess(t('toast.undone'));
    setUndoEntry(null);
    setUndoCountdown(0);
  };

  const handleUndoCancel = () => {
    setUndoEntry(null);
    setUndoCountdown(0);
  };

  const handleRestore = async (entry: Question) => {
    try {
      await createQuestion({
        label: entry.label,
        category: entry.category,
        formulation_fr: entry.formulation_fr,
        formulation_ar: entry.formulation_ar,
        formulation_darija: entry.formulation_darija,
        guichet_response: entry.guichet_response,
        volume: entry.volume,
        status: entry.status,
      });
      setUndoneEntries((prev) => prev.filter((e) => e.id !== entry.id));
      setReloadKey((k) => k + 1);
      toastSuccess(t('toast.saved'));
    } catch {
      toastError(t('toast.error'));
    }
  };

  const totalToday = total;
  const reuseRate = totalToday > 0 ? Math.round((reusedCount / totalToday) * 100) : 0;

  return (
    <div className="w-full px-6 py-6 space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-semibold text-neutral-800">{t('my-entries.title')}</h2>
        </div>
        <div className="flex items-center gap-2">
          {items.length > 0 && (
            <Button
              variant="ghost"
              size="md"
              icon={<Download size={16} />}
              onClick={() => {
                void (async () => {
                  const today = new Date().toISOString().split('T')[0];
                  const cols = [
                    { key: 'label', label: t('common.question') },
                    { key: 'category', label: t('common.category') },
                    { key: 'volume', label: t('common.volume') },
                    { key: 'status', label: t('common.status') },
                    { key: 'created_at', label: t('common.created') },
                  ];
                  /** Same paged contract as the screen, at the export ceiling. */
                  const rows: Question[] = [];
                  try {
                    for (let p = 0; p < 25; p += 1) {
                      const data = await searchQuestionsFull({
                        mine: true, createdFrom: today, sort: 'created', dir: 'desc', page: p, size: EXPORT_SIZE,
                      });
                      rows.push(...data.items);
                      if (rows.length >= data.total) break;
                    }
                  } catch {
                    toastError(t('toast.error'));
                    return;
                  }
                  exportCsv(rows, cols, 'mes-saisies.csv');
                  toastSuccess(t('export.done'));
                })();
              }}
            >
              {t('export.csv')}
            </Button>
          )}
          {items.length > 0 && (
            <Button
              variant="outline"
              size="md"
              icon={<Undo2 size={16} />}
              onClick={handleUndoRequest}
            >
              {t('my-entries.undo')}
              <kbd className="ms-2 text-xs bg-neutral-100 border border-neutral-300 rounded px-1.5 py-0.5 text-neutral-400 font-mono">
                Ctrl+Z
              </kbd>
            </Button>
          )}
        </div>
      </div>

      {/* Undo countdown banner */}
      {undoEntry && (
        <div className="flex items-center gap-3 px-4 py-3 bg-accent-50 border border-accent-300 rounded-lg cnas-animate-slide-up">
          <Timer size={20} className="text-accent-600 flex-shrink-0" />
          <p className="flex-1 text-sm text-accent-800">
            {t('my-entries.undo-timer', { seconds: undoCountdown })}
          </p>
          <Button variant="danger" size="sm" onClick={handleUndoConfirm}>
            {t('common.confirm')}
          </Button>
          <Button variant="ghost" size="sm" onClick={handleUndoCancel}>
            {t('common.cancel')}
          </Button>
        </div>
      )}

      {/* KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <KpiCard
          label={t('my-entries.kpi-total')}
          value={totalToday}
          icon={<Clock size={20} />}
          color="primary"
        />
        <KpiCard
          label={t('my-entries.kpi-reuse')}
          value={`${reuseRate}%`}
          icon={<TrendingUp size={20} />}
          color="secondary"
          trend={reusedCount > 0 ? { value: `${reusedCount}/${totalToday}`, direction: 'up' } : undefined}
        />
      </div>

      {/* History table */}
      <div className="bg-white border border-neutral-200 rounded-lg overflow-hidden">
        <div className="px-4 py-3 border-b border-neutral-200">
          <h3 className="text-sm font-semibold text-neutral-700">{t('my-entries.history')}</h3>
        </div>

        {loading && (
          <div className="p-4 space-y-2">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-12 rounded cnas-skeleton" />
            ))}
          </div>
        )}

        {!loading && items.length === 0 && undoneEntries.length === 0 && (
          <EmptyState
            title={t('my-entries.empty')}
            description={lang === 'fr' ? 'Voir l\'écran de saisie rapide' : 'راجع شاشة الإدخال السريع'}
          />
        )}

        {!loading && items.length > 0 && (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-neutral-200 bg-neutral-50 text-xs text-neutral-500 uppercase tracking-wide">
                  <th className="text-start font-medium px-4 py-2.5">{t('common.question')}</th>
                  <th className="text-start font-medium px-4 py-2.5 hidden sm:table-cell">{t('common.category')}</th>
                  <th className="text-start font-medium px-4 py-2.5 hidden md:table-cell">{t('common.status')}</th>
                  <th className="text-end font-medium px-4 py-2.5 tnum">{t('common.volume')}</th>
                  <th className="text-start font-medium px-4 py-2.5 hidden lg:table-cell">{t('common.created')}</th>
                </tr>
              </thead>
              <tbody>
                {items.map((entry) => {
                  const cat = config.categories.find((c) => c.id === entry.category);
                  const status = config.statuses.find((s) => s.id === entry.status);
                  const Icon = cat ? getIcon(cat.icon) : null;
                  const time = new Date(entry.created_at).toLocaleTimeString(lang === 'fr' ? 'fr-FR' : 'ar-DZ', {
                    hour: '2-digit',
                    minute: '2-digit',
                  });
                  return (
                    <tr key={entry.id} className="border-b border-neutral-100 hover:bg-neutral-50 transition-colors">
                      <td className="px-4 py-2.5 text-neutral-800 max-w-xs truncate">{entry.label}</td>
                      <td className="px-4 py-2.5 hidden sm:table-cell">
                        {cat && (
                          <Badge color={cat.color} icon={Icon && <Icon size={12} />}>
                            {lang === 'fr' ? cat.labelFr : cat.labelAr}
                          </Badge>
                        )}
                      </td>
                      <td className="px-4 py-2.5 hidden md:table-cell">
                        {status && <Badge color={status.color}>{lang === 'fr' ? status.labelFr : status.labelAr}</Badge>}
                      </td>
                      <td className="px-4 py-2.5 text-end tnum text-neutral-600">{entry.volume}</td>
                      <td className="px-4 py-2.5 text-neutral-400 tnum hidden lg:table-cell">{time}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {!loading && <Pager page={page} total={total} pageSize={PAGE_SIZE} onChange={setPage} />}
      </div>

      {/* Undone entries */}
      {undoneEntries.length > 0 && (
        <div className="bg-white border border-neutral-200 rounded-lg overflow-hidden">
          <div className="px-4 py-3 border-b border-neutral-200">
            <h3 className="text-sm font-semibold text-neutral-700 flex items-center gap-2">
              <RotateCcw size={14} className="text-neutral-400" />
              {t('my-entries.undone')}
            </h3>
          </div>
          <div className="divide-y divide-neutral-100">
            {undoneEntries.map((entry) => (
              <div key={entry.id} className="flex items-center gap-3 px-4 py-2.5">
                <span className="text-sm text-neutral-500 flex-1 truncate line-through opacity-60">{entry.label}</span>
                <Button variant="ghost" size="sm" onClick={() => handleRestore(entry)}>
                  <RotateCcw size={14} />
                </Button>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
