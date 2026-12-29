/*
 * מה אפשר לבנות בעורך: האלמנטים, אפשרויות העיצוב, האזורים המוכנים והתבניות לעמוד חדש.
 * כל אפשרות עיצוב היא בחירה ממערכת העיצוב (צבע, גודל, רווח) ולא ערך חופשי, ולכן עמוד חדש תמיד נראה כמו האתר.
 * מה ששייך רק לאתר הזה (אזורים של דף הבית, אלמנט מיוחד, טקסטים לדוגמה) כתוב ב-panel/site/build.ts.
 * איך כל אלמנט נראה: panel/blocks. מה כל בחירת עיצוב עושה, ובאיזה מסך: panel/lib/block-css.ts.
 */
import { SECTION, newId, type Block, type Col, type El, type Style } from "@/panel/lib/build";
import { PANEL } from "@/panel/site/config";
import { IMAGE_RE as IMAGE } from "@/panel/lib/safe";
import { HOME, SAMPLE, SITE_ELEMENTS, SITE_SECTIONS } from "@/panel/site/build";

export { ANCHOR_RE, IMAGE_RE, LINK_RE, SLUG_RE } from "@/panel/lib/safe";

export type FieldKind = "text" | "multi" | "image" | "link" | "images" | "rich" | "toggle" | "type" | "rows" | "choice" | "video";
/** [ערך, שם, אייקון] */
export type Option = [string, string, string?];
export type FieldSpec = {
  label: string;
  kind: FieldKind;
  max?: number;
  hint?: string;
  options?: Option[];
  /** ברשימת שורות: איך קוראים לשורה אחת, ומה יש בה */
  item?: string;
  cols?: Record<string, { label: string; kind: "text" | "multi"; max: number }>;
  /** מופיע בלשונית העיצוב ולא בתוכן */
  look?: true;
  resp?: true;
  num?: Num;
};
/** מידה מדויקת לצד הבחירות המוכנות. resp: יכול להיות שונה בטאבלט ובנייד */
export type Num = { unit: "px" | "%"; min: number; max: number };
export type ElementSpec = { name: string; icon: string; group: string; hint: string; fields: Record<string, FieldSpec>; style: string[]; sample: Record<string, unknown> };

const text = (label: string, max = 120, hint?: string): FieldSpec => ({ label, kind: "text", max, hint });
const multi = (label: string, max = 1500): FieldSpec => ({ label, kind: "multi", max });
const choice = (label: string, options: Option[], more: { resp?: true; num?: Num } = {}): FieldSpec => ({ label, kind: "choice", options, look: true, ...more });
const px = (min: number, max: number): { resp: true; num: Num } => ({ resp: true, num: { unit: "px", min, max } });
const RESP = { resp: true } as const;
const image = (label = "תמונה"): FieldSpec => ({ label, kind: "image" });
const link = (label = "לאן מוביל"): FieldSpec => ({ label, kind: "link" });

