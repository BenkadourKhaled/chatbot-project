/* ============================================================
   CNAS — In-app notifications API (header bell + centre).

   The backend keeps one row per recipient and never sends personal
   data: only a business label, a status code, an issue code and the
   opaque ids needed for the deep link. The sentence itself is
   composed here, from i18n, so both languages stay in one place.

   Reads go through the shared cache (so opening the panel is
   instant), and every mark-as-read invalidates it so the badge
   cannot drift from the server.
   ============================================================ */

import { apiFetch } from './client';
import { cached, invalidate } from './cache';

/** Event kinds, mirrored by `NotificationServiceImpl` on the backend. */
export const NOTIFICATION_TYPES = [
  'STATUS_CHANGED',
  'QA_PUBLISHED',
  'NEW_QUESTION',
  'DATA_QUALITY',
] as const;

export type NotificationType = (typeof NOTIFICATION_TYPES)[number];

export interface AppNotification {
  id: string;
  type: NotificationType;
  /** `question` or `qa` — what `ref_id` points at. */
  ref_type: string | null;
  ref_id: string | null;
  /** Business label snapshot (public question text). */
  label: string | null;
  /** Resulting status for STATUS_CHANGED / NEW_QUESTION. */
  status: string | null;
  /** Quality issue code for DATA_QUALITY. */
  issue: string | null;
  created_at: string;
  read: boolean;
}

export interface NotificationFeed {
  items: AppNotification[];
  unread: number;
}

const PREFIX = 'notifications:';
const FEED_KEY = `${PREFIX}feed`;

/** How many notifications the centre keeps in memory / shows. */
export const NOTIFICATION_LIMIT = 30;

/**
 * The caller's recent notifications plus the unread count. The TTL is short
 * because the bell polls: a stale badge is the one thing a user notices.
 */
export function fetchNotifications(signal?: AbortSignal, force = false): Promise<NotificationFeed> {
  return cached(
    FEED_KEY,
    () => apiFetch<NotificationFeed>(`/notifications?limit=${NOTIFICATION_LIMIT}`),
    { signal, force, ttl: 20_000 }
  );
}

export function markNotificationRead(id: string, signal?: AbortSignal): Promise<void> {
  return apiFetch<void>(`/notifications/${encodeURIComponent(id)}/read`, { method: 'POST', signal }).then(
    () => {
      invalidate(PREFIX);
    }
  );
}

export function markAllNotificationsRead(signal?: AbortSignal): Promise<void> {
  return apiFetch<void>('/notifications/read-all', { method: 'POST', signal }).then(() => {
    invalidate(PREFIX);
  });
}

/** True when the API sent a type this build knows how to render. */
export function isNotificationType(value: string): value is NotificationType {
  return (NOTIFICATION_TYPES as readonly string[]).includes(value);
}
