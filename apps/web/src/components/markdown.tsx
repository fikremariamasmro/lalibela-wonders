import { Fragment, type ReactNode } from "react";

/**
 * The Markdown the admin allows (docs/modules/catalog/data-model.md): headings, paragraphs, lists, tables, bold, italic,
 * `code` and links, rendered as React elements. Nothing is injected as HTML, so raw HTML in a text shows as text.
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
    if (TABLE_ROW.test(line) && i + 1 < lines.length && TABLE_RULE.test(lines[i + 1]!)) {
      const cells = (row: string) => row.trim().replace(/^\|/, "").replace(/\|$/, "").split("|").map((c) => c.trim());
      const head = cells(line);
      i += 2;
      const rows: string[][] = [];
      while (i < lines.length && TABLE_ROW.test(lines[i]!)) rows.push(cells(lines[i++]!));
      blocks.push(
        <div key={`t${i}`} className="lw-table-wrap">
          <table>
            <thead><tr>{head.map((h, k) => <th key={k} scope="col">{inline(h)}</th>)}</tr></thead>
            <tbody>{rows.map((r, n) => <tr key={n}>{head.map((_, k) => <td key={k}>{inline(r[k] ?? "")}</td>)}</tr>)}</tbody>
          </table>
        </div>,
      );
      continue;
    }
    const paragraph: string[] = [];
    while (i < lines.length && lines[i]!.trim() && !/^(#{2,4})\s/.test(lines[i]!) && !/^\s*([-*]|\d+\.)\s+/.test(lines[i]!) && !TABLE_ROW.test(lines[i]!)) paragraph.push(lines[i++]!);
    blocks.push(<p key={`p${i}`}>{inline(paragraph.join(" "))}</p>);
  }
  return <div className={className}>{blocks}</div>;
}

const TABLE_ROW = /^\s*\|.*\|\s*$/;
const TABLE_RULE = /^\s*\|?\s*:?-{3,}:?\s*(\|\s*:?-{3,}:?\s*)+\|?\s*$/;

/** Code, bold, italic and links within a line. Links go only to http(s) addresses or paths. */
function inline(text: string): ReactNode {
  const parts: ReactNode[] = [];
  const pattern = /`([^`]+)`|\*\*([^*]+)\*\*|\*([^*]+)\*|_([^_]+)_|\[([^\]]+)\]\(([^)\s]+)\)/g;
  let last = 0;
  let m: RegExpExecArray | null;
  while ((m = pattern.exec(text))) {
    if (m.index > last) parts.push(text.slice(last, m.index));
    if (m[1]) parts.push(<code key={m.index}>{m[1]}</code>);
    else if (m[2]) parts.push(<strong key={m.index}>{m[2]}</strong>);
    else if (m[3] || m[4]) parts.push(<em key={m.index}>{m[3] ?? m[4]}</em>);
    else if (m[5] && m[6]) {
      const href = m[6];
      const safe = /^https?:\/\//.test(href) || (href.startsWith("/") && !href.startsWith("//"));
      parts.push(safe ? <a key={m.index} href={href} {...(/^https?:/.test(href) ? { rel: "noopener" } : {})}>{m[5]}</a> : m[5]);
    }
    last = m.index + m[0].length;
  }
  if (last < text.length) parts.push(text.slice(last));
  return parts.map((p, k) => <Fragment key={k}>{p}</Fragment>);
}
