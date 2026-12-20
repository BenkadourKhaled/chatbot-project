/* ============================================================
   CNAS — Safety helpers: URLs, clipboard, spreadsheet cells.
   No personal data handling here; callers pass operational text.
   ============================================================ */

/** Only http(s) links are ever rendered as anchors. */
export function isSafeHttpUrl(url: string | null | undefined): boolean {
  if (!url) return false;
  try {
    const parsed = new URL(url, window.location.origin);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

/**
 * Neutralize spreadsheet formula injection (CSV/Excel) by prefixing a
 * single quote when a cell would otherwise start with a formula trigger.
 */
export function sanitizeSpreadsheetCell(value: string): string {
  if (!value) return value;
  return /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
}

/**
 * Copy text to the clipboard. Uses the async Clipboard API when available
 * and falls back to a hidden textarea + execCommand for older/embedded
 * browsers. Returns whether the copy succeeded.
 */
export async function copyText(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // fall through to legacy path
  }
  try {
    const el = document.createElement('textarea');
    el.value = text;
    el.setAttribute('readonly', '');
    el.style.position = 'fixed';
    el.style.opacity = '0';
    document.body.appendChild(el);
    el.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(el);
    return ok;
  } catch {
    return false;
  }
}
