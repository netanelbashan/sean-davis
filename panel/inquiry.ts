"use server";
/*
 * הטופס באתר קורא לפעולה הזאת, והפנייה מופיעה בפאנל תחת "פניות".
 *
 *   const r = await sendInquiry({ name, phone, message, details: [{ label: "תאריך האירוע", value: date }], website });
 *   if (!r.ok) setError(r.error);
 *
 * website הוא שדה מלכודת לבוטים: שדה מוסתר בטופס, שגולש אמיתי לא רואה ולא ממלא.
 */
import { clientIp } from "@/panel/lib/auth";
import { attemptsLeft, recordAttempt, saveInquiry } from "@/panel/lib/db";

const cut = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");

type Input = { name: string; phone?: string; email?: string; subject?: string; message?: string; details?: { label: string; value: string }[]; website?: string };

export async function sendInquiry(input: Input): Promise<{ ok: true } | { ok: false; error: string }> {
  if (!input || typeof input !== "object") return { ok: false, error: "משהו השתבש. אפשר לנסות שוב" };
  if (input.website) return { ok: true };
  const o = {
    name: cut(input.name, 80),
    phone: cut(input.phone, 24),
    email: cut(input.email, 160).toLowerCase(),
    subject: cut(input.subject, 80),
    message: cut(input.message, 2000),
    details: (Array.isArray(input.details) ? input.details : [])
      .slice(0, 12)
      .map((d) => ({ label: cut(d?.label, 40), value: cut(d?.value, 300) }))
      .filter((d) => d.label && d.value),
  };
  if (!o.name) return { ok: false, error: "חסר שם" };
  if (o.phone && !/^[+\d][\d\s-]{7,20}$/.test(o.phone)) return { ok: false, error: "מספר הטלפון לא תקין" };
  if (o.email && !/^[^\s@]{1,64}@[^\s@]{1,90}\.[^\s@]{2,}$/.test(o.email)) return { ok: false, error: "המייל לא תקין" };
  if (!o.phone && !o.email) return { ok: false, error: "צריך טלפון או מייל, כדי שנוכל לחזור אליכם" };
  const ip = await clientIp();
  if (!(await attemptsLeft("inquiry", ip, 8))) return { ok: false, error: "נשלחו כמה פניות ברצף. אפשר לנסות שוב בעוד רבע שעה" };
  await recordAttempt("inquiry", ip);
  await saveInquiry(o);
  return { ok: true };
}