const CORE: Record<string, ElementSpec> = {
  heading: {
    name: "כותרת",
    icon: "heading",
    group: "בסיס",
    hint: "כותרת, עם חלק מודגש",
    fields: {
      title: text("כותרת", 120),
      accent: text("החלק המודגש", 80, "בצבע המותג"),
      size: choice("גודל", [["s", "קטן"], ["m", "בינוני"], ["", "גדול"], ["xl", "ענק"]], px(16, 220)),
      line: choice("החלק המודגש", [["", "באותה שורה"], ["1", "בשורה חדשה"]], RESP),
    },
    style: ["align", "color", "gap"],
    sample: { title: "כותרת", accent: "", size: "", line: "" },
  },
  eyebrow: { name: "שורה עליונה", icon: "eyebrow", group: "בסיס", hint: "שורה קטנה מעל הכותרת", fields: { text: text("טקסט", 80) }, style: ["align", "color", "gap"], sample: { text: "שורה קטנה מעל" } },
  text: {
    name: "פסקה",
    icon: "text",
    group: "בסיס",
    hint: "פסקה אחת",
    fields: { text: multi("טקסט", 2000), size: choice("גודל", [["s", "קטן"], ["", "רגיל"], ["l", "גדול"]], px(13, 60)) },
    style: ["align", "color", "gap"],
    sample: { text: "פסקה שמספרת את הסיפור. לוחצים עליה וכותבים.", size: "" },
  },
  button: {
    name: "כפתור",
    icon: "button",
    group: "בסיס",
    hint: "לעמוד, לטופס, לוואטסאפ או לטלפון",
    fields: {
      label: text("הטקסט על הכפתור", 40),
      href: link(),
      look: choice("מראה", [["", "מלא"], ["light", "מסגרת"], ["line", "קישור"]]),
      size: choice("גודל", [["s", "קטן"], ["", "רגיל"], ["wide", "לכל הרוחב"]], RESP),
    },
    style: ["align", "gap"],
    sample: { label: SAMPLE.button, href: PANEL.contact, look: "", size: "" },
  },
  image: {
    name: "תמונה",
    icon: "image",
    group: "בסיס",
    hint: "תמונה אחת",
    fields: {
      image: image(),
      alt: text("מה רואים בתמונה", 160, "לגוגל ולנגישות"),
      href: link("קישור, אם צריך"),
      shape: choice("צורה", [["", "כמו שהיא"], ["wide", "לרוחב"], ["square", "ריבוע"], ["tall", "לגובה"], ["arch", "קשת"], ["circle", "עיגול"]], RESP),
      size: choice("רוחב", [["s", "קטן"], ["m", "בינוני"], ["", "מלא"]], { resp: true, num: { unit: "%", min: 10, max: 100 } }),
    },
    style: ["align", "gap"],
    sample: { image: SAMPLE.images[0] ?? "", alt: "", href: "", shape: "tall", size: "" },
  },
  rich: {
    name: "טקסט חופשי",
    icon: "rich",
    group: "בסיס",
    hint: "כמו מאמר: כותרות, רשימות ותמונות",
    fields: { body: { label: "תוכן", kind: "rich" } },
    style: ["gap"],
    sample: { body: { type: "doc", content: [{ type: "paragraph", content: [{ type: "text", text: "כאן כותבים כמו במאמר. לוחצים, ונפתח סרגל עם כותרות, רשימות וקישורים." }] }] } },
  },
  gallery: {
    name: "גלריה",
    icon: "gallery",
    group: "תמונה ווידאו",
    hint: "כמה תמונות יחד",
    fields: {
      images: { label: "תמונות", kind: "images" },
      look: choice("סידור", [["", "רשת"], ["row", "שורה שגוללים"]], RESP),
      per: choice("כמה בשורה", [["1", "1"], ["2", "2"], ["", "3"], ["4", "4"], ["5", "5"]], RESP),
      shape: choice("צורה", [["", "לגובה"], ["square", "ריבוע"], ["wide", "לרוחב"]], RESP),
    },
    style: ["gap"],
    sample: { images: SAMPLE.images, look: "", per: "", shape: "" },
  },
  video: {
    name: "סרטון",
    icon: "video",
    group: "תמונה ווידאו",
    hint: "מיוטיוב או מוימאו",
    fields: { url: { label: "קישור לסרטון", kind: "video", max: 200, hint: "מיוטיוב או מוימאו" }, title: text("שם הסרטון", 100, "לנגישות"), image: image("תמונת פתיחה") },
    style: ["gap"],
    sample: { url: "", title: "", image: "" },
  },
  quote: {
    name: "ציטוט",
    icon: "quote",
    group: "תוכן",
    hint: "משפט אחד גדול",
    fields: { quote: multi("ציטוט", 300), cite: text("מי אמר", 60) },
    style: ["align", "color", "gap"],
    sample: { quote: "משפט אחד שכדאי לזכור.", cite: "" },
  },
  list: {
    name: "רשימה",
    icon: "list",
    group: "תוכן",
    hint: "שורות קצרות עם סימון",
    fields: {
      rows: { label: "שורות", kind: "rows", item: "שורה", cols: { t: { label: "טקסט", kind: "text", max: 200 } } },
      mark: choice("סימון", [["", "וי"], ["dot", "נקודה"], ["num", "מספר"]]),
    },
    style: ["color", "gap"],
    sample: { rows: [{ t: "דבר ראשון שמקבלים" }, { t: "דבר שני" }, { t: "ודבר שלישי" }], mark: "" },
  },
  steps: {
    name: "שלבים",
    icon: "steps",
    group: "תוכן",
    hint: "תהליך, אחד אחרי השני",
    fields: {
      rows: { label: "שלבים", kind: "rows", item: "שלב", cols: { t: { label: "שם השלב", kind: "text", max: 80 }, x: { label: "הסבר", kind: "multi", max: 300 } } },
      look: choice("סידור", [["", "זה ליד זה"], ["col", "זה מתחת לזה"]]),
    },
    style: ["gap"],
    sample: { rows: [{ t: "שלב ראשון", x: "מה קורה בו, במשפט אחד." }, { t: "שלב שני", x: "מה קורה בו, במשפט אחד." }, { t: "שלב שלישי", x: "מה קורה בו, במשפט אחד." }], look: "" },
  },
  faq: {
    name: "שאלות ותשובות",
    icon: "faq",
    group: "תוכן",
    hint: "לוחצים על שאלה והתשובה נפתחת",
    fields: { rows: { label: "שאלות", kind: "rows", item: "שאלה", cols: { q: { label: "שאלה", kind: "text", max: 160 }, a: { label: "תשובה", kind: "multi", max: 900 } } } },
    style: ["gap"],
    sample: { rows: [{ q: "כאן כותבים שאלה שחוזרת הרבה?", a: "וכאן את התשובה, בשתיים-שלוש שורות." }, { q: "ועוד שאלה?", a: "ועוד תשובה." }] },
  },
  numbers: {
    name: "מספרים",
    icon: "numbers",
    group: "תוכן",
    hint: "מספר גדול ומה הוא אומר",
    fields: { rows: { label: "מספרים", kind: "rows", item: "מספר", cols: { n: { label: "מספר", kind: "text", max: 12 }, t: { label: "מה הוא אומר", kind: "text", max: 60 } } } },
    style: ["color", "gap"],
    sample: { rows: [{ n: "1", t: "כאן כותבים מה המספר אומר" }, { n: "2", t: "ומספר אמיתי של העסק" }, { n: "3", t: "ועוד אחד" }] },
  },
  items: {
    name: "רשימה מהפאנל",
    icon: "list",
    group: "מהאתר",
    hint: "מאמרים, שירותים, מחירון, או כל סוג תוכן",
    fields: { type: { label: "מאיזו רשימה", kind: "type" }, count: choice("כמה", [["3", "3"], ["6", "6"], ["", "הכל"]]) },
    style: ["gap"],
    sample: { type: "", count: "3" },
  },
  divider: { name: "קו מפריד", icon: "divider", group: "רווחים", hint: "קו דק", fields: { look: choice("מראה", [["", "קו"], ["dots", "נקודות"]]) }, style: ["align", "gap"], sample: { look: "" } },
  space: { name: "רווח", icon: "space", group: "רווחים", hint: "מקום ריק", fields: { size: choice("גובה", [["s", "קטן"], ["", "בינוני"], ["l", "גדול"]], px(4, 400)) }, style: [], sample: { size: "" } },
};

