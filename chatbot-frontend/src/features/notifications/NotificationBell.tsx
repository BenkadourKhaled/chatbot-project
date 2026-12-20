import { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Bell,
  BellOff,
  CheckCheck,
  FileCheck2,
  RefreshCw,
  TrendingUp,
} from 'lucide-react';
import { useI18n } from '@/config/I18nProvider';
import { useConfig } from '@/config/ConfigProvider';
import { useAuth } from '@/config/AuthProvider';
import type { TranslationKey } from '@/config/i18n';
import { formatNumber, formatRelativeTime } from '@/lib/format';
import { openQaDetail } from '@/lib/nav';
import { toastError, toastSuccess } from '@/design/Toast';
import {
  fetchNotifications,
  isNotificationType,
  markAllNotificationsRead,
  markNotificationRead,
  type AppNotification,
  type NotificationType,
} from '@/lib/api/notifications';

/**
 * How often the badge is refreshed while the tab is visible. The interval is
 * paused on a hidden tab (see the effect below), so a background portal costs
 * nothing, and the response is a few hundred bytes.
 */
const POLL_INTERVAL_MS = 60_000;

/** Sentence shown for each event kind (the parameters are rendered apart). */
const TYPE_KEYS: Record<NotificationType, TranslationKey> = {
  STATUS_CHANGED: 'notifications.status-changed',
  QA_PUBLISHED: 'notifications.qa-published',
  NEW_QUESTION: 'notifications.new-question',
  DATA_QUALITY: 'notifications.data-quality',
};

/** Data-quality issue code -> existing i18n label (shared with the screen). */
const ISSUE_KEYS: Record<string, TranslationKey> = {
  'no-category': 'data-quality.no-category',
  'no-arabic': 'data-quality.no-arabic',
  'to-review': 'data-quality.to-review',
  duplicates: 'data-quality.duplicates',
};

const ISSUE_COLORS: Record<string, string> = {
  'no-category': 'text-warning-700 bg-warning-50 border-warning-100',
  'no-arabic': 'text-accent-700 bg-accent-50 border-accent-200',
  'to-review': 'text-primary-700 bg-primary-50 border-primary-200',
  duplicates: 'text-error-700 bg-error-50 border-error-100',
};

/** Route a notification opens, when it is not a Q/R deep link. */
function routeFor(type: NotificationType): string | null {
  switch (type) {
    case 'STATUS_CHANGED':
      return 'my-entries';
    case 'NEW_QUESTION':
      return 'pipeline';
    case 'DATA_QUALITY':
      return 'data-quality';
    default:
      return null;
  }
}

interface NotificationBellProps {
  onNavigate: (route: string) => void;
}

