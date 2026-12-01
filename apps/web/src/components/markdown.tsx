import { Fragment, type ReactNode } from "react";

/**
 * The Markdown the admin allows (docs/modules/catalog/data-model.md): headings, paragraphs, lists, bold, italic and
 * links, rendered as React elements. Nothing is injected as HTML, so raw HTML in a text shows as text.
 */
export function Markdown({ text, className }: { text: string | null | undefined; className?: string }) {
  if (!text) return null;
  const blocks: ReactNode[] = [];
  const lines = text.replace(/\r\n/g, "\n").split("\n");
  let i = 0;
  while (i < lines.length) {
    const line = lines[i]!;
    if (!line.trim()) { i++; continue; }
    const heading = /^(#{2,4})\s+(.*)$/.exec(line);
    if (heading) {
      const level = heading[1]!.length;
      const content = inline(heading[2]!);
      blocks.push(level === 2 ? <h2 key={i}>{content}</h2> : level === 3 ? <h3 key={i}>{content}</h3> : <h4 key={i}>{content}</h4>);
      i++;
      continue;
    }
    if (/^\s*[-*]\s+/.test(line) || /^\s*\d+\.\s+/.test(line)) {
      const ordered = /^\s*\d+\.\s+/.test(line);
      const items: ReactNode[] = [];
      while (i < lines.length && (ordered ? /^\s*\d+\.\s+/ : /^\s*[-*]\s+/).test(lines[i]!)) {
        items.push(<li key={i}>{inline(lines[i]!.replace(/^\s*([-*]|\d+\.)\s+/, ""))}</li>);
        i++;
      }
      blocks.push(ordered ? <ol key={`l${i}`}>{items}</ol> : <ul key={`l${i}`}>{items}</ul>);
      continue;
    }
    const paragraph: string[] = [];
    while (i < lines.length && lines[i]!.trim() && !/^(#{2,4})\s/.test(lines[i]!) && !/^\s*([-*]|\d+\.)\s+/.test(lines[i]!)) paragraph.push(lines[i++]!);
    blocks.push(<p key={`p${i}`}>{inline(paragraph.join(" "))}</p>);
  }
  return <div className={className}>{blocks}</div>;
}

/** Bold, italic and links within a line. Links go only to http(s) addresses or paths. */
function inline(text: string): ReactNode {
  const parts: ReactNode[] = [];
  const pattern = /\*\*([^*]+)\*\*|\*([^*]+)\*|_([^_]+)_|\[([^\]]+)\]\(([^)\s]+)\)/g;
  let last = 0;
  let m: RegExpExecArray | null;
  while ((m = pattern.exec(text))) {
    if (m.index > last) parts.push(text.slice(last, m.index));
    if (m[1]) parts.push(<strong key={m.index}>{m[1]}</strong>);
    else if (m[2] || m[3]) parts.push(<em key={m.index}>{m[2] ?? m[3]}</em>);
    else if (m[4] && m[5]) {
      const href = m[5];
      const safe = /^https?:\/\//.test(href) || (href.startsWith("/") && !href.startsWith("//"));
      parts.push(safe ? <a key={m.index} href={href} {...(/^https?:/.test(href) ? { rel: "noopener" } : {})}>{m[4]}</a> : m[4]);
    }
    last = m.index + m[0].length;
  }
  if (last < text.length) parts.push(text.slice(last));
  return parts.map((p, k) => <Fragment key={k}>{p}</Fragment>);
}
