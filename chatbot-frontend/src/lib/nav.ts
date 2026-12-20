/* ============================================================
   Cross-module hash navigation helpers.

   The app uses manual hash routing in App.tsx. These helpers set a
   route with a query param (e.g. open a specific published Q/R). They
   never carry personal data — only opaque ids and public questions.
   ============================================================ */

function setHash(route: string, params?: Record<string, string>): void {
  const qs = params ? new URLSearchParams(params).toString() : '';
  window.location.hash = qs ? `${route}?${qs}` : route;
}

/** Update the hash WITHOUT triggering a route change (in-place URL sync). */
export function replaceHash(route: string, params?: Record<string, string>): void {
  const qs = params ? new URLSearchParams(params).toString() : '';
  const next = `#${qs ? `${route}?${qs}` : route}`;
  if (window.location.hash !== next) {
    window.history.replaceState(null, '', next);
  }
}

/** Open a published Q/R detail by id. */
export function openQaDetail(id: string): void {
  setHash('official-answers', { id });
}

/** Open the Ranking conversion drawer in edit mode for an existing Q/R. */
export function openQaEdit(id: string): void {
  setHash('ranking', { editQa: id });
}

/** Open the quick-entry "new question" drawer pre-filled with a question. */
export function openQuickEntryPrefill(question: string): void {
  setHash('quick-entry', { prefill: question });
}

/** Open the Ranking list pre-filtered by a search term. */
export function openRankingSearch(term: string): void {
  setHash('ranking', { q: term });
}
