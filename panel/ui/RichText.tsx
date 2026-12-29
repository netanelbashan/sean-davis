/* תוכן חופשי מהעורך. נבנה כאן מרכיבי React אחד אחד, אף פעם לא כ-HTML, ולכן אין דרך להחדיר בו קוד */
import type { RichDoc, RichNode } from "@/panel/lib/types";
import { IMAGE_RE, LINK_RE } from "@/panel/lib/safe";


function Marks({ node }: { node: RichNode }) {
  let el: React.ReactNode = node.text ?? "";
  for (const m of node.marks ?? []) {
    if (m.type === "bold") el = <strong>{el}</strong>;
    else if (m.type === "italic") el = <em>{el}</em>;
    else if (m.type === "link") {
      const href = String(m.attrs?.href ?? "");
      if (LINK_RE.test(href)) el = href.startsWith("https://") ? <a href={href} target="_blank" rel="noopener noreferrer">{el}</a> : <a href={href}>{el}</a>;
    }
  }
  return <>{el}</>;
}

function Node({ node }: { node: RichNode }): React.ReactNode {
  const kids = node.content?.map((c, i) => <Node key={i} node={c} />);
  switch (node.type) {
    case "paragraph":
      return <p>{kids}</p>;
    case "heading":
      return node.attrs?.level === 3 ? <h3>{kids}</h3> : <h2>{kids}</h2>;
    case "bulletList":
      return <ul>{kids}</ul>;
    case "orderedList":
      return <ol>{kids}</ol>;
    case "listItem":
      return <li>{kids}</li>;
    case "blockquote":
      return <blockquote>{kids}</blockquote>;
    case "hardBreak":
      return <br />;
    case "horizontalRule":
      return <hr />;
    case "image": {
      const src = String(node.attrs?.src ?? "");
      // eslint-disable-next-line @next/next/no-img-element
      return IMAGE_RE.test(src) ? <img src={src} alt={String(node.attrs?.alt ?? "")} loading="lazy" /> : null;
    }
    case "text":
      return <Marks node={node} />;
    default:
      return null;
  }
}

export default function RichText({ doc, className = "pb-rich" }: { doc: RichDoc | null | undefined; className?: string }) {
  if (!doc?.content?.length) return null;
  return (
    <div className={className}>
      {doc.content.map((n, i) => (
        <Node key={i} node={n} />
      ))}
    </div>
  );
}

/** יש בתוכן משהו מלבד פסקאות ריקות? */
export const hasRich = (doc: RichDoc | null | undefined) => !!doc?.content?.some((n) => n.type !== "paragraph" || (n.content?.length ?? 0) > 0);