/** האלמנטים של הפאנל, ואחריהם מה שנוסף באתר הזה */
export const ELEMENTS: Record<string, ElementSpec> = { ...CORE, ...SITE_ELEMENTS };

/* ---------- אפשרויות העיצוב של כל שכבה ---------- */

export type StyleSpec = { label: string; kind: "choice" | "image" | "toggle" | "swatch" | "anchor" | "screens"; options?: Option[]; tab: "look" | "more"; hint?: string; when?: [string, string]; resp?: true; num?: Num };

export const EL_STYLE: Record<string, StyleSpec> = {
  align: { label: "יישור", kind: "choice", tab: "look", resp: true, options: [["", "ימין", "alignStart"], ["c", "אמצע", "alignCenter"], ["e", "שמאל", "alignEnd"]] },
  color: { label: "צבע", kind: "swatch", tab: "look", options: [["", "רגיל"], ["dark", "כהה", "--p-dark"], ["brand", "צבע המותג", "--p-brand"], ["light", "לבן", "--p-light"]] },
  gap: { label: "רווח מעל", kind: "choice", tab: "look", ...px(0, 300), options: [["0", "בלי"], ["s", "קטן"], ["", "רגיל"], ["l", "גדול"], ["xl", "ענק"]] },
  join: { label: "ליד האלמנט הקודם", kind: "toggle", tab: "more", hint: "שני כפתורים באותה שורה, למשל" },
  on: { label: "באילו מסכים רואים", kind: "screens", tab: "more" },
};

