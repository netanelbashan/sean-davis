/*
 * הקובץ הראשון שממלאים: מי העסק, ואיך הפאנל נראה. כל השאר בפאנל כללי.
 */
export const PANEL = {
  /** שם העסק. מופיע בפאנל ובכניסה, ואפשר לשנות אותו אחר כך מהפאנל */
  name: "Sean Davis",
  /** שם קצר באנגלית לחיבור של קלוד: אותיות קטנות ומקפים */
  shortName: "sean-davis",
  /** משפט אחד באנגלית על העסק. קלוד קורא אותו לפני שהוא כותב באתר */
  about: "Sean Davis, cost segregation specialist at Madison SPECS (Lakewood, NJ). The site is in American English, for US real estate investors, and brings in requests for a free feasibility analysis",

  /** הצבע הראשי של המותג. כל הפאנל נצבע לפיו. בהיר מדי? הפאנל מכהה אותו לבד, רק אצלו */
  accent: "#0827c7",
  /** רקע מסך הפתיחה של הפאנל. ריק = גוון בהיר של צבע המותג */
  paper: "#f2f4fa",
  /** תמונה רחבה מהאתר למסך הפתיחה, עם צד ימין ריק לטקסט. ריק = רקע חלק */
  hero: "",
  /** קובץ הלוגו מתוך public. ריק = האות הראשונה של השם */
  logo: "/badge.svg",

  /** לאן כפתור בעמוד חדש מוביל: הטופס, עמוד יצירת קשר או וואטסאפ */
  contact: "/#analysis",
  /** מי שבנה את האתר. מופיע ב"שכחתי סיסמה": אליו פונים בשביל סיסמה חדשה. whatsapp: ספרות בלבד, 9725... */
  help: { name: "Netanel", whatsapp: "972586901371" },

  /** כתובות שכבר תפוסות על ידי עמודים קבועים באתר. ההתקנה ממלאת אותן לבד */
  taken: ["admin","privacy","thanks"] as string[],
};
