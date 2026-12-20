/* ============================================================
   CNAS — Cache warm-up.

   The dashboard and the quick entry screens read the same two
   collections (collected questions + Q/R pairs) at boot. We warm
   the small paged/aggregates responses after login (and on session
   restore) so the first screen paints from cache instead of waiting
   on the network.

   Lot B note: the old whole-table entries are gone as their last
   consumer migrated — Pipeline → B1, Qualité → B2, Mes saisies →
   B3, Classement → B4, and §3.2 (25/10) removed the last whole-table
   read, `listQaPairs('published')` (~120 kB): official answers now
   searches the paged server engine (`searchPublishedQa`) and the
   quick-entry badge reads page-scoped coverage
   (`GET /questions/coverage?ids=`). Survivors, all small (~4 kB):
     - /questions/stats       (dashboard aggregates, ~2 kB),
     - quick-entry page       (one lean page, ~1.5 kB),
     - notifications badge    (tiny).
   ============================================================ */

import {
  fetchQuestionStats,
  searchQuestionsFull,
  QUICK_ENTRY_DEFAULT_PARAMS,
} from './questions';
import { fetchNotifications } from './notifications';

/** Best-effort: failures are ignored, the screens will retry on their own. */
export function prefetchCommonData(): void {
  // Dashboard aggregates (small, and the default landing screen).
  void fetchQuestionStats().catch(() => undefined);
  // Quick entry (the agents' landing screen): one page of the paged contract
  // instead of the whole table, so the first screen paints from cache.
  void searchQuestionsFull(QUICK_ENTRY_DEFAULT_PARAMS).catch(() => undefined);
  // Notification badge: a tiny response, and it makes the bell non-empty from
  // the first paint instead of one poll later.
  void fetchNotifications().catch(() => undefined);
}