export const COL_STYLE: Record<string, StyleSpec> = {
  card: { label: "כרטיס", kind: "swatch", tab: "look", options: [["", "בלי"], ["card", "לבן", "--p-card"], ["soft", "גוון רך", "--p-soft"], ["tint", "גוון של המותג", "--p-tint"], ["brand", "צבע המותג", "--p-brand"], ["dark", "כהה", "--p-dark"]] },
  pad: { label: "ריווח פנימי", kind: "choice", tab: "look", ...px(0, 200), options: [["0", "בלי"], ["", "רגיל"], ["l", "גדול"]], when: ["card", "*"] },
  valign: { label: "גובה התוכן", kind: "choice", tab: "look", resp: true, options: [["", "כמו האזור"], ["t", "למעלה", "top"], ["m", "אמצע", "middle"], ["b", "למטה", "bottom"]] },
  align: { label: "יישור", kind: "choice", tab: "look", resp: true, options: [["", "ימין", "alignStart"], ["c", "אמצע", "alignCenter"]] },
  on: EL_STYLE.on,
};

export const SEC_STYLE: Record<string, StyleSpec> = {
  bg: { label: "רקע", kind: "swatch", tab: "look", options: [["", "הרקע של האתר", "--p-paper"], ["card", "לבן", "--p-card"], ["soft", "גוון רך", "--p-soft"], ["tint", "גוון של המותג", "--p-tint"], ["brand", "צבע המותג", "--p-brand"], ["dark", "כהה", "--p-dark"]] },
  photo: { label: "תמונת רקע", kind: "image", tab: "look" },
  veil: { label: "שכבה מעל התמונה", kind: "choice", tab: "look", options: [["", "כהה"], ["light", "בהירה"], ["0", "בלי"]], when: ["photo", "*"] },
  height: { label: "גובה", kind: "choice", tab: "look", resp: true, options: [["", "לפי התוכן"], ["half", "חצי מסך"], ["full", "מסך מלא"]] },
  pad: { label: "רווח למעלה ולמטה", kind: "choice", tab: "look", ...px(0, 400), options: [["0", "בלי"], ["s", "קטן"], ["", "רגיל"], ["l", "גדול"]] },
  width: { label: "רוחב", kind: "choice", tab: "look", resp: true, options: [["narrow", "צר"], ["", "רגיל"], ["bleed", "עד הקצה"]] },
  valign: { label: "גובה התוכן", kind: "choice", tab: "look", resp: true, options: [["t", "למעלה", "top"], ["", "אמצע", "middle"], ["b", "למטה", "bottom"]] },
  gap: { label: "רווח בין הטורים", kind: "choice", tab: "look", ...px(0, 200), options: [["s", "קטן"], ["", "רגיל"], ["l", "גדול"]] },
  flow: { label: "סדר הטורים", kind: "choice", tab: "look", resp: true, options: [["", "רגיל"], ["rev", "הפוך"]], hint: "שימושי בנייד: התמונה לפני הטקסט, או אחריו" },
  on: EL_STYLE.on,
  anchor: { label: "שם לקישור", kind: "anchor", tab: "more", hint: "באנגלית. אחר כך כפתור עם #השם מגיע ישר לכאן" },
};

