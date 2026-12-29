"use client";
/* איך כל אלמנט נראה באתר. כל טקסט ותמונה נערכים במקום, דרך המפתח page:<עמוד>:<אלמנט>:<שדה> */
import { useState } from "react";
import Link from "next/link";
import RichText, { hasRich } from "@/panel/ui/RichText";
import { E, EImg, ERich, useEditing } from "@/panel/edit/Content";
import { videoEmbed } from "@/panel/lib/blocks";
import type { El } from "@/panel/lib/build";
import type { ListCard } from "@/panel/lib/content";
import { PANEL } from "@/panel/site/config";
import type { BlockData } from "@/panel/lib/block-data";
import type { RichDoc } from "@/panel/lib/types";

export type ElProps = { el: El; k: string; data: BlockData; h1?: boolean };
const s = (v: unknown) => (typeof v === "string" ? v : "");
type Row = Record<string, string>;
const rows = (v: unknown) => (Array.isArray(v) ? (v as Row[]) : []);

function Heading({ el, k, h1 }: ElProps) {
  const editing = useEditing();
  const d = el.data;
  const accent = s(d.accent);
  const size = s(d.size);
  const T = h1 ? "h1" : size === "s" ? "h3" : "h2";
  if (!s(d.title) && !accent && !editing) return null;
  return (
    <T className={"pb-e-h"}>
      <E k={`${k}:title`} v={s(d.title)} label="כותרת" />
      {(accent || editing) && (
        <>
          {" "}
          <E as="em" className={accent ? undefined : "is-blank"} k={`${k}:accent`} v={accent} label="החלק המודגש" />
        </>
      )}
    </T>
  );
}

const Eyebrow = ({ el, k }: ElProps) => <E as="p" className="pb-eyebrow" k={`${k}:text`} v={s(el.data.text)} label="שורה עליונה" />;

const Text = ({ el, k }: ElProps) => <E as="p" className="pb-e-text" k={`${k}:text`} v={s(el.data.text)} label="פסקה" multi />;

function Button({ el, k }: ElProps) {
  const d = el.data;
  const look = s(d.look);
  const cls = look === "line" ? "pb-e-link" : `pb-btn${look === "light" ? " pb-btn--line" : ""}`;
  const href = s(d.href) || PANEL.contact;
  const label = <E as="span" k={`${k}:label`} v={s(d.label)} label="הטקסט על הכפתור" />;
  return /^(https:|tel:|mailto:)/.test(href) ? (
    <a href={href} className={cls} {...(href.startsWith("https:") ? { target: "_blank", rel: "noopener" } : {})}>
      {label}
    </a>
  ) : (
    <Link href={href} className={cls}>
      {label}
    </Link>
  );
}

function Picture({ el, k }: ElProps) {
  const editing = useEditing();
  const d = el.data;
  const href = s(d.href);
  if (!s(d.image) && !editing) return null;
  const pic = (
    <span className="pb-e-img">
      <EImg k={`${k}:image`} v={s(d.image)} alt={s(d.alt)} label="תמונה" loading="lazy" />
    </span>
  );
  return href ? (
    <a href={href} className="pb-e-imglink">
      {pic}
    </a>
  ) : (
    pic
  );
}

function Rich({ el, k }: ElProps) {
  const doc = (el.data.body as RichDoc | null) ?? null;
  return (
    <ERich k={`${k}:body`} doc={doc} label="טקסט חופשי">
      {hasRich(doc) ? <RichText doc={doc} className="pb-rich" /> : null}
    </ERich>
  );
}

function Gallery({ el, k }: ElProps) {
  const d = el.data;
  const images = Array.isArray(d.images) ? (d.images as string[]) : [];
  const editing = useEditing();
  if (!images.length) return editing ? <p className="pb-none">הגלריה ריקה. מוסיפים תמונות בהגדרות</p> : null;
  return (
    <ul className="pb-e-gal" tabIndex={d.look === "row" ? 0 : undefined}>
      {images.map((src, i) => (
        <li key={`${src}${i}`}>
          <EImg k={`${k}:images.${i}`} v={src} label={`תמונה ${i + 1}`} loading="lazy" />
        </li>
      ))}
    </ul>
  );
}

function Video({ el, k }: ElProps) {
  const editing = useEditing();
  const [on, setOn] = useState(false);
  const d = el.data;
  const src = videoEmbed(s(d.url));
  if (!src && !editing) return null;
  const title = s(d.title) || "סרטון";
  return (
    <div className="pb-e-video">
      {on && src ? (
        <iframe src={`${src}${src.includes("?") ? "&" : "?"}autoplay=1`} title={title} allow="autoplay; fullscreen; picture-in-picture" allowFullScreen />
      ) : (
        <>
          <EImg k={`${k}:image`} v={s(d.image)} label="תמונת פתיחה" loading="lazy" />
          {src ? (
            <button type="button" onClick={() => !editing && setOn(true)} aria-label={`הפעלת הסרטון: ${title}`}>
              <svg viewBox="0 0 24 24" aria-hidden>
                <path d="M8 5.5v13l11-6.5z" fill="currentColor" />
              </svg>
            </button>
          ) : (
            <span className="pb-e-video__none">מדביקים קישור לסרטון בהגדרות</span>
          )}
        </>
      )}
    </div>
  );
}

