/* ============================================================
   Tableau de bord — repensé (données → sens en un seul écran).
   Tous les widgets restent pilotés par `config.widgets` (ordre,
   activation, AR/RTL) ; le rendu monte en qualité : KPI cliquables
   (raccourcis de navigation), graphique d'aire SVG 7 points, donut
   de couverture, file de traitement par statut, listes par agence /
   wilaya agrégées. Aucune dépendance de graphique : SVG à la main,
   tout part des couleurs du design system.
   ============================================================ */

import { useState, useEffect, useCallback, useMemo } from 'react';
import {
  FileText, TrendingUp, CheckCircle2, AlertCircle, Inbox, MapPin, Building2,
  BookOpen, RefreshCw, Flame, ListFilter, ChevronRight,
} from 'lucide-react';
import { useI18n } from '@/config/I18nProvider';
import { useConfig } from '@/config/ConfigProvider';
import { fetchQuestionStats } from '@/lib/api/questions';
import type { QuestionStats } from '@/lib/api/types';
import { getIcon } from '@/lib/icons';
import { formatDate, formatShortDate } from '@/lib/format';
import { openQaDetail } from '@/lib/nav';
import { KpiCard } from '@/design/KpiCard';
import { Badge } from '@/design/Badge';
import { Button } from '@/design/Button';
import { EmptyState } from '@/design/EmptyState';

/* Plain fill classes per BadgeColor (funnel bars, donut arc, trend bars). */
const FILL_COLOR: Record<string, string> = {
  primary: 'bg-primary-500',
  secondary: 'bg-secondary-500',
  accent: 'bg-accent-500',
  success: 'bg-success-500',
  warning: 'bg-warning-500',
  error: 'bg-error-500',
  neutral: 'bg-neutral-300',
};

/* Trend geometry (viewBox units) — 7 days oldest first, server-filled. */
const TREND_W = 560;
const TREND_H = 132;
const TREND_PAD = 12;

/* Chart labels are drawn as strict LTR sequences: Intl adds bidi control
   marks (U+200F in Arabic, e.g. '20/10' becomes '20[RLM]/10'), which flip
   the digit order inside an SVG text under <html dir="rtl">. The marks are
   stripped for the drawn labels only — native <title> tooltips keep them. */
const scrubBidiMarks = (value: string) =>
  value.replace(/[\u200e\u200f\u202a-\u202e\u2066-\u2069]/g, '');