/* ---------- אזורים מוכנים ---------- */

const el = (type: string, data: Record<string, unknown> = {}, style?: Style): El => ({ id: newId(), type, data: { ...structuredClone(ELEMENTS[type].sample), ...data }, ...(style ? { style } : {}) });
const col = (w: number, els: El[], style?: Style): Col => ({ id: newId(), w, els, ...(style ? { style } : {}) });
const sec = (name: string, cols: Col[], style?: Style, tab?: Style): Block => ({ id: newId(), type: SECTION, name, cols, ...(style ? { style } : {}), ...(tab ? { tab } : {}) });

const head = (eyebrow: string, title: string) => [el("eyebrow", { text: eyebrow }), el("heading", { title })];
const cloned = (b: Block): Block => ({ ...b, id: newId() });
/** הכלים שמהם בונים אזור מוכן ב-panel/site/build.ts */
export type Tools = { sec: typeof sec; col: typeof col; el: typeof el };
const card = (img: string, title: string) => col(4, [el("image", { image: img, shape: "square" }), el("heading", { title, size: "s" }), el("text", { text: "משפט או שניים.", size: "s" }, { gap: "s" })]);
const pic = (i: number) => SAMPLE.images[i % (SAMPLE.images.length || 1)] ?? "";

const SECTIONS: Record<string, { name: string; group: string; make: () => Block }> = {
  hero: {
    name: "פתיח עם תמונה",
    group: "פתיחה",
    make: () =>
      sec("פתיח", [col(7, [el("eyebrow"), el("heading", { title: "כותרת העמוד", size: "xl" }), el("text", { text: "שתיים-שלוש שורות שמסבירות על מה העמוד, ולמה כדאי להמשיך לקרוא." }), el("button", {}, { gap: "l" })]), col(5, [el("image", { image: pic(0), shape: "tall" })])], { height: "full" }),
  },
  heroPhoto: {
    name: "פתיח על תמונה",
    group: "פתיחה",
    make: () => sec("פתיח", [col(8, [el("heading", { title: "כותרת על תמונה", size: "xl" }), el("text", { text: "משפט אחד שמסביר על מה העמוד.", size: "l" }), el("button", {}, { gap: "l" })])], { height: "full", ...(pic(0) ? { photo: pic(0) } : { bg: "dark" }), valign: "b" }),
  },
  heroText: {
    name: "פתיח בלי תמונה",
    group: "פתיחה",
    make: () => sec("פתיח", [col(12, [el("eyebrow"), el("heading", { title: "כותרת גדולה ונקייה", size: "xl" }), el("text", { text: "משפט אחד שמסביר על מה העמוד.", size: "l" })])], { height: "half", valign: "b" }),
  },
  textImage: {
    name: "טקסט ותמונה",
    group: "תוכן",
    make: () => sec("טקסט ותמונה", [col(6, [...head("כותרת קטנה", "משהו שחשוב לספר"), el("text")]), col(6, [el("image", { image: pic(1), shape: "tall" })])], { gap: "l" }),
  },
  imageText: {
    name: "תמונה וטקסט",
    group: "תוכן",
    make: () => sec("תמונה וטקסט", [col(6, [el("image", { image: pic(2), shape: "square" })]), col(6, [...head("כותרת קטנה", "הצד השני של הסיפור"), el("text"), el("button", { look: "line" }, { gap: "l" })])], { gap: "l" }, { flow: "rev" }),
  },
  cards: {
    name: "שלושה כרטיסים",
    group: "תוכן",
    make: () => sec("כרטיסים", [col(12, [el("heading", { title: "שלושה דברים שכדאי לדעת" })]), card(pic(0), "דבר ראשון"), card(pic(1), "דבר שני"), card(pic(2), "דבר שלישי")], { valign: "t" }),
  },
  steps: { name: "שלבים", group: "תוכן", make: () => sec("שלבים", [col(12, [...head("איך זה עובד", "שלושה שלבים"), el("steps", {}, { gap: "l" })])], { bg: "soft" }) },
  article: { name: "טקסט חופשי", group: "תוכן", make: () => sec("טקסט", [col(12, [el("rich")])], { width: "narrow" }) },
  list: { name: "מה מקבלים", group: "תוכן", make: () => sec("מה מקבלים", [col(5, [el("heading", { title: "מה מקבלים?" })]), col(7, [el("list")], { card: "card", pad: "l" })], { bg: "tint" }) },
  faq: { name: "שאלות ותשובות", group: "תוכן", make: () => sec("שאלות ותשובות", [col(4, [el("heading", { title: "שאלות ותשובות" })]), col(8, [el("faq")])], { valign: "t" }) },
  quote: { name: "ציטוט", group: "אמון", make: () => sec("ציטוט", [col(12, [el("quote", {}, { align: "c" })])]) },
  numbers: { name: "מספרים", group: "אמון", make: () => sec("מספרים", [col(12, [el("numbers")])], { bg: "dark" }) },
  gallery: { name: "גלריה", group: "תמונות", make: () => sec("גלריה", [col(12, [el("heading", { title: "גלריה" }), el("gallery", {}, { gap: "l" })])]) },
  video: { name: "סרטון", group: "תמונות", make: () => sec("סרטון", [col(12, [el("heading", { title: "כותרת לסרטון" }, { align: "c" }), el("video", {}, { gap: "l" })])], { width: "narrow" }) },
  items: { name: "רשימה מהפאנל", group: "מהאתר", make: () => sec("רשימה", [col(12, [el("heading", { title: "כותרת של הרשימה" }), el("items", {}, { gap: "l" })])]) },
  cta: {
    name: "קריאה לפעולה",
    group: "סיום",
    make: () => sec("קריאה לפעולה", [col(12, [el("heading", { title: "רוצים לשמוע עוד?" }, { align: "c" }), el("text", { text: "כתבו לנו, ונחזור אליכם." }, { align: "c" }), el("button", {}, { align: "c", gap: "l" })])], { bg: "tint" }),
  },
};
export const PRESETS: typeof SECTIONS = { ...SECTIONS, ...Object.fromEntries(Object.entries(SITE_SECTIONS).map(([k, s]) => [k, { ...s, make: () => cloned(s.make({ sec, col, el })) }])) };

