/* ============================================================
   CNAS — Keyboard shortcut parsing/matching.
   Accepts combos like "Ctrl+K", "Alt+R", "Ctrl+Shift+O".
   ============================================================ */

export type ParsedShortcut = {
  ctrl: boolean;
  meta: boolean;
  alt: boolean;
  shift: boolean;
  key: string;
};

export function parseShortcut(combo: string): ParsedShortcut | null {
  if (!combo) return null;
  const parts = combo.split('+').map((p) => p.trim()).filter(Boolean);
  if (parts.length === 0) return null;

  const result: ParsedShortcut = {
    ctrl: false,
    meta: false,
    alt: false,
    shift: false,
    key: '',
  };

  for (const part of parts) {
    const lower = part.toLowerCase();
    if (lower === 'ctrl' || lower === 'control') result.ctrl = true;
    else if (lower === 'meta' || lower === 'cmd' || lower === 'command') result.meta = true;
    else if (lower === 'alt' || lower === 'option') result.alt = true;
    else if (lower === 'shift') result.shift = true;
    else result.key = part.length === 1 ? part.toLowerCase() : lower;
  }

  return result.key ? result : null;
}

export function matchesShortcut(e: KeyboardEvent, combo: string): boolean {
  const parsed = parseShortcut(combo);
  if (!parsed) return false;
  const key = e.key.length === 1 ? e.key.toLowerCase() : e.key.toLowerCase();
  return (
    e.ctrlKey === parsed.ctrl &&
    e.metaKey === parsed.meta &&
    e.altKey === parsed.alt &&
    e.shiftKey === parsed.shift &&
    key === parsed.key
  );
}
