/*
 * התוכן של עמוד מערכת העיצוב: השער ותשע השכבות. הצבעים והכללים עצמם ב-design.ts, והלוגו ב-Brand.tsx.
 * גם קלוד קורא מכאן את הגדלים, הפינות והקול לפני שהוא בונה עמוד.
 * איך ממלאים, ולאיזו רמה: references/design-system.md בסקיל. מה שריק לא מופיע.
 */
import { PANEL } from "@/panel/site/config";

/** משנים ל-true רק אחרי שהכל כאן מולא לפי האתר, וצולם ונבדק */
export const FILLED: boolean = true;

/** צבע לכל תפקיד: שם מתוך COLORS, או #rrggbb */
export const ROLE = { paper: "paper", ink: "ink", accent: "blueprint", card: "white", soft: "soft" };
/** הגופנים כמו שהם כתובים ב-CSS של האתר, למשל var(--font-heading) */
export const FONT = { title: "var(--font-syne), Assistant, Arial, sans-serif", text: "var(--font-text), Assistant, Arial, sans-serif", names: ["Syne", "Instrument Sans"] };
/** הקצה בין שכבות: מסכת CSS שחוזרת על עצמה (גל, שיניים, טפטוף). ריק = קו ישר */
export const EDGE = "";

export const DS = {
  /** איך קוראים לשכבה בעולם של העסק: קומה, פרק, תחנה */
  layer: "קומה",
  layers: "9 קומות.",
  gate: PANEL.name,
  note: "מחליפים אורך חיים, והכל מתחלף",
  /** טקסט מסביב לחותמת, 35-50 תווים, עם נקודה מפרידה בסוף. ריק = בלי חותמת */
  stamp: "COST SEGREGATION · BY ENGINEERS · 5 · 15 · 39 · ",
  bye: "הבניין פורק.",
  seal: "מדבקה",
  footer: "Sean Davis · Madison SPECS",
};

/**
 * הוריאציות: 3-5 מוצרים או שירותים של העסק. כל אחת צובעת את כל העמוד בצבע שלה.
 * image = המוצר חתוך, בלי רקע. sign = איזה סמל, אם הלוגו מתחלף.
 */
export const THEMES: { id: string; name: string; product: string; line: string; ground: string; image: string; sign: string }[] = [
  { id: "five", name: "5 years", product: "What's inside", line: "Carpet, cabinets and decorative lighting.", ground: "#b9c5ff", image: "/drawings/open.webp", sign: "" },
  { id: "fifteen", name: "15 years", product: "The land around it", line: "Parking lots, landscaping and sidewalks.", ground: "#55dcac", image: "/design/site.webp", sign: "" },
  { id: "long", name: "39 years", product: "The structure", line: "Walls, floors and roof.", ground: "#dbe2fa", image: "/design/closed.webp", sign: "" },
];

/** כותרת לכל שכבה, הכלל שלה במשפט, וחפץ חתוך מהעולם של העסק שמרחף לידה */
export const HEADS: { id: string; title: string; rule: string; image?: string }[] = [
  { id: "sign", title: "הסמל", rule: "הסמל של Madison SPECS, על כל רקע." },
  { id: "colors", title: "הצבעים", rule: "לוחצים על צבע ומשנים, וכל האתר משתנה." },
  { id: "type", title: "הפונטים", rule: "אחד לכותרות, ואחד לכל השאר." },
  { id: "icons", title: "האייקונים", rule: "קו מתאר, וחלק אחד שמצאנו." },
  { id: "photos", title: "התמונות", rule: "בניין אחד, תמיד מאותה זווית. כחול 5 שנים, מנטה 15, קו מתאר 39." },
  { id: "parts", title: "הרכיבים", rule: "הכל פה עובד. נסו." },
  { id: "rules", title: "החוקים", rule: "כל מה שצריך כדי לבנות עוד מסך. ובסוף, הכל בקוד אחד." },
  { id: "voice", title: "הקול", rule: "מהנדס שמסביר לך את הבניין, פנים אל פנים." },
  { id: "series", title: "הסדרה", rule: "אותם חוקים, כל פעם על משהו אחר." },
];

/** מילה או שתיים מהעסק, בענק. אפשר ללחוץ ולכתוב */
export const WORDS = { type: "39 / 15 / 5", typeNote: "לוחצים וכותבים" };
export const SCALE: { name: string; use: string; sample: string; size: string; spec: string; title?: boolean; bold?: boolean }[] = [
  { name: "ענק", use: "הפתיח, ואחת בעמוד", sample: "Break it down.", size: "min(9.3vw, 15.6svh)", spec: "9.3vw / 15.6svh", title: true, bold: true },
  { name: "כותרת", use: "אחת בכל אזור", sample: "Questions investors ask first", size: "clamp(36px, 4.6vw, 76px)", spec: "36px - 76px", title: true, bold: true },
  { name: "משנה", use: "שם של פריט", sample: "Free feasibility analysis", size: "clamp(21px, 1.9vw, 28px)", spec: "21px - 28px", title: true, bold: true },
  { name: "טקסט", use: "כל השאר", sample: "Someone visits, measures and photographs the property.", size: "17px", spec: "17px" },
  { name: "קטן", use: "הבהרות", sample: "Results vary by property.", size: "14px", spec: "14px" },
];