/** תבניות לעמוד חדש: סדר אזורים מוכן */
export const PAGE_TEMPLATES: Record<string, { name: string; hint: string; blocks: string[] }> = {
  story: { name: "עמוד תוכן", hint: "פתיח, טקסט ותמונה, ציטוט וקריאה לפעולה", blocks: ["hero", "textImage", "quote", "cta"] },
  article: { name: "מאמר", hint: "פתיח וטקסט חופשי ארוך", blocks: ["heroText", "article", "cta"] },
  gallery: { name: "גלריה", hint: "פתיח, תמונות וקריאה לפעולה", blocks: ["hero", "gallery", "cta"] },
  empty: { name: "עמוד ריק", hint: "מתחילים מאפס וגוררים אזורים", blocks: [] },
};

/** האזורים של תבנית, כשכותרת הפתיח היא שם העמוד */
export function templateBlocks(template: string, title: string): Block[] {
  const blocks = (PAGE_TEMPLATES[template] ?? PAGE_TEMPLATES.empty).blocks.map((k) => PRESETS[k].make());
  const h = blocks[0]?.cols[0]?.els.find((e) => e.type === "heading");
  if (h) h.data = { ...h.data, title, accent: "" };
  return blocks;
}

export const newElement = (type: string): El => el(type);

