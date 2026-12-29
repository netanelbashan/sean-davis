/* צורת הנתונים. נקרא גם מרכיבים בדפדפן, ולכן אין כאן גישה למסד */

/** פנייה מטופס באתר. details = שדות שיש רק בטופס הזה: "כמה אורחים", "תאריך" */
export type NewInquiry = { name: string; phone: string; email: string; subject: string; message: string; details: { label: string; value: string }[] };
export type InquiryRow = NewInquiry & { id: number; status: "new" | "done"; created_at: string };

/* תוכן חופשי מהעורך (Tiptap). נשמר כ-JSON ומוצג דרך RichText, אף פעם לא כ-HTML */
export type RichNode = { type: string; text?: string; attrs?: Record<string, unknown>; marks?: { type: string; attrs?: Record<string, unknown> }[]; content?: RichNode[] };
export type RichDoc = { type: "doc"; content: RichNode[] };

import type { Block } from "@/panel/lib/build";
export type { Block };
export type Page = {
  id: number;
  slug: string;
  title: string;
  description: string;
  blocks: Block[];
  published: boolean;
  sort?: number;
  updated_at?: string;
};

export type User = { id: number; name: string; email: string; created_at?: string; last_login?: string | null };
export type VersionSource = "panel" | "live" | "claude" | "restore" | "start";
export type Version = {
  id: number;
  label: string;
  user_name: string;
  source: VersionSource;
  pinned: boolean;
  pin_name: string;
  created_at: string;
  changes: import("@/panel/lib/changes").Change[];
};
export type Note = {
  id: number;
  path: string;
  target: string;
  target_label: string;
  body: string;
  status: "open" | "done";
  reply: string;
  user_name: string;
  created_at: string;
  resolved_at: string | null;
};
export type Media = { url: string; name: string; alt: string; width: number; height: number; created_at: string };

/** צילום מלא של כל מה שאפשר לערוך. כל גרסה בהיסטוריה שומרת אחד כזה */
export type Snapshot = {
  v: 1;
  content: Record<string, string>;
  types: import("@/panel/lib/content").ContentType[];
  items: import("@/panel/lib/content").Item[];
  pages: Page[];
};

/** תאריך מהמסד (UTC) לשעון ישראל */
export function when(sqlDate: string, opts: Intl.DateTimeFormatOptions = { day: "numeric", month: "numeric", hour: "2-digit", minute: "2-digit" }) {
  const d = new Date(sqlDate.replace(" ", "T") + "Z");
  return new Intl.DateTimeFormat("he-IL", { timeZone: "Asia/Jerusalem", ...opts }).format(d);
}

/** "לפני 5 דקות" */
export function ago(sqlDate: string) {
  const d = new Date(sqlDate.replace(" ", "T") + "Z").getTime();
  const s = Math.round((d - Date.now()) / 1000);
  const f = new Intl.RelativeTimeFormat("he", { numeric: "auto" });
  // בעברית הדפדפן כותב "לפני דקה (1)". המספר בסוגריים מיותר
  const rtf = { format: (n: number, unit: Intl.RelativeTimeFormatUnit) => f.format(n, unit).replace(/ \(\d+\)/, "") };
  const a = Math.abs(s);
  if (a < 45) return "עכשיו";
  if (a < 3600) return rtf.format(Math.round(s / 60), "minute");
  if (a < 86400) return rtf.format(Math.round(s / 3600), "hour");
  if (a < 86400 * 7) return rtf.format(Math.round(s / 86400), "day");
  return when(sqlDate, { day: "numeric", month: "long" });
}
