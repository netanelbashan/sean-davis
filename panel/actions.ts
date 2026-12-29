"use server";
/*
 * כל מה שהפאנל משנה עובר מכאן. כל פעולה מתחילה ב-requireAdmin:
 * פעולת שרת היא כתובת שאפשר לקרוא לה מבחוץ, ולא מספיק שהכפתור מוסתר.
 * כל שינוי בתוכן עובר דרך mutate ונרשם בהיסטוריה, כך שאפשר לשחזר גם מחיקה.
 */
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import * as db from "@/panel/lib/db";
import {
  clientIp,
  encrypt,
  endSession,
  hashPassword,
  passwordProblem,
  randomToken,
  requireAdmin,
  sha256,
  startSession,
  verifyPassword,
} from "@/panel/lib/auth";
import { applyContent, applyField, cleanItemData, cleanType, mutate, slugProblem, undelete, type Actor, type Result } from "@/panel/lib/edit";
import { FIELDS, PAGES } from "@/panel/site/fields";
import { designFields } from "@/panel/lib/design";
import { IMAGE_RE, RESERVED_SLUGS, SLUG_RE } from "@/panel/lib/blocks";
import { cloneSection } from "@/panel/lib/build";
import { titleOf, type ContentType, type ItemData } from "@/panel/lib/content";
import { advancedFor, LOCKED, saveMode } from "@/panel/lib/mode";

export type FormState = { error?: string; ok?: string };

const fresh = () => revalidatePath("/", "layout");
const locked = { ok: false as const, error: LOCKED };
const actor = (name: string): Actor => ({ name, source: "panel" });
const str = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");
const posInt = (v: unknown) => {
  const n = Number(v);
  return Number.isInteger(n) && n > 0 ? n : null;
};
const EMAIL_RE = /^[^\s@]{1,64}@[^\s@]{1,190}\.[^\s@]{2,}$/;

/* ---------- כניסה ---------- */

export async function login(_: FormState, f: FormData): Promise<FormState> {
  const ip = await clientIp();
  if (!(await db.attemptsLeft("login", ip, 5))) return { error: "יותר מדי ניסיונות. אפשר לנסות שוב בעוד רבע שעה." };
  if (!(await db.secrets()).secret) return { error: "חסר SESSION_SECRET. מי שבנה את האתר צריך להגדיר אותו." };
  const email = str(f.get("email"), 254).toLowerCase();
  const password = String(f.get("password") ?? "");
  const u = email ? await db.getUserLogin(email) : undefined;
  // גם כשאין משתמש כזה מחשבים גיבוב, כדי שהזמן לא יסגיר אילו מיילים קיימים
  const ok = u ? await verifyPassword(password, u.pass_hash) : (await hashPassword(password), false);
  if (!u || !ok) {
    await db.recordAttempt("login", ip);
    return { error: "המייל או הסיסמה לא נכונים" };
  }
  await db.touchLogin(u.id);
  await startSession(u.id);
  redirect("/admin");
}

/** סיסמה חדשה דרך קישור חד-פעמי. את הקישור יוצר מי שבנה את האתר: scripts/panel-user.mjs --link */
export async function resetPassword(_: FormState, f: FormData): Promise<FormState> {
  const token = String(f.get("t") ?? "");
  const password = String(f.get("password") ?? "");
  if (!/^[\w-]{20,64}$/.test(token)) return { error: "הקישור לא תקין. בקשו קישור חדש ממי שבנה לכם את האתר." };
  const p = passwordProblem(password);
  if (p) return { error: p };
  if (password !== String(f.get("confirm") ?? "")) return { error: "שתי הסיסמאות לא זהות" };
  const userId = await db.takeReset(await sha256(token));
  if (!userId) return { error: "הקישור כבר לא בתוקף. בקשו קישור חדש ממי שבנה לכם את האתר." };
  await db.setUserPassword(userId, await hashPassword(password));
  await db.clearResets(userId);
  await db.touchLogin(userId);
  await startSession(userId);
  redirect("/admin");
}

export async function logout(): Promise<void> {
  await endSession();
  redirect("/admin/login");
}

/* ---------- פניות ---------- */