/* ---------- דף הבית ---------- */

/*
 * האזורים הקבועים של דף הבית. אפשר להזיז ולהסתיר אותם, ולהוסיף ביניהם כל אזור אחר.
 * הסדר נשמר כטקסט אחד (HOME_KEY) ליד שאר הטקסטים, ולכן הוא חלק מההיסטוריה ומהגיבוי. המזהה של אזור קבוע הוא הסוג שלו.
 */
export const HOME_ID = 0;
export const HOME_KEY = "home.layout";
export const HOME_ZONES: Record<string, string> = HOME;
/** האתר חיבר את האזורים של דף הבית (panel/site/build.ts)? אם לא, דף הבית נערך כעמוד קבוע: טקסטים ותמונות */
export const HOME_ON = Object.keys(HOME).length > 0;

/** הסדר השמור של דף הבית. אזור קבוע שחסר בו נכנס בסוף, כדי ששום אזור לא ייעלם */
export function homeBlocks(json?: string): Block[] {
  let list: Block[] = [];
  try {
    list = upgradeBlocks(JSON.parse(json || "[]")).filter((b) => b.type === SECTION || HOME_ZONES[b.type]);
  } catch {}
  const have = new Set(list.map((b) => b.type));
  return [...list, ...Object.keys(HOME_ZONES).filter((t) => !have.has(t)).map((t) => ({ id: t, type: t, cols: [] }))];
}

export const zoneName = (b: Block) => HOME_ZONES[b.type] ?? (b.name || firstTitle(b) || "אזור");
const firstTitle = (b: Block) => {
  const h = b.cols.flatMap((c) => c.els).find((e) => e.type === "heading");
  return h ? String(h.data.title ?? "").slice(0, 30) : "";
};

/* ---------- עמודים מלפני העורך ---------- */

type Old = { id: string; type: string; data?: Record<string, unknown>; hidden?: boolean };