/** 6-12 אייקונים מהעולם של העסק, בקו אחד, 24x24 */
export const ICONS: { name: string; d: string }[] = [
  { name: "הבניין", d: "M4 4l16 5v11.5H4zM4 10h16M4 15h16M10 15h4v5.5h-4z" },
  { name: "מסמכים", d: "M5 2.5h10l4 4V21H5zM8 8.5h7M8 12h8M12 15.5h4.5V19H12z" },
  { name: "ביקור", d: "M12 21.5S4.500 14.500 4.500 9.500a7.500 7.500 0 0 1 15 0c0 5-7.500 12-7.500 12zM12 12a2.500 2.500 0 1 0 0-5 2.500 2.500 0 0 0 0 5z" },
  { name: "טיוטה", d: "M17 12v9.500H4v-18h8.500M18 2.500l3 3-9 9-4 1 1-4z" },
  { name: "אישור", d: "M4 3h16v18H4zM7 12l2-2 2.500 2.500 4.500-5 2 2-6.500 7z" },
  { name: "מדידה", d: "M2.500 8h19v8h-19zM6.500 8v4M10.200 8v3M13.800 8v4M17.500 8v3" },
];

export const PHOTOS: { parts: { src: string; w: number }[]; partsNote: string; shots: { src: string; note: string; wide?: boolean }[]; all: string[]; allNote: string } = {
  /** פריט אחד מפורק לחלקים חתוכים, מלמעלה למטה. w = רוחב באחוזים */
  parts: [],
  partsNote: "",
  /** 2-4 צילומים מהאתר, וכלל קצר על כל אחד */
  shots: [
    { src: "/drawings/floor.webp", note: "קומה אחת, מלמעלה. מה שכחול יורד ב-5 שנים", wide: true },
    { src: "/drawings/open.webp", note: "הבניין פתוח" },
    { src: "/design/closed.webp", note: "אותו בניין, סגור" },
  ],
  /** 10-20 מוצרים חתוכים, באותה זווית */
  all: [],
  allNote: "",
};

/** טופס שעובד, לפי מה שהלקוח של העסק באמת בוחר. price: 0 = בלי מחיר */
export const ORDER = {
  button: "Get my free analysis",
  second: "Pick a time to talk",
  sizesLabel: "Property type",
  sizes: [
    { name: "Multifamily", add: "Property type", price: 0 },
    { name: "Office", add: "Property type", price: 0 },
    { name: "Retail", add: "Property type", price: 0 },
    { name: "Industrial", add: "Property type", price: 0 },
  ],
  extrasLabel: "Closing date",
  extras: ["Not closed yet"] as string[],
  field: "Name",
  sample: "Dana",
  error: "What should Sean call you?",
  thanks: "Got it. Thank you.",
};

export const SHAPES = {
  corners: [
    { name: "ישר", use: "כל מה שמצויר: דפים, שדות, תמונות", radius: "0px" },
    { name: "גלולה", use: "הכפתור הראשי בלבד", radius: "99px" },
  ],
  cornersNote: "בלי צללים ובלי גרדיאנטים.",
  spaces: [
    { name: "צעד קטן", px: 12 },
    { name: "בתוך דף", px: 24 },
    { name: "משבצת אחת", px: 48 },
    { name: "בין טורים", px: 96 },
    { name: "בין אזורים", px: 168 },
  ],
  motion: [
    { name: "נפתח", use: "הבניין, פעם אחת", spec: "1.9s · cubic-bezier(.16,1,.3,1)", ease: "cubic-bezier(.16,1,.3,1)", ms: 1900 },
    { name: "משרטט", use: "קו מתחת לשדה או לקישור", spec: "0.6s · cubic-bezier(.65,0,.2,1)", ease: "cubic-bezier(.65,0,.2,1)", ms: 600 },
    { name: "לחיצה", use: "כפתור עונה", spec: "0.16s · cubic-bezier(.23,1,.32,1)", ease: "cubic-bezier(.23,1,.32,1)", ms: 160 },
  ],
  motionNote: "מי שביקש פחות תנועה, מקבל אפס תנועה.",
  phone: ["עמודה אחת, והדבר החשוב ראשון.", "הכפתור הראשי ברוחב מלא.", "כל מה שלוחצים: 44 פיקסלים לפחות.", "שדה בגודל 16 ומעלה, אחרת האייפון מגדיל.", "אין ריחוף: מה שמתגלה בריחוף, גלוי תמיד."],
};

/** 3-4 משפטים כמו שהעסק מדבר, וליד כל אחד איך לא */
export const VOICE: { yes: string; no: string }[] = [
  { yes: "Why wait 39 years to write off a carpet?", no: "Maximize your tax savings today!" },
  { yes: "If it isn't worth it for your property, I'll tell you that too.", no: "Guaranteed results on every property" },
  { yes: "What should Sean call you?", no: "Error: required field" },
  { yes: "Someone visits, measures and photographs the property.", no: "Our industry-leading methodology" },
];

/** מאיפה לוקחים מחירים חיים: סוג תוכן ושדה מספר בו. הכותרת של הפריט היא השם של הוריאציה */
export const PRICES: { type: string; field: string } | null = null;

/** 3 או 6 פוסטים. bg: שם של צבע, #rrggbb, או theme. product לוקח את הוריאציה, list את כולן */
export const SERIES: { kind: "product" | "photo" | "word" | "list" | "cut"; bg?: string; image?: string; big?: string; small?: string }[] = [
  { kind: "product", bg: "theme" },
  { kind: "word", bg: "blueprint", big: "Why wait 39 years?" },
  { kind: "list", bg: "ink", big: "What goes where" },
];
export const HANDLE = { name: "Sean Davis", line: "Cost segregation studies, by engineers" };
