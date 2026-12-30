/**
 * Saved writing as plain markup, without opening the editor: the same tags and classes TipTap renders for a Spaces note
 * (SpaceNote.tsx), so it arrives with the page instead of a beat later. Only known nodes, marks and links are drawn.
 */
import { Fragment, type ReactNode } from "react";
import type { JSONContent } from "@tiptap/react";
import { safeHref } from "@/lib/lists/blocks";
import { MuseIcon } from "../MuseIcon";

const num = (v: unknown) => typeof v === "number" && v > 0 && v < 100 ? v : undefined;
const tone = (v: unknown) => /^[1-6]$/.test(String(v)) ? String(v) : undefined;

function text(n: JSONContent): ReactNode {
  return (n.marks ?? []).reduceRight<ReactNode>((inner, m) => {
    switch (m.type) {
      case "bold": return <strong>{inner}</strong>;
      case "italic": return <em>{inner}</em>;
      case "underline": return <u>{inner}</u>;
      case "strike": return <s>{inner}</s>;
      case "code": return <code>{inner}</code>;
      case "museTone": return tone(m.attrs?.tone) ? <span className="muse-tone" data-tone={tone(m.attrs?.tone)}>{inner}</span> : inner;
      case "museGlow": return <mark className="muse-glow" data-glow={tone(m.attrs?.tone) ?? "3"}>{inner}</mark>;
      case "link": { const href = typeof m.attrs?.href === "string" ? safeHref(m.attrs.href) : null; return href ? <a href={href} target="_blank" rel="noopener noreferrer nofollow">{inner}</a> : inner; }
      default: return inner;
    }
  }, n.text ?? "");
}
function node(n: JSONContent): ReactNode {
  const kids = n.content?.map((c, i) => <Fragment key={i}>{node(c)}</Fragment>), a = n.attrs ?? {};
  switch (n.type) {
    case "text": return text(n);
    case "paragraph": return <p>{kids ?? <br />}</p>;
    case "heading": return a.level === 1 ? <h1>{kids}</h1> : a.level === 2 ? <h2>{kids}</h2> : <h3>{kids}</h3>;
    case "bulletList": return <ul>{kids}</ul>;
    case "orderedList": return <ol start={num(a.start)}>{kids}</ol>;
    case "listItem": return <li>{kids}</li>;
    case "taskList": return <ul data-type="taskList">{kids}</ul>;
    case "taskItem": return <li data-checked={!!a.checked}><span className="muse-card-check-box" aria-hidden="true">{a.checked ? <MuseIcon name="check" size={11} /> : null}</span><div>{kids}</div>{a.checked ? <span className="sr-only"> (done)</span> : null}</li>;
    case "blockquote": return <blockquote>{kids}</blockquote>;
    case "codeBlock": return <pre><code>{kids}</code></pre>;
    case "hardBreak": return <br />;
    case "horizontalRule": return <hr />;
    case "table": return <div className="tableWrapper"><table><tbody>{kids}</tbody></table></div>;
    case "tableRow": return <tr>{kids}</tr>;
    case "tableHeader": return <th colSpan={num(a.colspan)} rowSpan={num(a.rowspan)}>{kids}</th>;
    case "tableCell": return <td colSpan={num(a.colspan)} rowSpan={num(a.rowspan)}>{kids}</td>;
    default: return null;
  }
}
export function SpaceProse({ doc }: { doc?: JSONContent }) {
  return <div className="muse-space-note"><div className="muse-space-prose">{doc?.content?.map((c, i) => <Fragment key={i}>{node(c)}</Fragment>)}</div></div>;
}
