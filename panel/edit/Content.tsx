"use client";
/*
 * הטקסטים של האתר מגיעים מהמסד דרך ההקשר הזה. <E> מציג טקסט, ו-<EImg> תמונה.
 * במצב רגיל הם לא מוסיפים לדף כלום. במצב עריכה הם מסמנים את עצמם (data-k), ורכיב העריכה
 * (EditMode) יודע ללחוץ עליהם ולערוך במקום.
 */
import { createContext, useContext } from "react";
import dynamic from "next/dynamic";
import { DEFAULTS } from "@/panel/site/fields";
import type { RichDoc } from "@/panel/lib/types";

// רק במצב עריכה. גולש רגיל לא מוריד את זה
const Add = dynamic(() => import("./Extra").then((m) => m.Add));
const Rich = dynamic(() => import("./Extra").then((m) => m.Rich));

type MenuLink = { href: string; name: string };
type Ctx = { c: Record<string, string>; editing: boolean; menu: MenuLink[] };
const ContentCtx = createContext<Ctx>({ c: DEFAULTS, editing: false, menu: [] });

export function ContentProvider({ content, editing, menu = [], children }: { content: Record<string, string>; editing: boolean; menu?: MenuLink[]; children: React.ReactNode }) {
  return <ContentCtx.Provider value={{ c: content, editing, menu }}>{children}</ContentCtx.Provider>;
}

/** עמודים של סוגי תוכן שנפתחו בפאנל, לתפריט ולתחתית האתר */
export const useMenu = () => useContext(ContentCtx).menu;

export const useEditing = () => useContext(ContentCtx).editing;

/** טקסט כללי לפי השם שלו ב-panel/site/fields.ts */
export function useText(name: string): string {
  return useContext(ContentCtx).c[name] ?? DEFAULTS[name] ?? "";
}

export type Tag = "span" | "p" | "h1" | "h2" | "h3" | "em" | "b" | "small" | "cite" | "strong" | "div" | "li" | "dd";

type EProps = {
  /** מפתח העריכה: c:hero.lead, item:5:title ... */
  k: string;
  /** הערך, לכל מפתח שאינו c: */
  v?: string;
  as?: Tag;
  className?: string;
  /** טקסט שאפשר לרדת בו שורה */
  multi?: boolean;
  label?: string;
} & Omit<React.HTMLAttributes<HTMLElement>, "children">;

export function E({ k, v, as, className, multi, label, ...rest }: EProps) {
  const { c, editing } = useContext(ContentCtx);
  const value = v ?? (k.startsWith("c:") ? (c[k.slice(2)] ?? DEFAULTS[k.slice(2)] ?? "") : "");
  const style = multi && value.includes("\n") ? { whiteSpace: "pre-line" as const } : undefined;
  if (!editing) {
    if (!as && !className && !style) return <>{value}</>;
    const T = as ?? "span";
    return (
      <T className={className} style={style} {...rest}>
        {value}
      </T>
    );
  }
  const T = as ?? "span";
  // key = הערך: כשהערך משתנה React בונה את האלמנט מחדש, ולא נתקע עם מה שהוקלד בו
  return (
    <T key={value} className={className} style={style} data-k={k} data-kind={multi ? "multi" : "text"} data-label={label} tabIndex={0} {...rest}>
      {value}
    </T>
  );
}

type ImgProps = {
  k: string;
  v?: string;
  label?: string;
  /** כמו ב-next/image: התמונה ממלאת את העטיפה שלה (לעטיפה צריך position: relative) */
  fill?: boolean;
  priority?: boolean;
} & Omit<React.ImgHTMLAttributes<HTMLImageElement>, "src">;

/** תמונה שאפשר להחליף. בא במקום <img> או <Image>. התמונות כבר מוקטנות ב-webp, ולכן אין צורך ב-next/image */
export function EImg({ k, v, label, alt = "", fill, priority, ...rest }: ImgProps) {
  const { c, editing } = useContext(ContentCtx);
  const src = v ?? (k.startsWith("c:") ? (c[k.slice(2)] ?? DEFAULTS[k.slice(2)]) : "");
  if (!src)
    return editing ? (
      <span className="pnx-noimg" role="button" data-k={k} data-kind="image" data-label={label} tabIndex={0}>
        + {label ?? "תמונה"}
      </span>
    ) : null;
  const more: React.ImgHTMLAttributes<HTMLImageElement> = {
    ...(priority ? { fetchPriority: "high" } : {}),
    ...rest,
    ...(fill ? { style: { position: "absolute", inset: 0, width: "100%", height: "100%", ...rest.style } } : {}),
  };
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={src} alt={alt} {...more} {...(editing ? { "data-k": k, "data-kind": "image", "data-label": label, tabIndex: 0 } : {})} />;
}

/** שורה חדשה בסוף רשימה (יתרון, שלב). רק במצב עריכה */
export function EAdd(p: { k: string; count: number; label: string; as?: Tag; className?: string; multi?: boolean }) {
  return useContext(ContentCtx).editing ? <Add {...p} /> : null;
}

/** תוכן חופשי: בעריכה לוחצים עליו וכותבים במקום */
export function ERich({ k, doc, label, children }: { k: string; doc: RichDoc | null; label: string; children: React.ReactNode }) {
  return useContext(ContentCtx).editing ? (
    <Rich k={k} doc={doc} label={label}>
      {children}
    </Rich>
  ) : (
    <>{children}</>
  );
}