export async function setInquiryStatus(id: number, status: "new" | "done"): Promise<void> {
  await requireAdmin();
  const i = posInt(id);
  if (i) await db.setInquiryStatus(i, status === "done" ? "done" : "new");
  revalidatePath("/admin", "layout");
}

/* ---------- סוגי תוכן ופריטים ---------- */

export type ItemDraft = { id: number | null; slug: string; data: ItemData; published: boolean };

export async function saveItem(typeSlug: string, d: ItemDraft): Promise<Result<{ id: number; slug: string }>> {
  const u = await requireAdmin();
  const type = await db.getType(str(typeSlug, 40));
  if (!type) return { ok: false, error: "סוג התוכן לא נמצא" };
  const id = d.id === null ? null : posInt(d.id);
  const cur = id ? await db.getItem(id) : undefined;
  if (d.id !== null && (!cur || cur.type_id !== type.id)) return { ok: false, error: "הפריט לא נמצא" };
  const data = cleanItemData(type, d.data && typeof d.data === "object" ? d.data : {});
  if (!data.ok) return data;
  let slug = "";
  if (type.has_pages) {
    slug = str(d.slug, 60).toLowerCase();
    if (!slug) slug = `${type.slug}-${Date.now().toString(36)}`.slice(0, 60);
    if (!SLUG_RE.test(slug)) return { ok: false, error: "הכתובת באנגלית בלבד: אותיות קטנות, מספרים ומקפים" };
    if (await db.itemSlugTaken(type.id, slug, id)) return { ok: false, error: `כבר יש ${type.singular} עם הכתובת הזאת` };
  } else slug = cur?.slug ?? "";
  const title = String(data.value.title);
  const saved = await mutate(actor(u.name), id ? `${type.singular} "${title}"` : `הוספת ${type.singular}: "${title}"`, id ? `item:${id}` : "", () =>
    db.saveItem(id, type.id, { slug, data: data.value, published: d.published === true })
  );
  fresh();
  return { ok: true, value: { id: saved, slug } };
}

/** פריט חדש לסוג עם עמודים: רק שם. נפתח כטיוטה, וכותבים אותו ישר על העמוד שלו */
export async function createItem(typeSlug: string, title: string): Promise<Result<{ path: string }>> {
  await requireAdmin();
  const type = await db.getType(str(typeSlug, 40));
  if (!type?.has_pages) return { ok: false, error: "סוג התוכן לא נמצא" };
  const r = await saveItem(type.slug, { id: null, slug: "", data: { title: str(title, 120) }, published: false });
  return r.ok ? { ok: true, value: { path: `/${type.slug}/${r.value.slug}` } } : r;
}

/** "ביטול" אחרי מחיקה */
export async function undoDelete(kind: "item" | "page" | "type", id: number): Promise<Result> {
  const u = await requireAdmin();
  if (!posInt(id) || !["item", "page", "type"].includes(kind)) return { ok: false, error: "לא נמצא" };
  const r = await undelete(kind, id, actor(u.name));
  if (r.ok) fresh();
  return r;
}

export async function deleteItem(id: number): Promise<Result> {
  const u = await requireAdmin();
  const item = posInt(id) ? await db.getItem(id) : undefined;
  const type = item && (await db.getTypeById(item.type_id));
  if (!item || !type) return { ok: false, error: "הפריט לא נמצא" };
  await mutate(actor(u.name), `מחיקת ${type.singular} "${titleOf(item)}"`, `gone:item:${item.id}`, () => db.deleteItem(item.id));
  fresh();
  return { ok: true, value: "נמחק" };
}

export async function duplicateItem(id: number): Promise<Result<number>> {
  const u = await requireAdmin();
  const item = posInt(id) ? await db.getItem(id) : undefined;
  const type = item && (await db.getTypeById(item.type_id));
  if (!item || !type) return { ok: false, error: "הפריט לא נמצא" };
  let slug = "";
  if (type.has_pages && item.slug) {
    slug = `${item.slug}-copy`.slice(0, 60);
    for (let i = 2; await db.itemSlugTaken(type.id, slug, null); i++) slug = `${item.slug}-copy-${i}`.slice(0, 60);
  }
  const title = `${titleOf(item)} (עותק)`.slice(0, 120);
  const newId = await mutate(actor(u.name), `עותק של "${titleOf(item)}"`, "", () => db.saveItem(null, type.id, { slug, data: { ...item.data, title }, published: false }));
  fresh();
  return { ok: true, value: newId };
}

