/*
 * הצבעים והכללים של האתר. שאר מערכת העיצוב (שער, גופנים, תמונות, קול) ב-design-page.ts.
 * מופיעה בפאנל, וקלוד קורא אותה לפני שהוא בונה עמוד. ככה עמוד חדש נראה כמו שאר האתר.
 * ממלאים לפי האתר. לא ממציאים: כל ערך כאן כבר קיים ב-CSS.
 */
export type DesignColor = {
  label: string;
  /** איפה משתמשים בו, במילים של בעל העסק */
  use: string;
  /** הערך שכתוב ב-CSS של האתר, #rrggbb */
  d: string;
  /** משתני ה-CSS שמקבלים את הצבע. בעל העסק משנה, וכל האתר משתנה. ריק = רק מוצג, לא משתנה */
  vars: string[];
  /** צבע המותג: גם הפאנל והכפתורים של עמודים חדשים מקבלים אותו */
  brand?: true;
  /** מה נקרא על הצבע הזה, או מתחתיו: שם של צבע אחר, או #rrggbb. הפאנל מזהיר כשאי אפשר לקרוא */
  with?: string;
  /** כמה מהמסך: 60 רקע, 30 טקסט, 10 הדגשה. שלושת אלה מקבלים כרטיס גדול */
  share?: 60 | 30 | 10;
  /** תמונה חתוכה, בלי רקע, של משהו מהעסק בצבע הזה */
  image?: string;
};

export const COLORS: Record<string, DesignColor> = {
  paper: { label: "נייר", use: "הרקע של האתר", d: "#f2f4fa", vars: ["--paper"], with: "ink", share: 60 },
  ink: { label: "דיו", use: "הטקסט, והרקע של התחתית", d: "#000e56", vars: ["--ink"], with: "paper", share: 30 },
  blueprint: { label: "כחול שרטוט", use: "כותרות, כפתורים, וכל מה שמתקצר ל-5 שנים. הבניין התלת-ממדי צבוע בנפרד, בקוד", d: "#0827c7", vars: ["--blueprint"], brand: true, with: "#ffffff", share: 10, image: "/drawings/open.webp" },
  landscape: { label: "מנטה", use: "מילוי בלבד: 15 שנה, והרקע של ההמלצות. אף פעם לא טקסט על רקע בהיר", d: "#55dcac", vars: ["--landscape"], with: "ink", image: "/design/site.webp" },
  white: { label: "לבן", use: "דפים שמונחים על הנייר: הטופס, השאלות", d: "#ffffff", vars: ["--white"], with: "ink" },
  soft: { label: "כחול רך", use: "מקום לתמונה, וכפתור בריחוף", d: "#dbe2fa", vars: ["--soft"], with: "ink" },
};

/** הכללים. בעל העסק עורך אותם בפאנל, וקלוד עובד לפיהם */
export const RULES: Record<string, { label: string; hint: string; d: string }> = {
  voice: {
    label: "איך כותבים",
    hint: "הטון, למי פונים, ומה לא כותבים",
    d: "Plain American English, short sentences, for real estate investors. An engineer walking you through your own building. \"I\" when Sean speaks, \"we\" for the engineering team. Depreciation is never called savings: write \"accelerated first-year depreciation\" or \"written off in year one\", never \"saved\". Never invent numbers, clients, quotes or prices. Never write that studies don't use algorithms. Bonus depreciation at 100% is mentioned only with its acquisition-date condition and Madison's approval.",
  },
  photos: {
    label: "איזה תמונות",
    hint: "מה רואים בהן, איזה אור ואיזה רקע",
    d: "One building, drawn as an engineer's line drawing, always from the same angle. Solid blue = 5 years, mint = 15 years, outline only = 27.5 or 39 years. Photos only of real people, never stock. No text on images.",
  },
  pages: {
    label: "איך בונים עמוד",
    hint: "סדר האזורים, ומה חייב להיות",
    d: "Open with one giant short headline and one paragraph saying who it is for and why. One idea per section. Square corners, no shadows, no gradients; only the main button is a pill. End with one call to action: Get my free analysis, linked to /#analysis. Next to any result, say that results vary by property and that this is not tax advice.",
  },
};
