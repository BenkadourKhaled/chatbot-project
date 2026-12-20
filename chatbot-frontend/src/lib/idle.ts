/* ============================================================
   Idle scheduling.

   Run non-critical work (chunk warm-up, background validation) only once the
   browser is idle, so it never competes with the first screen for the network
   or the main thread. Falls back to a short delay on engines without
   `requestIdleCallback` (e.g. older Safari).

   Returns a cancel function, so an unmounted component can drop the work
   before it downloads anything.
   ============================================================ */

export function onIdle(callback: () => void): () => void {
  if (typeof window !== 'undefined' && typeof window.requestIdleCallback === 'function') {
    const id = window.requestIdleCallback(callback, { timeout: 3000 });
    return () => window.cancelIdleCallback(id);
  }
  const id = window.setTimeout(callback, 2500);
  return () => window.clearTimeout(id);
}