export async function reorderItems(typeSlug: string, ids: number[]): Promise<Result> {
  const u = await requireAdmin();
  const type = await db.getType(str(typeSlug, 40));
  if (!type) return { ok: false, error: "סוג התוכן לא נמצא" };
  const own = new Set((await db.getItems(type.id, { all: true })).map((i) => i.id));
  const clean_ = (Array.isArray(ids) ? ids : []).map(Number).filter((n) => own.has(n));
  if (clean_.length !== own.size) return { ok: false, error: "הרשימה השתנתה. רעננו ונסו שוב" };
  await mutate(actor(u.name), `סדר חדש · ${type.name}`, `order:${type.id}`, () => db.reorderItems(type.id, clean_));
  fresh();
  return { ok: true, value: "נשמר" };
}

export async function saveType(id: number | null, input: Partial<ContentType>): Promise<Result<string>> {
  const u = await requireAdmin();
  if (!(await advancedFor(u.id))) return locked;
  const cur = id ? await db.getTypeById(Number(id)) : undefined;
  if (id && !cur) return { ok: false, error: "סוג התוכן לא נמצא" };
  const t = cleanType(input, cur);
  if (!t.ok) return t;
  if (!cur && RESERVED_SLUGS.has(t.value.slug)) return { ok: false, error: "הכתובת הזאת כבר תפוסה באתר. בחרו אחרת" };
  if (!cur && (await db.typeSlugTaken(t.value.slug, null))) return { ok: false, error: "כבר יש סוג תוכן עם הכתובת הזאת" };
  if (!cur && (await db.pageSlugTaken(t.value.slug, null))) return { ok: false, error: "כבר יש עמוד עם הכתובת הזאת" };
  await mutate(actor(u.name), cur ? `הגדרות · ${t.value.name}` : `סוג תוכן חדש: ${t.value.name}`, cur ? `type:${cur.id}` : "", () => db.saveType(cur?.id ?? null, t.value));
  fresh();
  return { ok: true, value: t.value.slug };
}

export async function deleteType(id: number): Promise<Result> {
  const u = await requireAdmin();
  if (!(await advancedFor(u.id))) return locked;
  const type = posInt(id) ? await db.getTypeById(id) : undefined;
  if (!type) return { ok: false, error: "סוג התוכן לא נמצא" };
  await mutate(actor(u.name), `מחיקת סוג התוכן "${type.name}"`, `gone:type:${type.id}`, () => db.deleteType(type.id));
  fresh();
  return { ok: true, value: "נמחק" };
}

/* ---------- טקסטים ---------- */

export async function saveTexts(page: string, values: Record<string, string>): Promise<Result<number>> {
  const u = await requireAdmin();
  if (!Object.hasOwn(PAGES, page)) return { ok: false, error: "עמוד לא מוכר" };
  for (const k of Object.keys(values)) if (FIELDS[k]?.page !== page && !(page === "home" && FIELDS[k]?.page === "global")) return { ok: false, error: "שדה לא שייך לעמוד" };
  const r = await applyContent(values, actor(u.name), `טקסטים · ${PAGES[page].name}`, `texts:${page}`);
  if (r.ok) fresh();
  return r;
}

/* ---------- מערכת העיצוב ---------- */

export async function saveDesign(kind: "color" | "rule", id: string, value: string): Promise<Result> {
  const u = await requireAdmin();
  const key = `design.${kind}.${id}`;
  if (typeof id !== "string" || !Object.hasOwn(designFields, key)) return { ok: false, error: "השדה הזה לא קיים" };
  const r = await applyField(`c:${key}`, value, actor(u.name));
  if (r.ok) fresh();
  return r;
}

/* ---------- עמודים שבונים בפאנל ---------- */

