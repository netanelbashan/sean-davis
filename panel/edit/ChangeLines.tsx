/* מה היה ומה יש, שורה לכל שדה. בהיסטוריה של הפאנל, בעריכה בלייב ובמסך הבית */
import type { Change } from "@/panel/lib/changes";
import "./changes.css";

const Arrow = () => (
  <span className="chg__to" aria-label="הפך ל">
    ←
  </span>
);

function Val({ c, side }: { c: Change; side: "from" | "to" }) {
  const v = c[side];
  if (c.kind === "image")
    // eslint-disable-next-line @next/next/no-img-element
    return v ? <img className="chg__img" src={v} alt={side === "from" ? "התמונה הקודמת" : "התמונה החדשה"} loading="lazy" /> : <span className="chg__none">בלי תמונה</span>;
  if (c.kind === "color")
    return (
      <span className="chg__color">
        <i style={{ background: v }} aria-hidden />
        <code dir="ltr">{v}</code>
      </span>
    );
  return side === "from" ? <del>{v}</del> : <ins>{v}</ins>;
}

export default function ChangeLines({ changes, max = 3 }: { changes: Change[]; max?: number }) {
  const rest = changes.length - max;
  return (
    <ul className="chg">
      {changes.slice(0, max).map((c) => (
        <li key={c.key}>
          <span className="chg__l">{c.label}</span>
          {c.kind === "order" ? (
            <span>סודר מחדש</span>
          ) : c.kind === "design" ? (
            <span>העיצוב השתנה</span>
          ) : c.kind !== "image" && !c.from ? (
            <span>
              נוסף <Val c={c} side="to" />
            </span>
          ) : c.kind !== "image" && !c.to ? (
            <span>
              נמחק <Val c={c} side="from" />
            </span>
          ) : (
            <span>
              <Val c={c} side="from" />
              <Arrow />
              <Val c={c} side="to" />
            </span>
          )}
        </li>
      ))}
      {rest > 0 && <li className="chg__more">{rest === 1 ? "ועוד שינוי אחד" : `ועוד ${rest} שינויים`}</li>}
    </ul>
  );
}
