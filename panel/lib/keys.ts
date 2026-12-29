/*
 * מפתח עריכה מזהה כל טקסט ותמונה באתר. נקרא גם בדפדפן (תוויות במצב עריכה), ולכן בלי מסד.
 *   c:hero.lead              טקסט כללי (panel/site/fields.ts)
 *   item:5:title             שדה של פריט מסוג תוכן (מאמר, שירות, שורה במחירון). ברשימה: steps.2
 *   page:3:title             כותרת של עמוד
 *   page:3:b8f2:title        שדה באלמנט של עמוד. גם images.1 ו-rows.2.q. עמוד 0 הוא דף הבית
 */
import { FIELDS, type FieldKind } from "@/panel/site/fields";
import { ELEMENTS } from "@/panel/lib/blocks";

export type KeyKind = FieldKind;
export type ParsedKey =
  | { t: "c"; name: string }
  | { t: "item"; id: number; field: string; index?: number }
  | { t: "page"; id: number; block?: string; field: string; index?: number; sub?: string };

export function parseKey(key: string): ParsedKey | null {
  if (key.startsWith("c:")) {
    const name = key.slice(2);
    return FIELDS[name] ? { t: "c", name } : null;
  }
  const m = key.match(/^item:(\d+):([a-zA-Z][a-zA-Z0-9]*)(?:\.(\d+))?$/);
  if (m) return { t: "item", id: Number(m[1]), field: m[2], index: m[3] ? Number(m[3]) : undefined };
  const p = key.match(/^page:(\d+):(?:([a-z0-9]{4,14}):)?([a-zA-Z]+)(?:\.(\d+)(?:\.([a-z]+))?)?$/);
  if (p) return { t: "page", id: Number(p[1]), block: p[2], field: p[3], index: p[4] ? Number(p[4]) : undefined, sub: p[5] };
  return null;
}

/** מה השדה, איזה סוג, ומה האורך המותר. null = מפתח לא חוקי */
export function keySpec(key: string): { label: string; kind: KeyKind; max: number; section: string } | null {
  const k = parseKey(key);
  if (!k) return null;
  if (k.t === "c") {
    const f = FIELDS[k.name];
    return { label: f.label, kind: f.kind, max: f.max, section: f.section };
  }
  // השדה המדויק של פריט נקבע לפי הסוג שלו, בצד השרת (panel/lib/edit.ts)
  if (k.t === "item") return { label: "שדה", kind: "text", max: 2000, section: "תוכן" };
  if (k.t === "page") {
    if (!k.block) return k.field === "title" ? { label: "כותרת העמוד", kind: "text", max: 80, section: "עמוד" } : null;
    return { label: "שדה באלמנט", kind: "text", max: 2000, section: "עמוד" }; // הסוג המדויק נקבע לפי האלמנט, בצד השרת
  }
  return null;
}

/** שדה באלמנט: איך קוראים לו, מה הסוג ומה האורך. sub: תא בשורה (שאלה, תשובה) */
export function elFieldSpec(type: string, field: string, sub?: string) {
  const e = ELEMENTS[type];
  const f = e?.fields[field];
  if (!f) return null;
  if (f.kind !== "rows") return { block: e.name, ...f };
  const c = sub ? f.cols?.[sub] : undefined;
  return c ? { block: e.name, ...f, ...c } : null;
}
