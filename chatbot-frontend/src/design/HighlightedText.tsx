import { highlightSegments } from '@/lib/text';

interface HighlightedTextProps {
  text: string;
  tokens: string[];
  className?: string;
}

/**
 * Renders text with the matching query terms wrapped in <mark>.
 * Uses an element (not color alone) so highlighting is announced to
 * assistive tech, and works in RTL contexts.
 */
export function HighlightedText({ text, tokens, className }: HighlightedTextProps) {
  const segments = highlightSegments(text, tokens);
  return (
    <span className={className}>
      {segments.map((seg, i) =>
        seg.match ? (
          <mark key={i} className="bg-accent-200 text-neutral-900 rounded-sm px-0.5">
            {seg.text}
          </mark>
        ) : (
          <span key={i}>{seg.text}</span>
        )
      )}
    </span>
  );
}
