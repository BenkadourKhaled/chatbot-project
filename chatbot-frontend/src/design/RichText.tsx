/* ============================================================
   Safe rich-text renderer.

   Renders a *whitelisted subset* of formatting into React elements.
   There is deliberately no HTML string, no dangerouslySetInnerHTML and
   no markdown library:
     - blank line  -> paragraph break
     - "- " / "* " -> bullet list item
     - **bold**    -> <strong>
     - bare http(s) URLs -> safe external link (rel=noopener noreferrer)

   Everything else is emitted as plain text nodes (escaped by React).
   ============================================================ */
import { Fragment, type ReactNode } from 'react';
import { isSafeHttpUrl } from '@/lib/safe';

type Inline =
  | { type: 'text'; value: string }
  | { type: 'bold'; value: string }
  | { type: 'link'; value: string };

const BOLD_RE = /\*\*([^*]+)\*\*/g;
const URL_RE = /(https?:\/\/[^\s)]+)/g;

function pushTextWithLinks(nodes: Inline[], text: string): void {
  if (!text) return;
  let last = 0;
  let m: RegExpExecArray | null;
  URL_RE.lastIndex = 0;
  while ((m = URL_RE.exec(text)) !== null) {
    if (m.index > last) nodes.push({ type: 'text', value: text.slice(last, m.index) });
    nodes.push(isSafeHttpUrl(m[0]) ? { type: 'link', value: m[0] } : { type: 'text', value: m[0] });
    last = m.index + m[0].length;
  }
  if (last < text.length) nodes.push({ type: 'text', value: text.slice(last) });
}

function parseInline(text: string): Inline[] {
  const nodes: Inline[] = [];
  let last = 0;
  let m: RegExpExecArray | null;
  BOLD_RE.lastIndex = 0;
  while ((m = BOLD_RE.exec(text)) !== null) {
    if (m.index > last) pushTextWithLinks(nodes, text.slice(last, m.index));
    nodes.push({ type: 'bold', value: m[1] });
    last = m.index + m[0].length;
  }
  if (last < text.length) pushTextWithLinks(nodes, text.slice(last));
  if (nodes.length === 0) nodes.push({ type: 'text', value: text });
  return nodes;
}

function renderInline(text: string): ReactNode {
  return parseInline(text).map((node, i) => {
    if (node.type === 'bold') return <strong key={i}>{node.value}</strong>;
    if (node.type === 'link') {
      return (
        <a
          key={i}
          href={node.value}
          target="_blank"
          rel="noopener noreferrer"
          className="text-secondary-600 underline break-all hover:text-secondary-800"
        >
          {node.value}
        </a>
      );
    }
    return <Fragment key={i}>{node.value}</Fragment>;
  });
}

interface RichTextProps {
  text: string;
  className?: string;
}

export function RichText({ text, className }: RichTextProps) {
  const lines = (text ?? '').split(/\r?\n/);
  const blocks: ReactNode[] = [];
  let list: string[] | null = null;
  let para: string[] = [];
  let key = 0;

  const flushPara = () => {
    if (para.length > 0) {
      blocks.push(<p key={`p-${key++}`}>{renderInline(para.join(' '))}</p>);
      para = [];
    }
  };

  const flushList = () => {
    if (list && list.length > 0) {
      blocks.push(
        <ul key={`ul-${key++}`} className="list-disc ps-5 space-y-1">
          {list.map((item, i) => (
            <li key={i}>{renderInline(item)}</li>
          ))}
        </ul>
      );
    }
    list = null;
  };

  for (const rawLine of lines) {
    const line = rawLine.trimEnd();
    const bullet = /^\s*[-*]\s+(.*)$/.exec(line);
    if (bullet) {
      flushPara();
      if (!list) list = [];
      list.push(bullet[1]);
      continue;
    }
    if (line.trim() === '') {
      flushList();
      flushPara();
      continue;
    }
    flushList();
    para.push(line);
  }
  flushList();
  flushPara();

  if (blocks.length === 0) return null;

  return <div className={['space-y-2 leading-relaxed', className].filter(Boolean).join(' ')}>{blocks}</div>;
}
