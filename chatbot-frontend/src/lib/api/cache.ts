/* ============================================================
   CNAS — Tiny in-memory request cache.

   Why: every screen used to refetch on mount, so navigating always
   showed a spinner even though the data had just been loaded on the
   previous screen. This layer makes navigation instant:

     - serves a fresh cached response immediately (short TTL),
     - de-duplicates identical in-flight requests,
     - is invalidated by the mutation helpers after a write,
     - can be warmed right after login (see prefetch.ts).

   Dependency-free and optimistic: it never blocks the UI on the
   network when a cached copy is still fresh.
   ============================================================ */

interface Entry {
  at: number;
  value: unknown;
}

/** Freshness window for list endpoints. Writes invalidate explicitly. */
export const DEFAULT_TTL = 30_000;

/**
 * Upper bound on cached responses. List screens used to be one key each; the
 * paged contract makes the key cardinality grow with every (page, filter)
 * combination, so the store needs a ceiling. Oldest-inserted entries are
 * dropped first (Map preserves insertion order); re-inserting a key does not
 * refresh its position, which is a cheap FIFO, not a true LRU.
 */
export const MAX_ENTRIES = 200;

const store = new Map<string, Entry>();
const inflight = new Map<string, Promise<unknown>>();

/** Insert while keeping the store under `MAX_ENTRIES`. */
function remember(key: string, value: unknown): void {
  store.set(key, { at: Date.now(), value });
  while (store.size > MAX_ENTRIES) {
    const oldest = store.keys().next().value;
    if (oldest === undefined) break;
    store.delete(oldest);
  }
}

/**
 * Bumped by every invalidation. A request that started before the bump is
 * allowed to resolve to its caller, but will not repopulate the cache, so a
 * write (or a logout) can never be overwritten by an older in-flight read.
 */
let generation = 0;

interface CacheOptions {
  ttl?: number;
  /**
   * Optional caller cancellation. Aborting rejects only this caller's
   * promise; the shared request keeps running so other callers (and the
   * cache) still get the data.
   */
  signal?: AbortSignal;
  /** Ignore a cached value and force a refetch (still de-duplicated). */
  force?: boolean;
}

/**
 * Return a cached value while it is younger than `ttl`, otherwise run
 * `loader`. Concurrent calls for the same key share one request.
 */
export function cached<T>(key: string, loader: () => Promise<T>, options: CacheOptions = {}): Promise<T> {
  const { ttl = DEFAULT_TTL, signal, force = false } = options;

  const hit = store.get(key);
  if (!force && hit && Date.now() - hit.at < ttl) {
    return Promise.resolve(hit.value as T);
  }

  let shared = inflight.get(key) as Promise<T> | undefined;
  if (!shared) {
    const startedAt = generation;
    shared = loader()
      .then((value) => {
        if (startedAt === generation) remember(key, value);
        return value;
      })
      .finally(() => {
        inflight.delete(key);
      });
    inflight.set(key, shared);
  }

  if (!signal) return shared;
  if (signal.aborted) return Promise.reject(new DOMException('Aborted', 'AbortError'));

  const pending = shared;
  return new Promise<T>((resolve, reject) => {
    const onAbort = () => reject(new DOMException('Aborted', 'AbortError'));
    signal.addEventListener('abort', onAbort, { once: true });
    pending.then(
      (value) => {
        signal.removeEventListener('abort', onAbort);
        resolve(value);
      },
      (error) => {
        signal.removeEventListener('abort', onAbort);
        reject(error);
      }
    );
  });
}

/** Drop every cache entry whose key starts with `prefix`. */
export function invalidate(prefix: string): void {
  generation += 1;
  for (const key of Array.from(store.keys())) {
    if (key.startsWith(prefix)) store.delete(key);
  }
}

/** Clear everything (e.g. on logout, so the next user never sees stale data). */
export function clearCache(): void {
  generation += 1;
  store.clear();
}
