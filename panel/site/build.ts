/*
 * מה ששייך לאתר הזה בעורך העמודים. כל השאר (אלמנטים, עיצוב, גרירה) כללי, ב-panel/lib/blocks.ts.
 * הצבעים, הגופן והרווחים של עמודים שבונים בעורך: site.css.
 */
import type { ElementSpec, Tools } from "@/panel/lib/blocks";
import type { Block } from "@/panel/lib/build";

/**
 * האזורים של דף הבית, לפי הסדר באתר: { homehero: "פתיח", homeabout: "אודות", homeform: "יצירת קשר" }
 * ממלאים, ומחברים את דף הבית דרך <HomeBlocks> (references/connect-site.md). אז אפשר להזיז ולהסתיר אותם, ולהוסיף ביניהם אזורים חדשים.
 * המפתח באנגלית קטנה, ולא משנים אותו אחרי שהאתר באוויר. ריק = בדף הבית עורכים רק טקסטים ותמונות.
 */
export const HOME: Record<string, string> = { homestory: "פתיח והבניין שנפתח", homeresults: "תוצאות: רחוב הבניינים", homesean: "על שון", homeprocess: "התהליך", homewhy: "למה מהנדסים", homequotes: "המלצות", homefaq: "שאלות", homeform: "טופס" };

/** מה מופיע באלמנט חדש, עד שמשנים. images: שלוש תמונות מהאתר עצמו */
export const SAMPLE = {
  button: "Get my free analysis",
  images: ["/drawings/open.webp", "/drawings/floor.webp", "/design/site.webp"] as string[],
};

/** אלמנט שקיים רק באתר הזה. השדות כאן, והציור באותו שם ב-panel/site/Elements.tsx */
export const SITE_ELEMENTS: Record<string, ElementSpec> = {};

/** אזור מוכן שקיים רק באתר הזה: שם, קבוצה, ובנייה מהאלמנטים. דוגמה: ({ sec, col, el }) => sec("צוות", [col(12, [el("heading", { title: "הצוות" })])]) */
export const SITE_SECTIONS: Record<string, { name: string; group: string; make: (t: Tools) => Block }> = {};
