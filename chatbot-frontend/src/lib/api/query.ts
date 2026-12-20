/* ============================================================
   CNAS — Query-string helper for the paged endpoints.

   Small and dependency-free: skips undefined/null/empty values so a caller can
   pass a whole options object without string-joining conditionals, and encodes
   values (accented French and Arabic text included).
   ============================================================ */

export type QueryValue = string | number | boolean | undefined | null;

export function toQuery(params: Record<string, QueryValue>): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === null || value === '') continue;
    search.set(key, String(value));
  }
  const query = search.toString();
  return query ? `?${query}` : '';
}
