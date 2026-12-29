/*
 * כל טקסט ותמונה באתר שאפשר לשנות, עם הערך ההתחלתי שלו.
 *
 * שדה חדש = שורה כאן, ובאתר <E k="c:hero.title" as="h1" /> במקום הטקסט.
 * מה שמשנים בפאנל נשמר במסד ודורס את הערך שכתוב כאן.
 */
import { PANEL } from "@/panel/site/config";
import { designFields } from "@/panel/lib/design";
import { site } from "@/lib/site";

export type FieldKind = "text" | "multi" | "image" | "link" | "color";
export type Field = {
  /** הערך ההתחלתי */
  d: string;
  label: string;
  /** מפתח מתוך PAGES */
  page: string;
  /** האזור בעמוד: "פתיח", "אודות" */
  section: string;
  kind: FieldKind;
  max: number;
  /** רק למה שלא רואים על העמוד (גוגל, תיאור תמונה, מספר טלפון בקישור). מופיע בטופס קטן בפאנל, תחת הכותרת הזאת */
  off?: string;
};

export type PageInfo = {
  name: string;
  path: string;
  /** מה יש בעמוד. קלוד קורא את זה */
  hint: string;
  /** רשימות (סוגי תוכן בלי עמודים) שמופיעות בעמוד הזה: ["services", "faq"] */
  lists?: string[];
  /** טקסטים שחוזרים בכל עמוד פנימי של סוג תוכן אחד, למשל "חזרה לכל המאמרים" */
  each?: string;
};

/** העמודים הקבועים של האתר. home ו-global תמיד קיימים */
export const PAGES: Record<string, PageInfo> = {
  home: { name: "דף הבית", path: "/", hint: "הפתיח וכל האזורים של דף הבית", lists: ["studies", "steps", "reviews", "questions"] },
  global: { name: "בכל האתר", path: "/", hint: "תפריט, תחתית האתר ופרטי קשר" },
  thanks: { name: "עמוד תודה", path: "/thanks", hint: "מה שרואים אחרי ששולחים את הטופס. לא מופיע בגוגל" },
  privacy: { name: "פרטיות", path: "/privacy", hint: "עמוד משפטי. הטקסט בקוד, ומשנים אותו רק באישור של Madison" },
};

const f = (page: string, section: string, label: string, d: string, o: { kind?: FieldKind; max?: number; off?: string } = {}): Field => ({
  page,
  section,
  label,
  d,
  kind: o.kind ?? "text",
  max: o.max ?? (o.kind === "multi" ? 1000 : 200),
  off: o.off,
});

const GOOGLE = "בתוצאות של גוגל";