/** כתובת לעמוד לפי השם: אנגלית נשארת, מילה מוכרת מתורגמת, וכל השאר page-2. משנים אותה בהגדרות העמוד */
const WORDS: [RegExp, string][] = [
  [/אודות|עלינו|מי אנ|קצת עלי/, "about"],
  [/קשר/, "contact-us"],
  [/שאלות/, "faq"],
  [/מחיר/, "prices"],
  [/גלרי/, "gallery"],
  [/סדנ/, "workshop"],
  [/קורס/, "course"],
  [/המלצ|ממליצ/, "reviews"],
  [/שירות/, "services"],
  [/תודה/, "thanks"],
  [/מבצע/, "sale"],
];
async function newSlug(title: string): Promise<string> {
  const latin = title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 50).replace(/-$/, "");
  const base = (/[a-z]{2}/.test(latin) && latin) || WORDS.find(([re]) => re.test(title))?.[1] || "page";
  for (let i = 1; i < 500; i++) {
    const slug = i === 1 ? base : `${base}-${i}`;
    if (!(await slugProblem(slug, null))) return slug;
  }
  return `page-${Date.now()}`;
}

/** עמוד ריק. מחזיר את הכתובת שלו */
export async function createPage(name: string): Promise<Result<string>> {
  const u = await requireAdmin();
  if (!(await advancedFor(u.id))) return locked;
  const title = str(name, 80);
  if (!title) return { ok: false, error: "חסר שם לעמוד" };
  const slug = await newSlug(title);
  await mutate(actor(u.name), `עמוד חדש: "${title}"`, "", () => db.createPage({ slug, title, description: "", blocks: [], published: false }));
  fresh();
  return { ok: true, value: slug };
}

export async function setPagePublished(id: number, published: boolean): Promise<Result> {
  const u = await requireAdmin();
  if (!(await advancedFor(u.id))) return locked;
  const page = posInt(id) ? await db.getPageById(id) : undefined;
  if (!page) return { ok: false, error: "העמוד לא נמצא" };
  await mutate(actor(u.name), `${published ? "פרסום" : "הסתרת"} העמוד "${page.title}"`, "", () => db.savePage(page.id, { ...page, published }));
  fresh();
  return { ok: true, value: "נשמר" };
}

export async function duplicatePage(id: number): Promise<Result<number>> {
  const u = await requireAdmin();
  if (!(await advancedFor(u.id))) return locked;
  const page = posInt(id) ? await db.getPageById(id) : undefined;
  if (!page) return { ok: false, error: "העמוד לא נמצא" };
  let slug = `${page.slug}-copy`.slice(0, 60);
  for (let i = 2; await db.pageSlugTaken(slug, null); i++) slug = `${page.slug}-copy-${i}`.slice(0, 60);
  const newId = await mutate(actor(u.name), `עותק של העמוד "${page.title}"`, "", () =>
    db.createPage({ ...page, slug, title: `${page.title} (עותק)`, published: false, blocks: page.blocks.map(cloneSection) })
  );
  fresh();
  return { ok: true, value: newId };
}

export async function deletePage(id: number): Promise<Result> {
  const u = await requireAdmin();
  if (!(await advancedFor(u.id))) return locked;
  const page = posInt(id) ? await db.getPageById(id) : undefined;
  if (!page) return { ok: false, error: "העמוד לא נמצא" };
  await mutate(actor(u.name), `מחיקת העמוד "${page.title}"`, `gone:page:${page.id}`, () => db.deletePage(page.id));
  fresh();
  return { ok: true, value: "נמחק" };
}

/* ---------- מדיה ---------- */

export async function saveMediaAlt(url: string, alt: string): Promise<Result> {
  await requireAdmin();
  if (!IMAGE_RE.test(url)) return { ok: false, error: "תמונה לא תקינה" };
  await db.setMediaAlt(url, str(alt, 160));
  return { ok: true, value: "נשמר" };
}

/* ---------- הערות ---------- */

export async function resolveNote(id: number, reply = ""): Promise<void> {
  await requireAdmin();
  if (posInt(id)) await db.resolveNote(id, str(reply, 1000));
  revalidatePath("/admin", "layout");
}

