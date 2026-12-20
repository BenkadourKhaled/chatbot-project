/* ============================================================
   Intl-based formatting helpers (language aware).
   Dates, numbers and percentages always go through Intl.
   ============================================================ */
import type { Lang } from '@/config/i18n';

export function localeOf(lang: Lang): string {
  return lang === 'ar' ? 'ar-DZ' : 'fr-FR';
}

export function formatDate(iso: string | null | undefined, lang: Lang): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return new Intl.DateTimeFormat(localeOf(lang), {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).format(d);
}

export function formatDateTime(iso: string | null | undefined, lang: Lang): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return new Intl.DateTimeFormat(localeOf(lang), {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(d);
}

/**
 * Day + month only, for chart and axis labels. A bare `YYYY-MM-DD` value is
 * read as a local calendar day so the label cannot shift by a day in
 * negative-offset time zones (unlike `new Date('YYYY-MM-DD')`, which is UTC).
 */
export function formatShortDate(iso: string | null | undefined, lang: Lang): string {
  if (!iso) return '—';
  const value = /^\d{4}-\d{2}-\d{2}$/.test(iso) ? `${iso}T00:00:00` : iso;
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '—';
  return new Intl.DateTimeFormat(localeOf(lang), { day: '2-digit', month: '2-digit' }).format(d);
}

export function formatNumber(value: number, lang: Lang): string {
  return new Intl.NumberFormat(localeOf(lang)).format(value);
}

export function formatPercent(value: number, lang: Lang, fractionDigits = 0): string {
  return new Intl.NumberFormat(localeOf(lang), {
    style: 'percent',
    minimumFractionDigits: fractionDigits,
    maximumFractionDigits: fractionDigits,
  }).format(value);
}

/**
 * "il y a 3 minutes" / "الآن" style label for the notification feed.
 * Falls back to the calendar date once the gap is a week or more, where a
 * relative phrasing stops being helpful.
 */
export function formatRelativeTime(iso: string | null | undefined, lang: Lang): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  const relative = new Intl.RelativeTimeFormat(localeOf(lang), { numeric: 'auto' });
  const minutes = Math.round((d.getTime() - Date.now()) / 60_000);
  if (Math.abs(minutes) < 60) return relative.format(minutes, 'minute');
  const hours = Math.round(minutes / 60);
  if (Math.abs(hours) < 24) return relative.format(hours, 'hour');
  const days = Math.round(hours / 24);
  if (Math.abs(days) < 7) return relative.format(days, 'day');
  return formatDate(iso, lang);
}
