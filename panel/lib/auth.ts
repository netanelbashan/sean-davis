/*
 * כניסה לפאנל: כל עורך עם מייל וסיסמה משלו, ועוגייה חתומה ל-12 שעות.
 * הסיסמאות נשמרות רק מגובבות (PBKDF2). המפתח לחתימה הוא סוד של הוורקר (SESSION_SECRET), לא בקוד.
 * את המנהלים יוצר scripts/panel-user.mjs (אין מסך הקמה באתר), והוא גם מאפס סיסמה שנשכחה.
 */
import { cache } from "react";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import * as db from "@/panel/lib/db";
import type { User } from "@/panel/lib/types";

const COOKIE = "panel_session";
const HOURS = 12;
const ITER = 100_000; // המקסימום ש-Workers מאפשר ל-PBKDF2
const enc = new TextEncoder();

const hex = (b: ArrayBuffer | Uint8Array) => Array.from(b instanceof Uint8Array ? b : new Uint8Array(b), (x) => x.toString(16).padStart(2, "0")).join("");
const unhex = (s: string) => new Uint8Array((s.match(/../g) ?? []).map((h) => parseInt(h, 16)));

async function hmac(secret: string, data: string): Promise<string> {
  const key = await crypto.subtle.importKey("raw", enc.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return hex(await crypto.subtle.sign("HMAC", key, enc.encode(data)));
}

/** השוואה שלא מסגירה בזמן הריצה כמה תווים נכונים */
function sameHex(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

export async function sha256(s: string): Promise<string> {
  return hex(await crypto.subtle.digest("SHA-256", enc.encode(s)));
}

async function pbkdf2(password: string, salt: Uint8Array, iter: number): Promise<string> {
  const key = await crypto.subtle.importKey("raw", enc.encode(password), "PBKDF2", false, ["deriveBits"]);
  return hex(await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt: salt as BufferSource, iterations: iter }, key, 256));
}

export async function hashPassword(password: string): Promise<string> {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  return `pbkdf2$${ITER}$${hex(salt)}$${await pbkdf2(password, salt, ITER)}`;
}

export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const [alg, iter, salt, hash] = stored.split("$");
  if (alg !== "pbkdf2" || !iter || !salt || !hash) return false;
  return sameHex(await pbkdf2(password, unhex(salt), Number(iter)), hash);
}

/** סיסמה של עורך: לפחות 10 תווים */
export const passwordProblem = (p: string) => (p.length < 10 ? "סיסמה של לפחות 10 תווים" : p.length > 200 ? "הסיסמה ארוכה מדי" : "");

export async function startSession(userId: number): Promise<void> {
  const { secret } = await db.secrets();
  if (!secret) throw new Error("חסר SESSION_SECRET");
  const exp = String(Date.now() + HOURS * 3600_000);
  const body = `${userId}.${exp}`;
  (await cookies()).set(COOKIE, `${body}.${await hmac(secret, body)}`, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: HOURS * 3600,
  });
}

export async function endSession(): Promise<void> {
  const c = await cookies();
  c.delete(COOKIE);
  c.delete("panel_edit");
  c.delete("panel_preview");
}

/** מי מחובר עכשיו. נבדק פעם אחת לכל בקשה, מול המסד: משתמש שנמחק יוצא מיד */
export const currentUser = cache(async (): Promise<User | null> => {
  const v = (await cookies()).get(COOKIE)?.value;
  if (!v) return null;
  const [uid, exp, sig] = v.split(".");
  if (!uid || !exp || !sig || Number(exp) < Date.now()) return null;
  const { secret } = await db.secrets();
  if (!secret || !sameHex(sig, await hmac(secret, `${uid}.${exp}`))) return null;
  return (await db.getUserById(Number(uid))) ?? null;
});

export async function isAdmin(): Promise<boolean> {
  return !!(await currentUser());
}

/** כל עמוד ופעולה של הפאנל מתחילים מכאן */
export async function requireAdmin(): Promise<User> {
  const u = await currentUser();
  if (!u) redirect("/admin/login");
  return u;
}

/** הכתובת של הגולש. בקלאודפלייר רק הכותרת הזאת אמינה */
export async function clientIp(): Promise<string> {
  return (await headers()).get("cf-connecting-ip") ?? "local";
}

/* ---------- הצפנה של סודות במסד (מפתח ה-API של קלוד) ---------- */

async function aesKey(): Promise<CryptoKey> {
  const { secret } = await db.secrets();
  if (!secret) throw new Error("חסר SESSION_SECRET");
  const raw = await crypto.subtle.digest("SHA-256", enc.encode(`panel-settings:${secret}`));
  return crypto.subtle.importKey("raw", raw, "AES-GCM", false, ["encrypt", "decrypt"]);
}

export async function encrypt(plain: string): Promise<string> {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, await aesKey(), enc.encode(plain));
  return `${hex(iv)}.${hex(ct)}`;
}

export async function decrypt(stored: string): Promise<string> {
  const [iv, ct] = stored.split(".");
  const pt = await crypto.subtle.decrypt({ name: "AES-GCM", iv: unhex(iv) as BufferSource }, await aesKey(), unhex(ct) as BufferSource);
  return new TextDecoder().decode(pt);
}

/** קוד אקראי לקישור חיבור */
export function randomToken(): string {
  const b = crypto.getRandomValues(new Uint8Array(24));
  return btoa(String.fromCharCode(...b)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