export const FIELDS: Record<string, Field> = {
  ...designFields, // הצבעים והכללים, מתוך design.ts

  /* ---------- בכל האתר ---------- */
  "brand.name": f("global", "מותג", "שם העסק", PANEL.name, { max: 40, off: "העסק" }),

  /* ---------- פרטי קשר, בכל האתר ---------- */
  "contact.phone": f("global", "פרטי קשר", "טלפון", site.phone, { max: 30 }),
  "contact.email": f("global", "פרטי קשר", "מייל", site.email, { max: 120 }),
  "contact.role": f("global", "פרטי קשר", "תפקיד", site.role, { max: 80 }),
  "contact.street": f("global", "פרטי קשר", "רחוב", site.address.street, { max: 80 }),
  "contact.city": f("global", "פרטי קשר", "עיר", site.address.city, { max: 80 }),
  "contact.state": f("global", "פרטי קשר", "מדינה (קיצור)", site.address.state, { max: 80 }),
  "contact.zip": f("global", "פרטי קשר", "מיקוד", site.address.zip, { max: 80 }),
  "contact.linkedin": f("global", "פרטי קשר", "לינקדאין", site.linkedin, { kind: "link", off: "קישורים" }),
  "contact.booking": f("global", "פרטי קשר", "קישור ליומן לקביעת שיחה (ריק = מציעים טלפון)", site.bookingUrl, { kind: "link", off: "קישורים" }),
  "cta.main": f("global", "כפתורים", "הכפתור הראשי", "Get my free analysis", { max: 40 }),
  "cta.short": f("global", "כפתורים", "הכפתור בתפריט", "Free analysis", { max: 24 }),

  /* ---------- גוגל ---------- */
  "meta.home.title": f("home", "גוגל", "כותרת", "Sean Davis · Cost Segregation Studies by Engineers | Madison SPECS", { max: 90, off: GOOGLE }),
  "meta.home.description": f("home", "גוגל", "תיאור", "Parts of your building can be written off in 5 or 15 years instead of 39. Get a free feasibility analysis from Sean Davis at Madison SPECS.", { kind: "multi", max: 170, off: GOOGLE }),

  /* ---------- פתיח ---------- */
  "hero.title": f("home", "פתיח", "כותרת", "We break down your building.", { max: 60 }),
  "hero.second": f("home", "פתיח", "כותרת שנייה", "You bring down your tax bill.", { max: 80 }),
  "hero.lead": f("home", "פתיח", "פסקה", "Engineer-led cost segregation studies for real estate investors.", { kind: "multi", max: 200 }),
  "hero.fact1": f("home", "פתיח", "עובדה 1", "All 50 states", { max: 50 }),
  "hero.fact2": f("home", "פתיח", "עובדה 2", "Site visit by an engineer", { max: 50 }),
  "hero.fact3": f("home", "פתיח", "עובדה 3", "Full audit support", { max: 50 }),

  /* ---------- הבניין מתפרק ---------- */
  "how.title": f("home", "הבניין מתפרק", "כותרת", "Why wait 39 years to write off a carpet?", { max: 90 }),
  "how.text": f("home", "הבניין מתפרק", "פסקה", "The IRS lets you depreciate parts of your building over 5 or 15 years, instead of 27.5 or 39. A cost segregation study finds those parts.", { kind: "multi", max: 300 }),
  "how.long.title": f("home", "הבניין מתפרק", "39 שנה: כותרת", "The structure", { max: 50 }),
  "how.long.text": f("home", "הבניין מתפרק", "39 שנה: הסבר", "Walls, floors and roof take the longest: 39 years for commercial buildings, 27.5 for residential. Without a study, everything gets treated this way.", { kind: "multi", max: 300 }),
  "how.land.title": f("home", "הבניין מתפרק", "15 שנה: כותרת", "The land around it", { max: 50 }),
  "how.land.text": f("home", "הבניין מתפרק", "15 שנה: הסבר", "Parking lots, landscaping, outdoor lighting and sidewalks are land improvements.", { kind: "multi", max: 300 }),
  "how.inside.title": f("home", "הבניין מתפרק", "5 שנים: כותרת", "What's inside", { max: 50 }),
  "how.inside.text": f("home", "הבניין מתפרק", "5 שנים: הסבר", "Carpet, cabinets and decorative lighting wear out fast, and the tax rules agree. Moving them here puts bigger deductions in your first years.", { kind: "multi", max: 300 }),
  "how.cta": f("home", "הבניין מתפרק", "כפתור", "See what my building has", { max: 40 }),

  /* ---------- תוצאות. הבניינים עצמם הם רשימה ---------- */
  "results.title": f("home", "תוצאות", "כותרת", "Five buildings, first year", { max: 80 }),
  "results.text": f("home", "תוצאות", "הסבר", "Drawn to scale. The bigger the building, the higher the price. The solid blue is the share written off in year one.", { kind: "multi", max: 300 }),

  /* ---------- על שון ---------- */
  "sean.photo": f("home", "על שון", "תמונה של שון", site.photo, { kind: "image" }),
  "sean.title": f("home", "על שון", "כותרת", "Hi, I'm Sean.", { max: 60 }),
  "sean.text": f("home", "על שון", "פסקה", "I'm a cost segregation specialist at Madison SPECS in Lakewood, New Jersey. Tell me what you bought and when, and I'll get you a free analysis of what a study could do for you.", { kind: "multi", max: 600 }),
  "sean.more": f("home", "על שון", "משפט שני", "If it isn't worth it for your property, I'll tell you that too.", { kind: "multi", max: 300 }),

  /* ---------- התהליך. השלבים עצמם הם רשימה ---------- */
  "process.title": f("home", "התהליך", "כותרת", "What happens after you write", { max: 80 }),
  "process.big": f("home", "התהליך", "המספר הגדול", "3 weeks", { max: 14 }),
  "process.note": f("home", "התהליך", "מתחת למספר", "or less to your draft report", { max: 80 }),

  /* ---------- למה מהנדסים ---------- */
  "why.title": f("home", "למה מהנדסים", "כותרת", "We go through every space, inside and out.", { max: 90 }),
  "why.r1.title": f("home", "למה מהנדסים", "סיבה 1", "Engineers and accountants, on every study", { max: 80 }),
  "why.r1.text": f("home", "למה מהנדסים", "סיבה 1: הסבר", "Not an estimate from a desk. Someone visits, measures and photographs the property.", { kind: "multi", max: 300 }),
  "why.r2.title": f("home", "למה מהנדסים", "סיבה 2", "If the IRS asks, we stand behind it", { max: 80 }),
  "why.r2.text": f("home", "למה מהנדסים", "סיבה 2: הסבר", "Every study comes with full audit support, at no extra cost.", { kind: "multi", max: 300 }),
  "why.r3.title": f("home", "למה מהנדסים", "סיבה 3", "Your CPA stays in the loop", { max: 80 }),
  "why.r3.text": f("home", "למה מהנדסים", "סיבה 3: הסבר", "They can review the draft with you before anything is final.", { kind: "multi", max: 300 }),

  /* ---------- שאלות וטופס ---------- */
  "faq.title": f("home", "שאלות", "כותרת", "Questions investors ask first", { max: 80 }),
  "ask.title": f("home", "טופס", "כותרת", "Start with a free analysis.", { max: 60 }),
  "ask.lead": f("home", "טופס", "פסקה", "Tell me about the property. You'll get an estimate of what a study could give you, and a fixed price for doing it.", { kind: "multi", max: 300 }),
  "ask.talk": f("home", "טופס", "לפני הטלפון", "Rather talk?", { max: 40 }),

  /* ---------- עמוד התודה ---------- */
  "thanks.title": f("thanks", "תודה", "כותרת", "Got it. Thank you.", { max: 60 }),
  "thanks.lead": f("thanks", "תודה", "פסקה", "Sean has your details and will be in touch about your property.", { kind: "multi", max: 300 }),
  "thanks.text": f("thanks", "תודה", "טיפ", "One thing that helps: keep your closing statement handy. It has most of what the analysis needs.", { kind: "multi", max: 300 }),
};

/* ---------- מכאן והלאה לא נוגעים ---------- */

export const DEFAULTS: Record<string, string> = Object.fromEntries(Object.entries(FIELDS).map(([k, v]) => [k, v.d]));

/** מה שלא רואים על העמוד, לטופס הקטן בפאנל. מה ששייך לכל האתר מופיע עם דף הבית */
export const offFields = (page: string) => Object.entries(FIELDS).filter(([, x]) => x.off && (x.page === page || (page === "home" && x.page === "global")));

export const pageAt = (path: string) => Object.entries(PAGES).find(([k, p]) => k !== "global" && !p.each && p.path === path);