export async function reopenNote(id: number): Promise<void> {
  await requireAdmin();
  if (posInt(id)) await db.reopenNote(id);
  revalidatePath("/admin", "layout");
}

export async function deleteNote(id: number): Promise<void> {
  await requireAdmin();
  if (posInt(id)) await db.deleteNote(id);
  revalidatePath("/admin", "layout");
}

/* ---------- משתמשים ---------- */

export async function addUser(input: { name: string; email: string; password: string }): Promise<Result> {
  await requireAdmin();
  const name = str(input.name, 60);
  const email = str(input.email, 254).toLowerCase();
  if (!name) return { ok: false, error: "חסר שם" };
  if (!EMAIL_RE.test(email)) return { ok: false, error: "המייל לא תקין" };
  const p = passwordProblem(String(input.password ?? ""));
  if (p) return { ok: false, error: p };
  if (await db.getUserLogin(email)) return { ok: false, error: "כבר יש מנהל עם המייל הזה" };
  await db.createUser(name, email, await hashPassword(input.password));
  revalidatePath("/admin/users");
  return { ok: true, value: "נוסף" };
}

export async function removeUser(id: number): Promise<Result> {
  const me = await requireAdmin();
  if (id === me.id) return { ok: false, error: "אי אפשר למחוק את עצמכם" };
  if ((await db.countUsers()) <= 1) return { ok: false, error: "חייב להישאר לפחות מנהל אחד" };
  await db.deleteUser(id);
  await saveMode(id, false);
  revalidatePath("/admin/users");
  return { ok: true, value: "נמחק" };
}

export async function changeMyPassword(input: { current: string; next: string }): Promise<Result> {
  const me = await requireAdmin();
  const hash = await db.getUserHash(me.id);
  if (!hash || !(await verifyPassword(String(input.current ?? ""), hash))) return { ok: false, error: "הסיסמה הנוכחית לא נכונה" };
  const p = passwordProblem(String(input.next ?? ""));
  if (p) return { ok: false, error: p };
  await db.setUserPassword(me.id, await hashPassword(input.next));
  return { ok: true, value: "הסיסמה הוחלפה" };
}

/** המתג ליד השם: עריכה בטוחה או מתקדמת. לכל מנהל בנפרד */
export async function setMode(advanced: boolean): Promise<Result> {
  const me = await requireAdmin();
  await saveMode(me.id, advanced === true);
  revalidatePath("/admin", "layout");
  return { ok: true, value: "נשמר" };
}

export async function renameMe(name: string): Promise<Result> {
  const me = await requireAdmin();
  const n = str(name, 60);
  if (!n) return { ok: false, error: "חסר שם" };
  await db.setUserName(me.id, n);
  revalidatePath("/admin", "layout");
  return { ok: true, value: "נשמר" };
}

/* ---------- חיבור לקלוד ---------- */

/** קישור חיבור חדש. הקוד המלא מוצג פעם אחת בלבד, ובמסד נשמר רק הגיבוב שלו */
export async function createToken(label: string): Promise<Result<string>> {
  const me = await requireAdmin();
  const token = randomToken();
  await db.addToken(me.id, await sha256(token), str(label, 60) || "קלוד");
  revalidatePath("/admin/claude");
  return { ok: true, value: token };
}

export async function revokeToken(id: number): Promise<void> {
  await requireAdmin();
  if (posInt(id)) await db.deleteToken(id);
  revalidatePath("/admin/claude");
}

export async function saveApiKey(key: string): Promise<Result> {
  await requireAdmin();
  const k = String(key ?? "").trim();
  if (!/^sk-ant-[\w-]{20,200}$/.test(k)) return { ok: false, error: "זה לא נראה כמו מפתח של Anthropic. הוא מתחיל ב-sk-ant-" };
  await db.setSetting("anthropic_key", await encrypt(k));
  await db.setSetting("anthropic_key_tail", k.slice(-4));
  revalidatePath("/admin", "layout");
  return { ok: true, value: "נשמר" };
}

export async function removeApiKey(): Promise<void> {
  await requireAdmin();
  await db.setSetting("anthropic_key", null);
  await db.setSetting("anthropic_key_tail", null);
  revalidatePath("/admin", "layout");
}