export function NotificationBell({ onNavigate }: NotificationBellProps) {
  const { t, lang } = useI18n();
  const { config } = useConfig();
  const { user, hasAccess } = useAuth();

  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<AppNotification[]>([]);
  const [unread, setUnread] = useState(0);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [announcement, setAnnouncement] = useState('');

  const buttonRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const abortRef = useRef<AbortController | null>(null);
  const announcedRef = useRef(false);

  /** Fetch the feed. `silent` keeps the list on screen during a poll. */
  const load = useCallback(async (silent = false) => {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    if (!silent) setLoading(true);
    try {
      const feed = await fetchNotifications(controller.signal);
      setItems(feed.items);
      setUnread(feed.unread);
      setFailed(false);
    } catch (error) {
      // Only real failures count: an aborted request is a superseded one.
      if ((error as DOMException | null)?.name === 'AbortError') return;
      setFailed(true);
    } finally {
      if (!controller.signal.aborted) setLoading(false);
    }
  }, []);

  // Initial load + polling. Nothing runs on a hidden tab, and coming back to
  // the tab refreshes immediately instead of waiting for the next tick.
  useEffect(() => {
    if (!user) return;
    void load();
    const timer = window.setInterval(() => {
      if (!document.hidden) void load(true);
    }, POLL_INTERVAL_MS);
    const onVisibility = () => {
      if (!document.hidden) void load(true);
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisibility);
      abortRef.current?.abort();
    };
  }, [user, load]);

  // Announce the unread count to assistive tech — but only when it changes,
  // so a poll that finds nothing new stays silent.
  useEffect(() => {
    if (!announcedRef.current) {
      announcedRef.current = true;
      return;
    }
    setAnnouncement(unread > 0 ? t('notifications.unread', { count: unread }) : '');
  }, [unread, t]);

  // Escape closes the panel and hands focus back to the bell (WCAG 2.1 AA).
  useEffect(() => {
    if (!open) return;
    panelRef.current?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false);
        buttonRef.current?.focus();
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open]);

  const handleMarkAll = useCallback(async () => {
    setBusy(true);
    try {
      await markAllNotificationsRead();
      setItems((previous) => previous.map((n) => ({ ...n, read: true })));
      setUnread(0);
      toastSuccess(t('notifications.marked-all'));
    } catch {
      toastError(t('notifications.error'));
    } finally {
      setBusy(false);
    }
  }, [t]);

  const handleOpen = useCallback(
    (notification: AppNotification) => {
      setOpen(false);
      if (!notification.read) {
        setItems((previous) => previous.map((n) => (n.id === notification.id ? { ...n, read: true } : n)));
        setUnread((count) => Math.max(0, count - 1));
        // Fire-and-forget: the badge is already updated optimistically.
        void markNotificationRead(notification.id).catch(() => undefined);
      }
      if (notification.type === 'QA_PUBLISHED' && notification.ref_id && hasAccess('official-answers')) {
        openQaDetail(notification.ref_id);
        return;
      }
      const route = routeFor(notification.type);
      if (route && hasAccess(route)) onNavigate(route);
    },
    [hasAccess, onNavigate]
  );

  const statusLabel = useCallback(
    (id: string | null) => {
      if (!id) return '';
      const status = config.statuses.find((s) => s.id === id);
      return status ? (lang === 'fr' ? status.labelFr : status.labelAr) : id;
    },
    [config.statuses, lang]
  );

  const sentence = useCallback(
    (notification: AppNotification) =>
      isNotificationType(notification.type) ? t(TYPE_KEYS[notification.type]) : t('notifications.generic'),
    [t]
  );

  const bellLabel = unread > 0
    ? `${t('notifications.title')} — ${t('notifications.unread', { count: unread })}`
    : t('notifications.title');

  return (
    <div className="relative">
      <button
        ref={buttonRef}
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-label={bellLabel}
        aria-expanded={open}
        aria-haspopup="true"
        className="relative p-1.5 text-neutral-500 hover:bg-neutral-100 rounded-md transition-colors"
      >
        <Bell size={18} />
        {unread > 0 && (
          <span className="absolute -top-0.5 -end-0.5 min-w-[16px] h-4 px-1 rounded-full bg-error-500 text-white text-[10px] leading-4 font-semibold text-center tnum">
            {unread > 99 ? '99+' : formatNumber(unread, lang)}
          </span>
        )}
      </button>

      {/* Screen-reader only: the count is announced when it changes. */}
      <span role="status" aria-live="polite" className="sr-only">
        {announcement}
      </span>

      {open && (
        <>
          <div className="fixed inset-0 z-10" onClick={() => setOpen(false)} />
          <div
            ref={panelRef}
            tabIndex={-1}
            role="region"
            aria-label={t('notifications.title')}
            className="absolute end-0 mt-2 w-[22rem] max-w-[calc(100vw-2rem)] bg-white border border-neutral-200 rounded-lg shadow-lg z-20 cnas-animate-slide-up focus:outline-none"
          >
            <div className="flex items-center justify-between gap-2 px-3 py-2 border-b border-neutral-100">
              <p className="text-sm font-semibold text-neutral-800">{t('notifications.title')}</p>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => void load(true)}
                  className="p-1 text-neutral-400 hover:text-neutral-600 hover:bg-neutral-100 rounded transition-colors"
                  aria-label={t('notifications.refresh')}
                >
                  <RefreshCw size={14} />
                </button>
                <button
                  type="button"
                  onClick={() => void handleMarkAll()}
                  disabled={busy || unread === 0}
                  className="flex items-center gap-1 px-2 py-1 text-xs font-medium text-primary-700 hover:bg-primary-50 rounded transition-colors disabled:text-neutral-300 disabled:hover:bg-transparent"
                >
                  <CheckCheck size={13} />
                  {t('notifications.mark-all')}
                </button>
              </div>
            </div>

            {loading && items.length === 0 ? (
              <div className="p-3 space-y-2" aria-hidden="true">
                <div className="h-14 rounded-md cnas-skeleton" />
                <div className="h-14 rounded-md cnas-skeleton" />
              </div>
            ) : failed && items.length === 0 ? (
              <p className="px-3 py-6 text-sm text-neutral-500 text-center">{t('notifications.error')}</p>
            ) : items.length === 0 ? (
              <div className="px-4 py-8 flex flex-col items-center text-center gap-2">
                <BellOff size={22} className="text-neutral-300" aria-hidden="true" />
                <p className="text-sm font-medium text-neutral-600">{t('notifications.empty')}</p>
                <p className="text-xs text-neutral-400 max-w-[16rem]">{t('notifications.empty-hint')}</p>
              </div>
            ) : (
              <ul className="max-h-80 overflow-y-auto divide-y divide-neutral-100">
                {items.map((notification) => {
                  const issueKey = notification.issue ? ISSUE_KEYS[notification.issue] : undefined;
                  return (
                    <li key={notification.id}>
                      <button
                        type="button"
                        onClick={() => handleOpen(notification)}
                        className={[
                          'w-full text-start px-3 py-2.5 flex items-start gap-2.5 transition-colors',
                          notification.read ? 'hover:bg-neutral-50' : 'bg-[color-mix(in_srgb,var(--cnas-primary-50)_40%,transparent)] hover:bg-primary-50',
                        ].join(' ')}
                      >
                        <span className="flex-shrink-0 mt-0.5 text-neutral-400">
                          {notification.type === 'QA_PUBLISHED' && <FileCheck2 size={16} aria-hidden="true" />}
                          {notification.type === 'NEW_QUESTION' && <TrendingUp size={16} aria-hidden="true" />}
                          {notification.type === 'DATA_QUALITY' && <AlertTriangle size={16} aria-hidden="true" />}
                          {notification.type === 'STATUS_CHANGED' && <Bell size={16} aria-hidden="true" />}
                        </span>

                        <span className="min-w-0 flex-1">
                          <span className="block text-sm font-medium text-neutral-800">{sentence(notification)}</span>
                          {notification.label && (
                            <span className="block text-xs text-neutral-500 truncate">{notification.label}</span>
                          )}
                          <span className="mt-1 flex items-center gap-2 text-[11px] text-neutral-400">
                            <span>{formatRelativeTime(notification.created_at, lang)}</span>
                            {notification.type === 'STATUS_CHANGED' && notification.status && (
                              <span className="px-1.5 py-0.5 rounded border border-neutral-200 bg-neutral-50 text-neutral-600">
                                {statusLabel(notification.status)}
                              </span>
                            )}
                            {notification.type === 'DATA_QUALITY' && issueKey && (
                              <span
                                className={[
                                  'px-1.5 py-0.5 rounded border',
                                  ISSUE_COLORS[notification.issue ?? ''] ?? 'border-neutral-200 bg-neutral-50 text-neutral-600',
                                ].join(' ')}
                              >
                                {t(issueKey)}
                              </span>
                            )}
                          </span>
                        </span>

                        {!notification.read && (
                          <span className="mt-1.5 w-2 h-2 rounded-full bg-primary-500 flex-shrink-0" aria-hidden="true" />
                        )}
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </>
      )}
    </div>
  );
}
