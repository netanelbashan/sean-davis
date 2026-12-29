/*
 * סוג תוכן: עמוד באתר שמסתעף לעמודים פנימיים (מאמרים, פרויקטים...), עם שדות שנקבעים בפאנל. has_pages = true.
 * אותה טבלה מחזיקה גם רשימות שהן חלק מעמוד קיים (שירותים, מחירון, שאלות נפוצות). להן has_pages = false, והן נערכות מתוך העמוד שהן מופיעות בו.
 * נקרא גם בדפדפן (העורך, הגדרות הסוג), ולכן אין כאן גישה למסד.
 * שדה ראשון הוא תמיד title: השם של הפריט ברשימות, בהיסטוריה ובחיפוש.
 */
export type ItemFieldKind = "text" | "multi" | "rich" | "image" | "number" | "list" | "link";

export type TypeField = {
  key: string;
  label: string;
  kind: ItemFieldKind;
  hint?: string;
  /** ברשימה: איך קוראים לשורה אחת ("יתרון", "שלב") */
  item?: string;
  /** ברשימה: כל שורה היא פסקה ולא שורה קצרה */
  long?: boolean;
  /** בטקסט קצר: מציע את הערכים שכבר קיימים בפריטים אחרים */
  suggest?: boolean;
};

export type ContentType = {
  id: number;
  slug: string;
  name: string;
  singular: string;
  icon: string;
  fields: TypeField[];
  /** לכל פריט יש עמוד משלו באתר, בכתובת /<slug>/<slug של הפריט> */
  has_pages: boolean;
  sort?: number;
};

export type ItemData = Record<string, unknown>;
export type Item = { id: number; type_id: number; slug: string; data: ItemData; published: boolean; sort?: number; updated_at?: string };

export const FIELD_KINDS: Record<ItemFieldKind, { name: string; hint: string; max: number }> = {
  text: { name: "טקסט קצר", hint: "שורה אחת: שם, תיאור קצר, תגית", max: 200 },
  multi: { name: "טקסט ארוך", hint: "כמה שורות: פסקה, הסבר", max: 2000 },
  rich: { name: "תוכן עשיר", hint: "כמו מאמר: כותרות, רשימות ותמונות", max: 0 },
  image: { name: "תמונה", hint: "מספריית התמונות", max: 0 },
  number: { name: "מחיר או מספר", hint: "מספר שלם", max: 0 },
  list: { name: "רשימה", hint: "שורה אחרי שורה: יתרונות, שלבים, מה כלול", max: 600 },
  link: { name: "קישור", hint: "/עמוד באתר או https://...", max: 300 },
};

/** האייקונים שאפשר לבחור לסוג תוכן. הציור עצמו ב-panel/ui/icons.tsx */
export const TYPE_ICONS = ["doc", "book", "tag", "star", "image", "users", "calendar", "heart", "box"] as const;

export const TYPE_SLUG_RE = /^[a-z][a-z0-9-]{1,30}$/;
export const FIELD_KEY_RE = /^[a-z][a-zA-Z0-9]{0,30}$/;
/** כתובות שסוג תוכן לא יכול לקחת: עמודי האתר והפאנל */
export const RESERVED_TYPE_SLUGS = new Set(["new", "settings", "admin", "api", "media", "img", "fonts", "pages", "texts", "inquiries", "notes", "history", "users", "claude", "content"]);

export const titleOf = (i: { data: ItemData }) => (typeof i.data.title === "string" ? i.data.title : "") || "בלי שם";
export const str = (v: unknown) => (typeof v === "string" ? v : "");
export const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : 0);
export const lines = (v: unknown) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : []);

/** הערך ההתחלתי של שדה בפריט חדש */
export function emptyValue(kind: ItemFieldKind): unknown {
  if (kind === "list") return [];
  if (kind === "number") return 0;
  if (kind === "rich") return null;
  return "";
}

/** התמונה הראשונה של הפריט, לרשימות ולכרטיסים */
export function imageOf(type: ContentType, item: { data: ItemData }) {
  const f = type.fields.find((x) => x.kind === "image");
  return f ? str(item.data[f.key]) : "";
}

/** שורת המשנה ברשימה: שני הטקסטים הקצרים הראשונים, ומחיר אם יש */
export function subOf(type: ContentType, item: { data: ItemData }) {
  const parts: string[] = [];
  for (const f of type.fields.slice(1)) {
    if (parts.length >= 2) break;
    if (f.kind === "text" && str(item.data[f.key])) parts.push(str(item.data[f.key]));
    if (f.kind === "number" && num(item.data[f.key])) parts.push(`${num(item.data[f.key]).toLocaleString("he-IL")} ₪`);
  }
  return parts.join(" · ");
}

export const itemPath = (type: Pick<ContentType, "slug" | "has_pages">, item: { slug: string }) => (type.has_pages && item.slug ? `/${type.slug}/${item.slug}` : "");

/* ---------- פריט ככרטיס, לאזור "רשימה" בעמוד ---------- */

export type ListCard = { id: number; title: string; tag: string; text: string; image: string; href: string };
export type ListData = { name: string; items: ListCard[] };

/** מספר להצגה. שדה שכתוב בשם שלו "מחיר", "החל" או ₪ מוצג כמחיר */
export const showNumber = (f: TypeField, n: number) => (n ? n.toLocaleString("he-IL") + (/מחיר|החל|₪/.test(f.label) ? " ₪" : "") : "");

/** התמונה הראשונה, טקסט קצר או מספר מעל השם, וטקסט ארוך מתחת */
export function cardOf(t: ContentType, i: Item): ListCard {
  const rest = t.fields.slice(1);
  const n = rest.find((f) => f.kind === "number");
  const tag = rest.find((f) => f.kind === "text" && str(i.data[f.key]));
  const text = rest.find((f) => f.kind === "multi" && str(i.data[f.key]));
  const list = rest.find((f) => f.kind === "list");
  const number = n ? showNumber(n, num(i.data[n.key])) : "";
  return {
    id: i.id,
    title: titleOf(i),
    tag: tag ? str(i.data[tag.key]) : number,
    text: text ? str(i.data[text.key]) : tag && number ? number : list ? lines(i.data[list.key]).slice(0, 3).join(" · ") : "",
    image: imageOf(t, i),
    href: itemPath(t, i),
  };
}