const Quote = ({ el, k }: ElProps) => (
  <blockquote className="pb-e-quote">
    <E as="p" className="pb-e-quote__t" k={`${k}:quote`} v={s(el.data.quote)} label="ציטוט" multi />
    <Cite k={k} v={s(el.data.cite)} />
  </blockquote>
);
function Cite({ k, v }: { k: string; v: string }) {
  const editing = useEditing();
  return v || editing ? <E as="cite" k={`${k}:cite`} v={v} label="מי אמר" /> : null;
}

function List({ el, k }: ElProps) {
  const mark = s(el.data.mark) || "check";
  const T = mark === "num" ? "ol" : "ul";
  return (
    <T className={`pb-e-list pb-e-list--${mark}`}>
      {rows(el.data.rows).map((r, i) => (
        <li key={i}>
          <E as="span" k={`${k}:rows.${i}.t`} v={s(r.t)} label={`שורה ${i + 1}`} />
        </li>
      ))}
    </T>
  );
}

const Steps = ({ el, k }: ElProps) => (
  <ol className={`pb-e-steps${el.data.look === "col" ? " pb-e-steps--col" : ""}`}>
    {rows(el.data.rows).map((r, i) => (
      <li key={i}>
        <span className="pb-e-steps__n" aria-hidden>
          {i + 1}
        </span>
        <div>
          <E as="h3" className="pb-h3" k={`${k}:rows.${i}.t`} v={s(r.t)} label="שם השלב" />
          <E as="p" k={`${k}:rows.${i}.x`} v={s(r.x)} label="הסבר" multi />
        </div>
      </li>
    ))}
  </ol>
);

function Faq({ el, k }: ElProps) {
  const editing = useEditing();
  return (
    <div className="pb-e-faq">
      {rows(el.data.rows).map((r, i) => {
        const q = <E as="span" k={`${k}:rows.${i}.q`} v={s(r.q)} label="שאלה" />;
        const a = <E as="p" k={`${k}:rows.${i}.a`} v={s(r.a)} label="תשובה" multi />;
        // בעריכה הכל פתוח, כדי שאפשר יהיה לכתוב גם בתשובה
        return editing ? (
          <div key={i} className="pb-e-faq__i is-open">
            <div className="pb-e-faq__q">{q}</div>
            {a}
          </div>
        ) : (
          <details key={i} className="pb-e-faq__i">
            <summary className="pb-e-faq__q">{q}</summary>
            {a}
          </details>
        );
      })}
    </div>
  );
}

const Numbers = ({ el, k }: ElProps) => (
  <ul className="pb-e-nums">
    {rows(el.data.rows).map((r, i) => (
      <li key={i}>
        <E as="b" k={`${k}:rows.${i}.n`} v={s(r.n)} label="מספר" />
        <E as="span" k={`${k}:rows.${i}.t`} v={s(r.t)} label="מה הוא אומר" />
      </li>
    ))}
  </ul>
);

function Cards({ list, empty }: { list: ListCard[]; empty: string }) {
  const editing = useEditing();
  if (!list.length) return editing ? <p className="pb-none">{empty}</p> : null;
  return (
    <div className="pb-cards">
      {list.map((it) => {
        const T = it.href ? "a" : "div";
        return (
          <T key={it.id} {...(it.href ? { href: it.href } : {})} className="pb-card">
            {it.image && (
              <span className="pb-img">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={it.image} alt="" loading="lazy" />
              </span>
            )}
            {it.tag && <span className="pb-card__tag">{it.tag}</span>}
            <span className="pb-card__title">{it.title}</span>
            {it.text && <span className="pb-card__text">{it.text}</span>}
          </T>
        );
      })}
    </div>
  );
}

const Items = ({ el, data }: ElProps) => {
  const l = data.lists[s(el.data.type)];
  const n = Number(el.data.count) || 24;
  return <Cards list={(l?.items ?? []).slice(0, n)} empty={l ? `אין עדיין פריטים ב${l.name}` : "בוחרים רשימה בהגדרות"} />;
};

const Divider = ({ el }: ElProps) =>
  el.data.look === "dots" ? (
    <span className="pb-e-dots" aria-hidden>
      <i />
      <i />
      <i />
    </span>
  ) : (
    <hr className="pb-e-hr" />
  );

const Space = () => <div className="pb-e-space" aria-hidden />;

export const DRAW: Record<string, (p: ElProps) => React.ReactNode> = {
  heading: Heading,
  eyebrow: Eyebrow,
  text: Text,
  button: Button,
  image: Picture,
  rich: Rich,
  gallery: Gallery,
  video: Video,
  quote: Quote,
  list: List,
  steps: Steps,
  faq: Faq,
  numbers: Numbers,
  items: Items,
  divider: Divider,
  space: Space,
};