export function Dashboard() {
  const { t, lang } = useI18n();
  const { config } = useConfig();  const [stats, setStats] = useState<QuestionStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [updatedAt, setUpdatedAt] = useState<Date | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(false);
    setRefreshing(true);
    try {
      // One aggregates response replaces the two whole-table downloads: the
      // dashboard widgets only ever needed totals, not the 50 000 rows.
      setStats(await fetchQuestionStats());
      setUpdatedAt(new Date());
    } catch {
      setStats(null);
      setError(true); // Distinguish « service down » from « genuinely empty ».
    }
    setLoading(false);
    setRefreshing(false);
  }, []);

  useEffect(() => { loadData(); }, [loadData]);

  const goRanking = useCallback(() => { window.location.hash = 'ranking'; }, []);
  const goAnswers = useCallback(() => { window.location.hash = 'official-answers'; }, []);

  const totalQuestions = stats?.total_questions ?? 0;
  const totalVolume = stats?.total_volume ?? 0;
  const publishedQA = stats?.published_qa ?? 0;
  const newQuestions = stats?.new_questions ?? 0;
  const publishedLast30 = stats?.published_last_30_days ?? 0;

  const topQuestions = stats?.top_questions ?? [];
  const uncovered = stats?.uncovered ?? [];
  const recentPublished = stats?.recent_published ?? [];

  const coverageByCategory = useMemo(() => {
    // Categories absent from the result have no questions: treat them as zero
    // rather than dropping the row, so the widget always lists every category.
    const byCategory = new Map((stats?.by_category ?? []).map((row) => [row.category ?? '', row]));
    return config.categories.filter((c) => c.active).map((cat) => {
      const row = byCategory.get(cat.id);
      const total = row?.questions ?? 0;
      const covered = row?.published ?? 0;
      return {
        category: cat,
        total,
        covered,
        rate: total > 0 ? Math.round((covered / total) * 100) : 0,
      };
    });
  }, [stats, config.categories]);

  const coveredTotal = useMemo(() => coverageByCategory.reduce((n, r) => n + r.covered, 0), [coverageByCategory]);
  const questionTotal = useMemo(() => coverageByCategory.reduce((n, r) => n + r.total, 0), [coverageByCategory]);
  const globalRate = questionTotal > 0 ? Math.round((coveredTotal / questionTotal) * 100) : 0;

  /* File de traitement : every configured status in its canonical order,
     matched against the by_status aggregates (0 when absent). */
  const statusRows = useMemo(() => {
    const byStatus = new Map((stats?.by_status ?? []).map((row) => [row.status, row]));
    const rows = [...config.statuses].sort((a, b) => a.order - b.order).map((status) => ({
      status,
      count: byStatus.get(status.id)?.count ?? 0,
      volume: byStatus.get(status.id)?.volume ?? 0,
    }));
    return rows;
  }, [stats, config.statuses]);
  const funnelMax = Math.max(...statusRows.map((r) => r.count), 1);

  /* KPI trend from the daily series: last 3 days vs the 3 before them. */
  const questionsTrend = useMemo(() => {
    const daily = stats?.daily ?? [];
    if (daily.length < 7) return undefined;
    const cur = daily.slice(4).reduce((n, d) => n + d.count, 0);
    const prev = daily.slice(1, 4).reduce((n, d) => n + d.count, 0);
    if (prev === 0) return undefined;
    const pct = Math.round(((cur - prev) / prev) * 100);
    return {
      value: `${pct > 0 ? '+' : ''}${pct}%`,
      direction: (pct > 0 ? 'up' : pct < 0 ? 'down' : 'flat') as 'up' | 'down' | 'flat',
    };
  }, [stats]);

  const updatedLabel = useMemo(() => {
    if (!updatedAt) return null;
    const time = updatedAt.toLocaleTimeString(lang === 'fr' ? 'fr-FR' : 'ar-DZ', { hour: '2-digit', minute: '2-digit' });
    return `${t('dashboard.updated-at')} ${time}`;
  }, [updatedAt, lang, t]);

  const trendsDaily = useMemo(() => stats?.daily ?? [], [stats]);
  const trendMax = Math.max(...trendsDaily.map((d) => d.count), 1);

  /* Distribution lists — sorted desc, top 7 shown, the rest aggregated so
     the wall stays readable while nothing disappears from the total. */
  const labelRows = useMemo(() => {
    const build = (rows: Array<{ label: string | null; volume: number }>) => {
      const sorted = rows.filter((r) => r.label).sort((a, b) => b.volume - a.volume);
      const head = sorted.slice(0, 7).map((r) => ({
        label: r.label as string,
        volume: r.volume,
        share: totalVolume > 0 ? Math.round((r.volume / totalVolume) * 100) : 0,
      }));
      const rest = sorted.slice(7);
      const restCount = rest.length;
      const restVolume = rest.reduce((n, r) => n + r.volume, 0);
      return { head, restCount, restVolume };
    };
    return {
      agency: build(stats?.by_agency ?? []),
      wilaya: build(stats?.by_wilaya ?? []),
    };
  }, [stats, totalVolume]);
  const agencyMax = Math.max(...labelRows.agency.head.map((r) => r.volume), 1);
  const wilayaMax = Math.max(...labelRows.wilaya.head.map((r) => r.volume), 1);

  const enabledWidgets = config.widgets.filter((w) => w.enabled).sort((a, b) => a.order - b.order);
  const show = (type: string) => enabledWidgets.some((w) => w.type === type);

  const trendPoints = useMemo(() => {
    const n = trendsDaily.length;
    if (n === 0) return [];
    const innerW = TREND_W - TREND_PAD * 2;
    const axisY = TREND_H - 26;
    return trendsDaily.map((d, i) => ({
      day: d.day,
      count: d.count,
      x: n === 1 ? TREND_W / 2 : TREND_PAD + (i / (n - 1)) * innerW,
      y: axisY - (d.count / trendMax) * (axisY - TREND_PAD - 14),
    }));
  }, [trendsDaily, trendMax]);

  if (loading) {
    return (
      <div className="w-full px-6 py-4 space-y-3" aria-busy="true">
        <div className="h-8 w-64 rounded-md cnas-skeleton" />
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {[1, 2, 3, 4].map((i) => <div key={i} className="h-24 rounded-lg cnas-skeleton" />)}
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-3">
          <div className="h-48 rounded-lg cnas-skeleton lg:col-span-2" />
          <div className="h-48 rounded-lg cnas-skeleton" />
          <div className="h-56 rounded-lg cnas-skeleton" />
          <div className="h-56 rounded-lg cnas-skeleton" />
          <div className="h-56 rounded-lg cnas-skeleton" />
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="w-full px-6 py-4">
        <EmptyState
          icon={<AlertCircle size={28} />}
          title={t('dashboard.error-title')}
          description={t('dashboard.error-desc')}
          action={<Button variant="secondary" size="md" onClick={loadData}>{t('dashboard.retry')}</Button>}
        />
      </div>
    );
  }

  return (
    <div className="w-full px-6 py-4 space-y-3">
      {/* En-tête : titre + fraîcheur des données + rafraîchit manuel */}
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="text-xl font-semibold text-neutral-800">{t('dashboard.title')}</h2>
          <p className="text-sm text-neutral-500 mt-0.5">{t('dashboard.subtitle')}</p>
        </div>
        <div className="flex items-center gap-2 flex-shrink-0">
          {updatedLabel && (
            <span className="hidden sm:inline text-xs tnum text-neutral-400">{updatedLabel}</span>
          )}
          <Button
            variant="ghost"
            size="sm"
            icon={<RefreshCw size={15} className={refreshing ? 'animate-spin' : undefined} />}
            onClick={loadData}
            title={t('dashboard.refresh')}
            aria-label={t('dashboard.refresh')}
          >
            <span className="hidden md:inline">{t('dashboard.refresh')}</span>
          </Button>
        </div>
      </div>

      {show('kpi-summary') && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <KpiCard
            label={t('dashboard.kpi-questions')}
            value={totalQuestions}
            trend={questionsTrend}
            icon={<FileText size={20} />}
            color="primary"
            onClick={goRanking}
          />
          <KpiCard
            label={t('dashboard.kpi-volume')}
            value={totalVolume}
            hint={t('dashboard.kpi-volume-hint')}
            icon={<TrendingUp size={20} />}
            color="secondary"
            onClick={goRanking}
          />
          <KpiCard
            label={t('dashboard.kpi-published')}
            value={publishedQA}
            hint={publishedLast30 > 0 ? t('dashboard.kpi-published-30', { count: publishedLast30 }) : undefined}
            icon={<CheckCircle2 size={20} />}
            color="primary"
            onClick={goAnswers}
          />
          <KpiCard
            label={t('dashboard.kpi-new')}
            value={newQuestions}
            hint={t('dashboard.kpi-new-hint')}
            icon={<Inbox size={20} />}
            color="accent"
            onClick={goRanking}
          />
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-3 items-start">
        {/* Tendances 7 jours — aire SVG (LTR : axe temporel à gauche→droite même en AR) */}
        {show('trends') && (
          <section className="bg-white border border-neutral-200 rounded-lg p-4 lg:col-span-2">
            <h3 className="text-sm font-semibold text-neutral-700 mb-1 flex items-center gap-2">
              <TrendingUp size={16} className="text-neutral-400" aria-hidden="true" />
              {t('dashboard.trends')}
            </h3>
            <div dir="ltr">
              <svg
                viewBox={`0 0 ${TREND_W} ${TREND_H}`}
                className="w-full h-36"
                role="img"
                aria-label={t('dashboard.trends')}
              >
                <defs>
                  <linearGradient id="dash-trend-fill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="currentColor" stopOpacity="0.28" className="text-primary-500" />
                    <stop offset="100%" stopColor="currentColor" stopOpacity="0" className="text-primary-500" />
                  </linearGradient>
                </defs>
                <line
                  x1={TREND_PAD} y1={TREND_H - 26} x2={TREND_W - TREND_PAD} y2={TREND_H - 26}
                  className="stroke-neutral-200" strokeWidth={1}
                />
                {trendPoints.length > 1 && (
                  <>
                    <path
                      d={`${trendPoints.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ')} L ${trendPoints[trendPoints.length - 1].x.toFixed(1)} ${TREND_H - 26} L ${trendPoints[0].x.toFixed(1)} ${TREND_H - 26} Z`}
                      className="text-primary-500"
                      fill="url(#dash-trend-fill)"
                    />
                    <path
                      d={trendPoints.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ')}
                      fill="none"
                      className="text-primary-600"
                      strokeWidth={2}
                      strokeLinejoin="round"
                      strokeLinecap="round"
                    />
                  </>
                )}
                {trendPoints.map((p) => {
                  const isPeak = p.count === trendMax && p.count > 0;
                  return (
                    <g key={p.day}>
                      <circle
                        cx={p.x} cy={p.y} r={isPeak ? 4.5 : 3}
                        className={isPeak ? 'text-primary-700' : 'text-primary-600'}
                        fill="currentColor"
                      >
                        <title>{`${formatShortDate(p.day, lang)} — ${p.count}`}</title>
                      </circle>
                      {p.count > 0 && (
                        <text
                          x={p.x} y={p.y - 8} textAnchor="middle"
                          fontSize="10" className="fill-neutral-500 tnum"
                          style={{ direction: 'ltr', unicodeBidi: 'isolate' }}
                        >
                          {p.count}
                        </text>
                      )}
                    </g>
                  );
                })}
                <text x={TREND_PAD} y={TREND_H - 8} fontSize="10" className="fill-neutral-400" style={{ direction: 'ltr', unicodeBidi: 'isolate' }}>
                  {scrubBidiMarks(formatShortDate(trendsDaily[0]?.day ?? '', lang))}
                </text>
                <text x={TREND_W - TREND_PAD} y={TREND_H - 8} fontSize="10" textAnchor="end" className="fill-neutral-400" style={{ direction: 'ltr', unicodeBidi: 'isolate' }}>
                  {scrubBidiMarks(formatShortDate(trendsDaily[trendsDaily.length - 1]?.day ?? '', lang))}
                </text>
              </svg>
            </div>
          </section>
        )}

        {/* File de traitement — nouveaux widget piloté par config.statuses */}
        {show('funnel') && (
          <section className="bg-white border border-neutral-200 rounded-lg p-4">
            <h3 className="text-sm font-semibold text-neutral-700 mb-2.5 flex items-center gap-2">
              <ListFilter size={16} className="text-neutral-400" aria-hidden="true" />
              {t('dashboard.funnel')}
            </h3>
            <div className="space-y-2.5">
              {statusRows.map(({ status, count, volume }) => (
                <button
                  key={status.id}
                  type="button"
                  onClick={goRanking}
                  title={`${lang === 'fr' ? status.labelFr : status.labelAr} — ${count} × ${volume}`}
                  className="w-full flex items-center gap-2.5 text-sm rounded-md focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary-600"
                >
                  <Badge color={status.color} className="flex-shrink-0">
                    {lang === 'fr' ? status.labelFr : status.labelAr}
                  </Badge>
                  <div className="flex-1 h-2.5 bg-neutral-100 rounded-full overflow-hidden">
                    <div
                      className={`h-full transition-all duration-slow ${FILL_COLOR[status.color] ?? 'bg-neutral-300'}`}
                      style={{ width: `${(count / funnelMax) * 100}%` }}
                    />
                  </div>
                  <span className="text-xs tnum font-medium text-neutral-700 w-6 text-end">{count}</span>
                  <span className="text-xs tnum text-neutral-400 w-16 text-end truncate">
                    {volume} {t('dashboard.volume-short')}
                  </span>
                </button>
              ))}
            </div>
          </section>
        )}

        {/* Couverture — donut global + barres par catégorie */}
        {show('coverage-by-category') && (
          <section className="bg-white border border-neutral-200 rounded-lg p-4">
            <h3 className="text-sm font-semibold text-neutral-700 mb-2.5">{t('dashboard.coverage')}</h3>
            <div className="flex items-center gap-4 mb-3">
              <svg viewBox="0 0 120 120" className="w-24 h-24 flex-shrink-0" role="img" aria-label={`${globalRate}%`}>
                <circle cx="60" cy="60" r="46" fill="none" className="stroke-neutral-100" strokeWidth="12" />
                {questionTotal > 0 && (
                  <circle
                    cx="60" cy="60" r="46" fill="none"
                    strokeWidth="12" strokeLinecap="round"
                    strokeDasharray={`${(2 * Math.PI * 46 * globalRate) / 100} ${2 * Math.PI * 46}`}
                    transform="rotate(-90 60 60)"
                    className={`${globalRate >= 75 ? 'stroke-success-500' : globalRate >= 50 ? 'stroke-accent-500' : 'stroke-error-500'} transition-all duration-slow`}
                  >
                    <title>{`${coveredTotal} / ${questionTotal}`}</title>
                  </circle>
                )}
                <text x="60" y="58" textAnchor="middle" fontSize="20" fontWeight="600" className="fill-neutral-900 tnum" style={{ direction: 'ltr', unicodeBidi: 'isolate' }}>
                  {scrubBidiMarks(`${globalRate}%`)}
                </text>
                <text x="60" y="76" textAnchor="middle" fontSize="10" className="fill-neutral-400 tnum" style={{ direction: 'ltr', unicodeBidi: 'isolate' }}>
                  {scrubBidiMarks(`${coveredTotal} / ${questionTotal}`)}
                </text>
              </svg>
              <div className="flex-1 min-w-0 space-y-1.5 text-xs text-neutral-500">
                <p><span className="tnum font-medium text-neutral-700">{questionTotal}</span> {t('dashboard.kpi-questions')}</p>
                {publishedLast30 > 0 && (
                  <p className="tnum">{t('dashboard.kpi-published-30', { count: publishedLast30 })}</p>
                )}
              </div>
            </div>
            <div className="space-y-2.5">
              {coverageByCategory.map(({ category, total, covered, rate }) => {
                const Icon = getIcon(category.icon);
                return (
                  <div key={category.id} className="flex items-center gap-2.5">
                    <Badge color={category.color} icon={<Icon size={10} />} className="flex-shrink-0">
                      {lang === 'fr' ? category.labelFr : category.labelAr}
                    </Badge>
                    <div className="flex-1 h-2 bg-neutral-100 rounded-full overflow-hidden">
                      <div
                        className={`h-full transition-all duration-slow ${rate >= 75 ? FILL_COLOR.success : rate >= 50 ? FILL_COLOR.accent : FILL_COLOR.error}`}
                        style={{ width: `${rate}%` }}
                      />
                    </div>
                    <span className="text-xs tnum text-neutral-500 w-14 text-end flex-shrink-0" title={`${covered} / ${total}`}>{covered}/{total}</span>
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {/* Questions fréquentes — rang cliquable vers le classement */}
        {show('top-questions') && (
          <section className="bg-white border border-neutral-200 rounded-lg p-4">
            <h3 className="text-sm font-semibold text-neutral-700 mb-2.5 flex items-center gap-2">
              <Flame size={16} className="text-accent-500" aria-hidden="true" />
              {t('dashboard.top-questions')}
            </h3>
            <div className="space-y-1">
              {topQuestions.map((q, i) => {
                const cat = config.categories.find((c) => c.id === q.category);
                const Icon = cat ? getIcon(cat.icon) : null;
                return (
                  <button
                    key={q.id}
                    type="button"
                    onClick={goRanking}
                    title={`${q.label} — ×${q.volume}`}
                    className="w-full text-start flex items-center gap-2.5 text-sm px-2 py-1.5 -mx-2 rounded-md hover:bg-neutral-50 transition-colors group/row"
                  >
                    <span className={`w-6 h-6 flex-shrink-0 flex items-center justify-center text-xs font-semibold rounded-full tnum ${
                      i === 0 ? 'bg-primary-600 text-white' : i === 1 ? 'bg-secondary-600 text-white' : i === 2 ? 'bg-accent-600 text-white' : 'bg-neutral-100 text-neutral-400'
                    }`}>{i + 1}</span>
                    <p className="flex-1 truncate text-neutral-700">{q.label}</p>
                    {cat && <Badge color={cat.color} icon={Icon && <Icon size={10} />} className="flex-shrink-0">{lang === 'fr' ? cat.labelFr : cat.labelAr}</Badge>}
                    <span className="text-xs tnum text-neutral-500 font-medium flex-shrink-0">×{q.volume}</span>
                    <ChevronRight size={14} className="text-neutral-300 group-hover/row:text-neutral-400 flex-shrink-0 rtl:rotate-180" aria-hidden="true" />
                  </button>
                );
              })}
            </div>
          </section>
        )}

        {/* Questions non couvertes — les trous de la base à traiter */}
        {show('uncovered') && (
          <section className="bg-white border border-neutral-200 rounded-lg p-4">
            <h3 className="text-sm font-semibold text-neutral-700 mb-2.5 flex items-center gap-2">
              <AlertCircle size={16} className="text-warning-500" aria-hidden="true" />
              {t('dashboard.uncovered')}
            </h3>
            {uncovered.length === 0 ? (
              <p className="text-sm text-neutral-400 py-4 text-center">{t('dashboard.all-covered')}</p>
            ) : (
              <div className="space-y-1">
                {uncovered.map((q) => (
                  <button
                    key={q.id}
                    type="button"
                    onClick={goRanking}
                    title={`${q.label} — ×${q.volume}`}
                    className="w-full text-start flex items-center gap-2.5 text-sm px-2 py-1.5 -mx-2 rounded-md hover:bg-neutral-50 transition-colors group/row"
                  >
                    <AlertCircle size={14} className="text-accent-600 flex-shrink-0" aria-hidden="true" />
                    <p className="flex-1 truncate text-neutral-700">{q.label}</p>
                    <span className="text-xs tnum text-neutral-500 flex-shrink-0">×{q.volume}</span>
                    <ChevronRight size={14} className="text-neutral-300 group-hover/row:text-neutral-400 flex-shrink-0 rtl:rotate-180" aria-hidden="true" />
                  </button>
                ))}
              </div>
            )}
          </section>
        )}

        {/* Q/R publiées — accès direct au détail officiel */}
        {show('published-qa') && (
          <section className="bg-white border border-neutral-200 rounded-lg p-4">
            <div className="flex items-center justify-between gap-2 mb-1">
              <h3 className="text-sm font-semibold text-neutral-700 flex items-center gap-2">
                <BookOpen size={16} className="text-neutral-400" aria-hidden="true" />
                {t('dashboard.published-qa')}
              </h3>
              <button
                type="button"
                onClick={goAnswers}
                className="text-xs text-secondary-600 hover:text-secondary-800 underline"
              >
                {t('nav.official-answers')}
              </button>
            </div>
            <p className="text-xs text-neutral-500 mb-2">
              <span className="tnum font-medium text-neutral-700">{publishedLast30}</span>{' '}
              {t('dashboard.published-total')}
            </p>
            {recentPublished.length === 0 ? (
              <p className="text-sm text-neutral-400 py-4 text-center">{t('dashboard.published-none')}</p>
            ) : (
              <div className="space-y-1">
                {recentPublished.map((qa) => (
                  <button
                    key={qa.id}
                    type="button"
                    onClick={() => openQaDetail(qa.id)}
                    title={qa.ref_question_fr}
                    className="w-full text-start flex items-center gap-2 text-sm px-2 py-1.5 -mx-2 rounded-md hover:bg-neutral-50 transition-colors"
                  >
                    <span className="flex-1 truncate text-neutral-700">{qa.ref_question_fr}</span>
                    <span className="text-xs tnum text-neutral-400 flex-shrink-0">
                      {formatDate(qa.created_at, lang)}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </section>
        )}

        {/* Répartitions — agence / wilaya, top 7 + reste agrégé */}
        {(show('by-agency') || show('by-wilaya')) && (
          <>{show('by-agency') && (
            <section className="bg-white border border-neutral-200 rounded-lg p-4">
              <h3 className="text-sm font-semibold text-neutral-700 mb-2.5 flex items-center gap-2">
                <Building2 size={16} className="text-neutral-400" aria-hidden="true" />
                {t('dashboard.by-agency')}
              </h3>
              <div className="space-y-2">
                {labelRows.agency.head.length === 0 ? (
                  <p className="text-sm text-neutral-300 py-2 text-center">{t('dashboard.no-data')}</p>
                ) : labelRows.agency.head.map((r) => (
                  <div key={r.label} className="flex items-center gap-2 text-sm" title={`${r.label} — ${r.volume} (${r.share}%)`}>
                    <span className="text-neutral-700 flex-1 truncate">{r.label}</span>
                    <div className="w-20 h-2 bg-neutral-100 rounded-full overflow-hidden flex-shrink-0">
                      <div className="h-full bg-secondary-500 transition-all duration-slow" style={{ width: `${(r.volume / agencyMax) * 100}%` }} />
                    </div>
                    <span className="text-xs tnum text-neutral-500 w-10 text-end flex-shrink-0">{r.volume}</span>
                  </div>
                ))}
                {labelRows.agency.restCount > 0 && (
                  <p className="text-xs tnum text-neutral-400 text-end" title={String(labelRows.agency.restVolume)}>
                    +{labelRows.agency.restCount} ({labelRows.agency.restVolume} {t('dashboard.volume-short')})
                  </p>
                )}
              </div>
            </section>
          )}
          {show('by-wilaya') && (
            <section className="bg-white border border-neutral-200 rounded-lg p-4">
              <h3 className="text-sm font-semibold text-neutral-700 mb-2.5 flex items-center gap-2">
                <MapPin size={16} className="text-neutral-400" aria-hidden="true" />
                {t('dashboard.by-wilaya')}
              </h3>
              <div className="space-y-2">
                {labelRows.wilaya.head.length === 0 ? (
                  <p className="text-sm text-neutral-300 py-2 text-center">—</p>
                ) : labelRows.wilaya.head.map((r) => (
                  <div key={r.label} className="flex items-center gap-2 text-sm" title={`${r.label} — ${r.volume} (${r.share}%)`}>
                    <span className="text-neutral-700 flex-1 truncate">{r.label}</span>
                    <div className="w-20 h-2 bg-neutral-100 rounded-full overflow-hidden flex-shrink-0">
                      <div className="h-full bg-secondary-500 transition-all duration-slow" style={{ width: `${(r.volume / wilayaMax) * 100}%` }} />
                    </div>
                    <span className="text-xs tnum text-neutral-500 w-10 text-end flex-shrink-0">{r.volume}</span>
                  </div>
                ))}
                {labelRows.wilaya.restCount > 0 && (
                  <p className="text-xs tnum text-neutral-400 text-end" title={String(labelRows.wilaya.restVolume)}>
                    +{labelRows.wilaya.restCount} ({labelRows.wilaya.restVolume} {t('dashboard.volume-short')})
                  </p>
                )}
              </div>
            </section>
          )}</>
        )}
      </div>
    </div>
  );
}
