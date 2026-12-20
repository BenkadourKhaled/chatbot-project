import { Fragment, useState, useEffect, useCallback } from 'react';
import { useI18n } from '@/config/I18nProvider';
import { useConfig } from '@/config/ConfigProvider';
import { searchQuestions, fetchQuestionStats, patchQuestion } from '@/lib/api/questions';
import type { QuestionSummary } from '@/lib/api/types';
import { getIcon } from '@/lib/icons';
import { Badge } from '@/design/Badge';
import { toastSuccess, toastError, toastWarning } from '@/design/Toast';
import { ArrowRight, GripVertical, Inbox } from 'lucide-react';

/**
 * Each kanban column holds the busiest rows of its status, not the whole
 * table: one lean page per status, ranked by volume. The column counters
 * (row count, total volume) are exact because they come from the SQL
 * aggregates of `GET /questions/stats`.
 */
const COLUMN_SIZE = 10;

type QuestionColumns = Record<string, QuestionSummary[]>;
type ColumnCounters = Record<string, { count: number; volume: number }>;

type StageColor = 'primary' | 'secondary' | 'accent' | 'success' | 'warning' | 'error' | 'neutral';

/**
 * Design system of the board (Lot UI Pipeline): one accent profile per
 * stage — a hairline on top of each column and a dot in the cycle stepper,
 * both driven by the same Badge palette so the board stays coherent with
 * the rest of the design system. Pure presentation: business data and
 * behavior live in the config and the handlers below.
 */
const ACCENT_BAR: Record<StageColor, string> = {
  primary: 'from-primary-300 via-primary-500 to-primary-700',
  secondary: 'from-secondary-200 via-secondary-400 to-secondary-700',
  accent: 'from-accent-200 via-accent-400 to-accent-600',
  success: 'from-success-100 via-success-500 to-success-700',
  warning: 'from-warning-100 via-warning-500 to-warning-700',
  error: 'from-error-100 via-error-500 to-error-700',
  neutral: 'from-neutral-200 via-neutral-300 to-neutral-400',
};

const STEP_DOT: Record<StageColor, string> = {
  primary: 'bg-primary-500',
  secondary: 'bg-secondary-500',
  accent: 'bg-accent-500',
  success: 'bg-success-500',
  warning: 'bg-warning-500',
  error: 'bg-error-500',
  neutral: 'bg-neutral-400',
};