/** עמוד שנשמר כאזורים עם שדות קבועים הופך לאותו עמוד בנוי מאלמנטים. המזהים קבועים, כדי ששתי קריאות יתנו אותה תוצאה */
export function upgradeBlocks(raw: unknown): Block[] {
  if (!Array.isArray(raw)) return [];
  return raw.flatMap((x): Block[] => {
    if (!x || typeof x !== "object" || typeof x.type !== "string") return [];
    if (Array.isArray(x.cols)) return [x as Block];
    if (HOME_ZONES[x.type]) return [{ id: x.type, type: x.type, cols: [], ...(x.hidden ? { hidden: true } : {}) }];
    const o = x as Old;
    const d = o.data ?? {};
    const s = (k: string) => (typeof d[k] === "string" ? (d[k] as string) : "");
    let n = 0;
    const id = String(o.id ?? "old0").slice(0, 10);
    const e = (type: string, data: Record<string, unknown>, style?: Style): El => ({ id: `${id}e${++n}`, type, data: { ...Object.fromEntries(Object.entries(ELEMENTS[type].fields).map(([k, f]) => [k, f.kind === "toggle" ? false : ""])), ...data }, ...(style ? { style } : {}) });
    const c = (w: number, els: (El | false)[], style?: Style): Col => ({ id: `${id}c${++n}`, w, els: els.filter((v): v is El => !!v), ...(style ? { style } : {}) });
    const mid: Style = { align: "c" };
    const top = (style?: Style, size = "", line = "") => [!!s("eyebrow") && e("eyebrow", { text: s("eyebrow") }, style), !!(s("title") || s("accent")) && e("heading", { title: s("title"), accent: s("accent"), size, line }, style)];
    const btn = (style: Style) => !!s("cta") && e("button", { label: s("cta"), href: s("href") }, style);
    const make = (name: string, cols: Col[], style?: Style, tab?: Style): Block[] => [{ id, type: SECTION, name, cols, ...(style ? { style } : {}), ...(tab ? { tab } : {}), ...(o.hidden ? { hidden: true } : {}) }];
    switch (o.type) {
      case "hero":
        return make("פתיח", [c(s("image") ? 7 : 12, [...top(undefined, "xl"), !!s("lead") && e("text", { text: s("lead") }), btn({ gap: "l" })]), ...(s("image") ? [c(5, [e("image", { image: s("image"), shape: "tall" })])] : [])], { height: s("image") ? "full" : "half" });
      case "textImage": {
        const words = c(6, [...top(), !!s("text") && e("text", { text: s("text") })]);
        const pic = c(6, [e("image", { image: s("image"), alt: s("imageAlt"), shape: "tall" })]);
        return make("טקסט ותמונה", d.flip ? [pic, words] : [words, pic], { gap: "l" }, d.flip ? { flow: "rev" } : undefined);
      }
      case "text":
        return make("טקסט", [c(12, [!!s("title") && e("heading", { title: s("title") }), e("rich", { body: d.body ?? null })])], { width: "narrow" });
      case "quote":
        return make("ציטוט", [c(12, [e("quote", { quote: s("quote"), cite: s("cite") }, mid)])]);
      case "gallery":
        return make("גלריה", [c(12, [!!s("title") && e("heading", { title: s("title") }), e("gallery", { images: Array.isArray(d.images) ? d.images : [] }, { gap: "l" })])]);
      case "items":
        return make("רשימה", [c(12, [...top(), e("items", { type: s("type") }, { gap: "l" })])]);
      case "cta":
        return make("קריאה לפעולה", [c(12, [...top(mid), !!s("lead") && e("text", { text: s("lead") }, mid), btn({ align: "c", gap: "l" })])], { bg: "tint" });
    }
    // אזור שנוסף רק באתר הזה: התוכן שלו נשמר, כאלמנטים רגילים
    const rich = Object.values(d).find((v) => !!v && typeof v === "object" && !Array.isArray(v));
    const pics = Object.values(d).filter((v): v is string => typeof v === "string" && IMAGE.test(v));
    const texts = Object.entries(d).flatMap(([k, v]) => (typeof v === "string" && v.trim() && !/^(eyebrow|title|accent|cta|href)$/.test(k) && !IMAGE.test(v) && /\s/.test(v.trim()) ? [v] : []));
    const rest = [...texts.map((t) => e("text", { text: t })), !!rich && e("rich", { body: rich }), !!s("cta") && btn({ gap: "l" }), Array.isArray(d.images) && d.images.length > 0 && e("gallery", { images: d.images })];
    return make("אזור", [c(pics.length ? 6 : 12, [...top(), ...rest]), ...(pics.length ? [c(6, pics.slice(0, 2).map((image) => e("image", { image })))] : [])]);
  });
}

/** "48px" או "70%", בתוך הטווח של השדה */
export const numOk = (n: Num | undefined, v: string) => {
  const m = n && v.match(/^(\d{1,3})(px|%)$/);
  return !!m && m[2] === n!.unit && +m[1] >= n!.min && +m[1] <= n!.max;
};

export const RESERVED_SLUGS = new Set(["admin", "api", "media", "img", "images", "fonts", "_next", "robots.txt", "sitemap.xml", "favicon.ico", ...PANEL.taken]);

/** מיוטיוב או מוימאו בלבד. מחזיר את כתובת הנגן, בלי עוגיות מעקב */
export function videoEmbed(url: string): string {
  const y = url.match(/^https:\/\/(?:www\.|m\.)?(?:youtube\.com\/(?:watch\?(?:[^#]*&)?v=|shorts\/|live\/|embed\/)|youtu\.be\/)([\w-]{11})/);
  if (y) return `https://www.youtube-nocookie.com/embed/${y[1]}`;
  const v = url.match(/^https:\/\/(?:www\.|player\.)?vimeo\.com\/(?:video\/)?(\d{6,12})/);
  return v ? `https://player.vimeo.com/video/${v[1]}?dnt=1` : "";
}
