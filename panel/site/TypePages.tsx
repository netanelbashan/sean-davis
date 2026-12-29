/*
 * העמודים של סוג תוכן (מאמרים, סדנאות...): עמוד עם כל הפריטים, ועמוד פנימי לכל פריט.
 * מה שמופיע נקבע לפי השדות של הסוג, לפי הסדר שלהם. העיצוב ב-site.css.
 */
import Link from "next/link";
import RichText, { hasRich } from "@/panel/ui/RichText";
import { E, EAdd, EImg, ERich } from "@/panel/edit/Content";
import { imageOf, itemPath, lines, num, showNumber, str, titleOf, type ContentType, type Item } from "@/panel/lib/content";
import type { RichDoc } from "@/panel/lib/types";
import { Main } from "@/panel/site/Frame";
import "./site.css";

/** השדות שיש להם תפקיד קבוע: טקסט ארוך ראשון הוא הפתיח, תמונה ראשונה היא הראשית */
export const leadField = (t: ContentType) => t.fields.find((f) => f.kind === "multi");
const imageField = (t: ContentType) => t.fields.find((f) => f.kind === "image");
const tagField = (t: ContentType) => t.fields.slice(1).find((f) => f.kind === "text");

export function TypeList({ type, items }: { type: ContentType; items: Item[] }) {
  const lead = leadField(type);
  const tag = tagField(type);
  const img = imageField(type);
  return (
    <Main className="pb pb-list">
      <h1 className="pb-h1">{type.name}</h1>
      {items.length === 0 ? (
        <p className="pb-note">עוד אין כאן {type.name}. מוסיפים אותם מהפאנל.</p>
      ) : (
        <div className="pb-cards">
          {items.map((i) => (
            <Link key={i.id} href={itemPath(type, i)} className="pb-card">
              {img && imageOf(type, i) && (
                <span className="pb-img">
                  <EImg k={`item:${i.id}:${img.key}`} v={imageOf(type, i)} alt="" loading="lazy" />
                </span>
              )}
              {(!i.published || (tag && str(i.data[tag.key]))) && (
                <span className="pb-card__tag">
                  {!i.published && <b>טיוטה </b>}
                  {tag && str(i.data[tag.key]) && <E k={`item:${i.id}:${tag.key}`} v={str(i.data[tag.key])} />}
                </span>
              )}
              <E as="span" className="pb-card__title" k={`item:${i.id}:title`} v={titleOf(i)} />
              {lead && str(i.data[lead.key]) && <E as="span" className="pb-card__text" k={`item:${i.id}:${lead.key}`} v={str(i.data[lead.key])} />}
            </Link>
          ))}
        </div>
      )}
    </Main>
  );
}

export function TypeItem({ type, item, next, editing }: { type: ContentType; item: Item; next?: Item; editing: boolean }) {
  const lead = leadField(type);
  const img = imageField(type);
  const image = imageOf(type, item);
  const rest = type.fields.slice(1);
  // בעריכה רואים גם שדות ריקים, כדי שיהיה איפה לכתוב
  const facts = rest.filter((f) => (f.kind === "text" && (editing || str(item.data[f.key]))) || (f.kind === "number" && (editing || num(item.data[f.key]))));
  const parts = rest.filter((f) => {
    const v = item.data[f.key];
    if (f === lead || f === img) return false;
    if (editing) return f.kind !== "text" && f.kind !== "number";
    if (f.kind === "rich") return hasRich(v as RichDoc | null);
    if (f.kind === "list") return lines(v).length > 0;
    return (f.kind === "multi" || f.kind === "image" || f.kind === "link") && !!str(v);
  });
  const k = (key: string) => `item:${item.id}:${key}`;

  return (
    <Main className="pb pb-item">
      <section className={`pb-hero${image || (img && editing) ? "" : " pb-hero--plain"}`}>
        <div className="pb-hero__text">
          <Link href={`/${type.slug}`} className="pb-back">
            <span dir="ltr" aria-hidden>
              ←
            </span>{" "}
            {type.name}
          </Link>
          {!item.published && <p className="pb-draft">טיוטה: רק מי שמחובר לפאנל רואה את העמוד הזה</p>}
          <E as="h1" className="pb-h1" k={k("title")} v={titleOf(item)} label={type.fields[0]?.label} />
          {lead && (editing || str(item.data[lead.key])) && <E as="p" className="pb-lead" k={k(lead.key)} v={str(item.data[lead.key])} multi label={lead.label} />}
          {facts.length > 0 && (
            <dl className="pb-facts">
              {facts.map((f) => (
                <div key={f.key}>
                  <dt>{f.label}</dt>
                  <E as="dd" k={k(f.key)} v={f.kind === "number" ? showNumber(f, num(item.data[f.key])) : str(item.data[f.key])} label={f.label} />
                </div>
              ))}
            </dl>
          )}
        </div>
        {img && (image || editing) && (
          <div className="pb-img">
            <EImg k={k(img.key)} v={image} label={img.label} alt={titleOf(item)} fetchPriority="high" />
          </div>
        )}
      </section>

      {parts.length > 0 && (
        <section className="pb-text">
          {parts.map((f) => {
            const v = item.data[f.key];
            if (f.kind === "rich")
              return (
                <ERich key={f.key} k={k(f.key)} doc={(v as RichDoc | null) ?? null} label={f.label}>
                  {hasRich(v as RichDoc | null) ? <RichText doc={v as RichDoc} className="pb-rich" /> : null}
                </ERich>
              );
            if (f.kind === "image")
              return (
                <div key={f.key} className="pb-img">
                  <EImg k={k(f.key)} v={str(v)} alt={f.label} label={f.label} loading="lazy" />
                </div>
              );
            if (f.kind === "link")
              return editing ? (
                <p key={f.key} className="pb-lead">
                  {f.label}: <E k={k(f.key)} v={str(v)} label="קישור" />
                </p>
              ) : (
                <a key={f.key} className="pb-btn" href={str(v)} {...(str(v).startsWith("https://") ? { target: "_blank", rel: "noopener noreferrer" } : {})}>
                  {f.label}
                </a>
              );
            return (
              <div key={f.key}>
                <h2 className="pb-h3">{f.label}</h2>
                {f.kind === "list" ? (
                  <div className="pb-rich">
                    <ul>
                      {lines(v).map((x, n) => (
                        <E as="li" key={n} k={k(`${f.key}.${n}`)} v={x} label={f.item || f.label} />
                      ))}
                    </ul>
                    <EAdd k={k(f.key)} count={lines(v).length} label={f.item || "שורה"} as="div" />
                  </div>
                ) : (
                  <E as="p" className="pb-lead" k={k(f.key)} v={str(v)} multi label={f.label} />
                )}
              </div>
            );
          })}
        </section>
      )}

      {next && (
        <Link href={itemPath(type, next)} className="pb-next">
          <span>More in {type.name}</span>
          <b>{titleOf(next)}</b>
        </Link>
      )}
    </Main>
  );
}