export function Pipeline() {
  const { t, lang } = useI18n();
  const { config } = useConfig();
  const [columns, setColumns] = useState<QuestionColumns>({});
  const [counters, setCounters] = useState<ColumnCounters>({});
  const [loading, setLoading] = useState(true);
  const [dragId, setDragId] = useState<string | null>(null);
  /** Bumped after a write so the columns and the counters refetch. */
  const [reloadKey, setReloadKey] = useState(0);

  const statuses = config.statuses;

  const loadColumns = useCallback(async () => {
    setLoading(true);
    try {
      const columnPages = statuses.map((status) =>
        searchQuestions({ status: status.id, sort: 'volume', dir: 'desc', page: 0, size: COLUMN_SIZE })
      );
      const [pages, stats] = await Promise.all([
        Promise.all(columnPages),
        fetchQuestionStats().catch(() => null),
      ]);
      const nextColumns: QuestionColumns = {};
      const byStatus = new Map<string, { count: number; volume: number }>();
      statuses.forEach((status, index) => {
        nextColumns[status.id] = pages[index].items;
        byStatus.set(status.id, { count: pages[index].total, volume: 0 });
      });
      for (const row of stats?.by_status ?? []) {
        byStatus.set(row.status, { count: row.count, volume: row.volume });
      }
      setColumns(nextColumns);
      setCounters(Object.fromEntries(byStatus));
    } catch {
      toastError(t('pipeline.error'));
    }
    setLoading(false);
  }, [statuses, t]);

  useEffect(() => {
    void loadColumns();
  }, [loadColumns, reloadKey]);

  const handleDragStart = (id: string) => setDragId(id);

  const handleDrop = async (statusId: string) => {
    if (!dragId) return;
    const question = columns[statusId]?.find((q) => q.id === dragId)
      ?? Object.values(columns).flat().find((q) => q.id === dragId);
    if (!question || question.status === statusId) { setDragId(null); return; }

    const fromStatus = config.statuses.find((s) => s.id === question.status);
    const toStatus = config.statuses.find((s) => s.id === statusId);
    if (fromStatus && toStatus && !fromStatus.transitions.includes(statusId)) {
      toastWarning(t('pipeline.transition-blocked', {
        from: lang === 'fr' ? fromStatus.labelFr : fromStatus.labelAr,
        to: lang === 'fr' ? toStatus.labelFr : toStatus.labelAr,
      }));
      setDragId(null);
      return;
    }

    try {
      await patchQuestion(dragId, { status: statusId });
      toastSuccess(t('toast.saved'));
      setReloadKey((k) => k + 1);
    } catch {
      toastError(t('toast.error'));
    }
    setDragId(null);
  };

  const columnsList = [...statuses].sort((a, b) => a.order - b.order);

  const dragged = dragId
    ? (Object.values(columns).flat().find((q) => q.id === dragId) ?? null)
    : null;

  return (
    <div className="w-full px-6 py-6 lg:py-8">
      {/* Screen head: identity on the left, the whole workflow as a stepper
          on the right — the cycle Collecte → … → Publication is the board's
          reading grid, the stage dots echo the column accents. */}
      <header className="mb-5 flex flex-col gap-4 xl:flex-row xl:items-end xl:justify-between">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight text-neutral-900">
            {t('pipeline.title')}
          </h2>
          <p className="mt-1 text-sm text-neutral-500">{t('pipeline.subtitle')}</p>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          {columnsList.map((col, index) => {
            const stageCount = counters[col.id]?.count ?? 0;
            return (
              <Fragment key={col.id}>
                {index > 0 && (
                  <ArrowRight
                    aria-hidden
                    className="h-3.5 w-3.5 shrink-0 text-neutral-300 rtl:rotate-180"
                  />
                )}
                <span className="inline-flex items-center gap-1.5 rounded-full border border-neutral-200 bg-white px-2.5 py-1 text-xs shadow-[var(--cnas-shadow-sm)] transition-transform motion-reduce:transition-none hover:-translate-y-0.5">
                  <span aria-hidden className={`h-1.5 w-1.5 shrink-0 rounded-full ${STEP_DOT[col.color]}`} />
                  <span className="font-medium text-neutral-600">
                    {lang === 'fr' ? col.labelFr : col.labelAr}
                  </span>
                  <span className="tnum font-semibold text-neutral-900">{stageCount}</span>
                </span>
              </Fragment>
            );
          })}
        </div>
      </header>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
        {columnsList.map((col, colIndex) => {
          const colQuestions = columns[col.id] ?? [];
          const counter = counters[col.id] ?? { count: 0, volume: 0 };
          const hidden = Math.max(0, counter.count - colQuestions.length);
          // Drag affordance: with a card in the air, allowed targets tint
          // towards the brand color while forbidden columns go inert.
          const allowedTarget = !dragged
            || dragged.status === col.id
            || (config.statuses.find((s) => s.id === dragged.status)?.transitions.includes(col.id) ?? false);
          return (
            <div
              key={col.id}
              data-pipeline-col={col.id}
              onDragOver={(e) => e.preventDefault()}
              onDrop={() => handleDrop(col.id)}
              style={{ animationDelay: `${colIndex * 60}ms` }}
              className={`relative flex flex-col overflow-hidden rounded-2xl border shadow-[var(--cnas-shadow-sm)] transition-all duration-300 motion-reduce:transition-none ${
                dragged
                  ? allowedTarget
                    ? 'animate-[cnas-fade-in_.3s_ease-out_both] border-primary-300 bg-primary-50 ring-2 ring-primary-200'
                    : 'animate-[cnas-fade-in_.3s_ease-out_both] border-neutral-200 bg-neutral-50 opacity-40 saturate-[.15]'
                  : 'animate-[cnas-fade-in_.3s_ease-out_both] border-neutral-200 bg-neutral-50'
              }`}
            >
              {/* Stage hairline: the only color surface of the column. */}
              <div aria-hidden className={`h-1 bg-gradient-to-r opacity-80 ${ACCENT_BAR[col.color]}`} />

              <div className="flex items-center gap-2 px-3.5 pb-2 pt-3">
                <Badge color={col.color}>{lang === 'fr' ? col.labelFr : col.labelAr}</Badge>
                <span className="tnum inline-flex h-5 min-w-[1.35rem] items-center justify-center rounded-full border border-neutral-200 bg-white px-1.5 text-xs font-semibold text-neutral-700 shadow-[var(--cnas-shadow-xs,var(--cnas-shadow-sm))]">
                  {counter.count}
                </span>
                {counter.volume > 0 && (
                  <span className="tnum ms-auto text-xs font-medium text-neutral-500">
                    Σ{counter.volume}
                  </span>
                )}
              </div>

              <div className="flex min-h-[320px] flex-1 flex-col gap-2 px-3 pb-3 xl:max-h-[560px] xl:overflow-y-auto">
                {loading ? (
                  [0, 1, 2].map((i) => (
                    <div
                      key={i}
                      style={{ animationDelay: `${i * 90}ms` }}
                      className="cnas-skeleton h-[70px] rounded-xl"
                    />
                  ))
                ) : colQuestions.length === 0 ? (
                  <div className="my-1 flex flex-1 flex-col items-center justify-center gap-1.5 rounded-xl border-2 border-dashed border-neutral-200 py-7">
                    <Inbox aria-hidden className="h-5 w-5 text-neutral-300" />
                    <p className="text-xs text-neutral-400">
                      {lang === 'fr' ? 'Glissez ici' : 'اسحب هنا'}
                    </p>
                  </div>
                ) : (
                  <>
                    {colQuestions.map((q, i) => {
                      const cat = config.categories.find((c) => c.id === q.category);
                      const Icon = cat ? getIcon(cat.icon) : null;
                      return (
                        <div
                          key={q.id}
                          draggable
                          onDragStart={() => handleDragStart(q.id)}
                          style={{ animationDelay: `${i * 40}ms` }}
                          className={`group relative cursor-grab rounded-xl border border-neutral-200 bg-white p-3 shadow-[var(--cnas-shadow-xs,var(--cnas-shadow-sm))] transition-[transform,border-color,box-shadow,opacity] duration-200 ease-out hover:-translate-y-0.5 hover:border-primary-200 hover:shadow-[var(--cnas-shadow-md)] active:cursor-grabbing active:scale-[0.99] motion-reduce:transition-none animate-[cnas-slide-up_.35s_ease-out_both] ${
                            dragId === q.id ? 'opacity-40 ring-2 ring-primary-300' : ''
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <p className="line-clamp-2 text-sm font-medium leading-snug text-neutral-800">
                              {q.label}
                            </p>
                            <GripVertical
                              aria-hidden
                              className="mt-0.5 h-3.5 w-3.5 shrink-0 text-neutral-300 opacity-0 transition-opacity group-hover:opacity-100"
                            />
                          </div>
                          <div className="mt-2 flex flex-wrap items-center gap-1.5">
                            {cat && (
                              <Badge color={cat.color} icon={Icon && <Icon size={10} />}>
                                {lang === 'fr' ? cat.labelFr : cat.labelAr}
                              </Badge>
                            )}
                            <span className="tnum ms-auto inline-flex items-center rounded-full border border-primary-100 bg-primary-50 px-1.5 py-0.5 text-[11px] font-semibold text-primary-700">
                              ×{q.volume}
                            </span>
                          </div>
                          {/* Hover reveal: the full label without the 2-line
                              clamp, under a dark glass layer kept inside the
                              card bounds (no clipping by the column scroller).
                              visibility-based: the hidden layer stays out of
                              innerText, so the harness label order is exact. */}
                          <div
                            aria-hidden
                            className="pointer-events-none invisible absolute inset-0 z-10 flex break-words items-center justify-center overflow-hidden rounded-xl bg-[color-mix(in_srgb,var(--cnas-neutral-900)_95%,transparent)] p-3 text-center backdrop-blur-sm opacity-0 transition-[opacity,visibility] duration-200 group-hover:visible group-hover:opacity-100 motion-reduce:transition-none"
                          >
                            <span className="text-sm font-medium text-white">{q.label}</span>
                          </div>
                        </div>
                      );
                    })}
                    {hidden > 0 && (
                      <p className="tnum mt-0.5 text-center text-[11px] text-neutral-400">
                        {t('pipeline.overflow', { count: hidden, size: COLUMN_SIZE })}
                      </p>
                    )}
                  </>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
