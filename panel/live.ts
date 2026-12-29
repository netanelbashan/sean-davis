"use server";
/*
 * הפעולות של העריכה בלייב. כולן מתחילות בבדיקה שהמשתמש מחובר, ואף אחת לא סומכת על מה שהדפדפן שלח.
 */
import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import * as db from "@/panel/lib/db";
import { itemPath, str, titleOf } from "@/panel/lib/content";
import type { Change } from "@/panel/lib/changes";
import { HOME_ID, SLUG_RE } from "@/panel/lib/blocks";
import { PAGES } from "@/panel/site/fields";
import { requireAdmin } from "@/panel/lib/auth";
import { advancedFor, LOCKED } from "@/panel/lib/mode";
import { applyField, applyRich, editRow, getPg, mutate, readField, restoreVersion as restore, revOf, saveBlocks, slugProblem, type Result } from "@/panel/lib/edit";
import type { Block } from "@/panel/lib/build";
import { ago, when } from "@/panel/lib/types";

const fresh = () => revalidatePath("/", "layout");
const locked = { ok: false as const, error: LOCKED };

export async function saveField(key: string, value: string): Promise<Result & { label?: string }> {
  const u = await requireAdmin();
  if (typeof key !== "string" || key.length > 120) return { ok: false, error: "שדה לא תקין" };
  const before = await readField(key);
  const r = await applyField(key, value, { name: u.name, source: "live" });
  if (r.ok) fresh();
  return { ...r, label: before?.label };
}

/** הערך שהיה לפני השמירה, בשביל "ביטול" */
export async function fieldValue(key: string): Promise<string | null> {
  await requireAdmin();
  return (await readField(key))?.value ?? null;
}

/** שורה ברשימה (יתרון, שלב): להזיז, למחוק, או להחזיר אחרי ביטול */
export async function rowOp(key: string, op: { move: number } | { remove: true } | { insert: string }): Promise<Result> {
  const u = await requireAdmin();
  if (typeof key !== "string" || key.length > 120 || !op || typeof op !== "object") return { ok: false, error: "שדה לא תקין" };
  const r = await editRow(key, op, { name: u.name, source: "live" });
  if (r.ok) fresh();
  return r;
}

export async function saveRich(key: string, doc: unknown): Promise<Result> {
  const u = await requireAdmin();
  if (typeof key !== "string" || key.length > 120) return { ok: false, error: "שדה לא תקין" };
  const r = await applyRich(key, doc, { name: u.name, source: "live" });
  if (r.ok) fresh();
  return r;
}

/* ---------- העורך: עמוד שלם, שכבות ואלמנטים ---------- */

/** שומר את העמוד מהעורך. בלי רענון של האתר: העורך כבר מציג את מה שנשמר */
export async function saveBuild(pageId: number, blocks: Block[], base: string, sent?: Block[] | null) {
  const u = await requireAdmin();
  if (!(await advancedFor(u.id))) return locked;
  return saveBlocks(Number(pageId), blocks, String(base ?? ""), { name: u.name, source: "live" }, sent);
}

/** העמוד כמו שהוא עכשיו במסד, אחרי שמישהו אחר שינה אותו */
export async function loadBuild(pageId: number): Promise<{ blocks: Block[]; rev: string } | null> {
  await requireAdmin();
  const p = await getPg(Number(pageId));
  return p ? { blocks: p.blocks, rev: revOf(p.blocks) } : null;
}

/** השם, הכתובת והתיאור לגוגל של עמוד שנבנה */
export async function savePageMeta(id: number, input: { title?: string; slug?: string; description?: string }): Promise<Result> {
  const u = await requireAdmin();
  if (!(await advancedFor(u.id))) return locked;
  const p = Number(id) === HOME_ID ? undefined : await db.getPageById(Number(id));
  if (!p) return { ok: false, error: "העמוד לא נמצא" };
  const line = (v: unknown, max: number) => String(v ?? "").replace(/\s+/g, " ").trim().slice(0, max);
  const next = { ...p };
  if (input.title !== undefined) next.title = line(input.title, 80);
  if (!next.title) return { ok: false, error: "לעמוד חייב להיות שם" };
  if (input.description !== undefined) next.description = line(input.description, 300);
  if (input.slug !== undefined && input.slug !== p.slug) {
    next.slug = line(input.slug, 60).toLowerCase();
    const bad = await slugProblem(next.slug, p.id);
    if (bad) return { ok: false, error: bad };
  }
  await mutate({ name: u.name, source: "live" }, `עמוד "${next.title}" · פרטים`, `meta:${p.id}`, () => db.savePage(p.id, next));
  return { ok: true, value: `/${next.slug}` };
}

/* ---------- העמוד שעורכים: פריט (מאמר) או עמוד שנבנה בפאנל ---------- */

export type PageInfo = {
  kind: "item" | "page";
  id: number;
  name: string;
  singular: string;
  published: boolean;
  slug: string;
  base: string;
  /** שדות עם ערכים שחוזרים, כמו "נושא" במאמר: לוחצים במקום להקליד */
  picks: { key: string; label: string; value: string; options: string[] }[];
};

export async function pageInfo(path: string): Promise<PageInfo | null> {
  const u = await requireAdmin();
  const m = String(path).match(/^\/([a-z0-9-]{1,60})(?:\/([a-z0-9-]{1,60}))?\/?$/);
  if (!m) return null;
  if (!m[2]) {
    // פרסום, כתובת ומחיקה של עמוד הם חלק מהעריכה המתקדמת
    if (!(await advancedFor(u.id))) return null;
    const p = await db.getPageBySlug(m[1], { all: true });
    return p ? { kind: "page", id: p.id, name: p.title, singular: "עמוד", published: p.published, slug: p.slug, base: "/", picks: [] } : null;
  }
  const type = await db.getType(m[1]);
  const item = type?.has_pages ? await db.getItemBySlug(type.id, m[2], { all: true }) : undefined;
  if (!type || !item) return null;
  const suggest = type.fields.filter((f) => f.suggest);
  const all = suggest.length ? await db.getItems(type.id, { all: true }) : [];
  return {
    kind: "item",
    id: item.id,
    name: titleOf(item),
    singular: type.singular,
    published: item.published,
    slug: item.slug,
    base: `/${type.slug}/`,
    picks: suggest.map((f) => ({ key: f.key, label: f.label, value: str(item.data[f.key]), options: [...new Set(all.map((i) => str(i.data[f.key])).filter(Boolean))] })),
  };
}

/** פרסום או החזרה לטיוטה, ישר מהעמוד */
export async function publishHere(kind: PageInfo["kind"], id: number, published: boolean): Promise<Result> {
  const u = await requireAdmin();
  const who = { name: u.name, source: "live" as const };
  const n = Number(id);
  if (!Number.isInteger(n)) return { ok: false, error: "לא נמצא" };
  if (kind === "page") {
    if (!(await advancedFor(u.id))) return locked;
    const p = await db.getPageById(n);
    if (!p) return { ok: false, error: "העמוד לא נמצא" };
    await mutate(who, `${published ? "פרסום" : "הסתרת"} העמוד "${p.title}"`, `pub:page:${n}`, () => db.savePage(n, { ...p, published: published === true }));
  } else {
    const i = await db.getItem(n);
    if (!i) return { ok: false, error: "הפריט לא נמצא" };
    await mutate(who, `${published ? "פרסום" : "הסתרת"} "${titleOf(i)}"`, `pub:item:${n}`, () => db.saveItem(n, i.type_id, { ...i, published: published === true }));
  }
  fresh();
  return { ok: true, value: "נשמר" };
}

/** הכתובת של פריט, באנגלית. מחזיר את הכתובת החדשה של העמוד */
export async function setItemSlug(id: number, slug: string): Promise<Result> {
  const u = await requireAdmin();
  const i = Number.isInteger(Number(id)) ? await db.getItem(Number(id)) : undefined;
  const type = i && (await db.getTypeById(i.type_id));
  if (!i || !type) return { ok: false, error: "הפריט לא נמצא" };
  const s = String(slug ?? "").trim().toLowerCase().slice(0, 60);
  if (!SLUG_RE.test(s)) return { ok: false, error: "באנגלית בלבד: אותיות קטנות, מספרים ומקפים" };
  if (await db.itemSlugTaken(type.id, s, i.id)) return { ok: false, error: `כבר יש ${type.singular} עם הכתובת הזאת` };
  await mutate({ name: u.name, source: "live" }, `${type.singular} "${titleOf(i)}" · כתובת`, `slug:item:${i.id}`, () => db.saveItem(i.id, i.type_id, { ...i, slug: s }));
  fresh();
  return { ok: true, value: itemPath(type, { slug: s }) };
}

export async function uploadMedia(form: FormData): Promise<Result> {
  await requireAdmin();
  const file = form.get("file");
  if (!(file instanceof File) || !file.size) return { ok: false, error: "לא נבחרה תמונה" };
  try {
    const url = await db.uploadImage(file, {
      width: Number(form.get("width")) || 0,
      height: Number(form.get("height")) || 0,
      alt: String(form.get("alt") ?? ""),
    });
    return { ok: true, value: url };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "ההעלאה נכשלה" };
  }
}

export async function mediaList() {
  await requireAdmin();
  return db.listMedia();
}

export type VersionItem = { id: number; label: string; who: string; source: string; pinned: boolean; pinName: string; at: string; ago: string; time: number; changes: Change[] };

export async function versionList(opts: { pinned?: boolean; before?: number } = {}): Promise<VersionItem[]> {
  await requireAdmin();
  const list = await db.listVersions({ pinned: opts.pinned, before: opts.before, limit: 40 });
  return list.map((v) => ({
    id: v.id,
    label: v.label,
    who: v.user_name,
    source: v.source,
    pinned: v.pinned,
    pinName: v.pin_name,
    at: when(v.created_at),
    ago: ago(v.created_at),
    time: Date.parse(v.created_at.replace(" ", "T") + "Z"),
    changes: v.changes,
  }));
}

export type Backup = {
  key: string;
  /** "אתמול", "יום ראשון" */
  name: string;
  date: string;
  /** null = האתר היה בדיוק כמו עכשיו */
  id: number | null;
  changes: number;
  launch?: true;
};

/** האתר כמו שעלה לאוויר, ואיך הוא נראה בסוף כל אחד מ-30 הימים האחרונים. יום בלי שינויים שווה ליום שלפניו */
export async function backupList(): Promise<Backup[]> {
  await requireAdmin();
  const b = await db.backupVersions();
  const latest = b.days.at(-1)?.id ?? b.launch?.id;
  const older = b.days[0] ? await db.versionBefore(b.days[0].id) : latest;
  const now = Date.now();
  const out: Backup[] = [];
  const label = (day: string, o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("he-IL", { timeZone: "UTC", ...o }).format(new Date(`${day}T12:00:00Z`));
  for (let i = 1; i <= db.BACKUP_DAYS; i++) {
    const day = db.dayOf(new Date(now - i * 86_400_000));
    if (day < b.since) break;
    const v = b.days.filter((x) => x.day <= day).at(-1);
    const id = v?.id ?? older ?? b.launch?.id ?? null;
    out.push({ key: day, name: i === 1 ? "אתמול" : label(day, { weekday: "long" }), date: label(day, { day: "numeric", month: "long" }), id: id === latest ? null : id, changes: v?.day === day ? v.changes : 0 });
  }
  out.push({ key: "launch", name: "האתר כמו שעלה לאוויר", date: label(b.since, { day: "numeric", month: "long", year: "numeric" }), id: b.launch && b.launch.id !== latest ? b.launch.id : null, changes: 0, launch: true });
  return out;
}

export async function previewVersion(id: number | null): Promise<void> {
  await requireAdmin();
  const c = await cookies();
  if (id && (await db.getVersion(id))) c.set("panel_preview", String(id), { httpOnly: true, sameSite: "lax", path: "/", secure: process.env.NODE_ENV === "production", maxAge: 3600 });
  else c.delete("panel_preview");
  fresh();
}

export async function restoreVersion(id: number): Promise<Result> {
  const u = await requireAdmin();
  const r = await restore(id, { name: u.name, source: "restore" });
  if (r.ok) {
    (await cookies()).delete("panel_preview");
    fresh();
  }
  return r;
}

export async function pinVersion(id: number, pinned: boolean, name = ""): Promise<void> {
  await requireAdmin();
  await db.setPinned(id, pinned, name.trim().slice(0, 60));
}

export async function addNote(input: { path: string; target: string; label: string; body: string }): Promise<Result<number>> {
  const u = await requireAdmin();
  const body = String(input.body ?? "").trim().slice(0, 2000);
  if (!body) return { ok: false, error: "ההערה ריקה" };
  const path = String(input.path ?? "/").slice(0, 200);
  if (!path.startsWith("/")) return { ok: false, error: "עמוד לא תקין" };
  const id = await db.addNote({ path, target: String(input.target ?? "").slice(0, 120), target_label: String(input.label ?? "").slice(0, 120), body, user_name: u.name });
  return { ok: true, value: id };
}

export async function exitEdit(): Promise<void> {
  await requireAdmin();
  const c = await cookies();
  c.delete("panel_edit");
  c.delete("panel_preview");
  fresh();
}

export type PageLink = { name: string; path: string; group: string };

/** כל העמודים שאפשר לעבור אליהם במצב עריכה */
export async function pageLinks(): Promise<PageLink[]> {
  await requireAdmin();
  const [types, pages] = await Promise.all([db.getTypes(), db.getPages({ all: true })]);
  const fixed = Object.entries(PAGES).filter(([k, p]) => k !== "global" && !p.each);
  const items = await Promise.all(types.filter((t) => t.has_pages).map(async (t) => ({ t, list: await db.getItems(t.id, { all: true }) })));
  return [
    ...fixed.map(([, p]) => ({ name: p.name, path: p.path, group: "עמודים" })),
    ...types.filter((t) => t.has_pages && !fixed.some(([, p]) => p.path === `/${t.slug}`)).map((t) => ({ name: t.name, path: `/${t.slug}`, group: "עמודים" })),
    ...pages.map((p) => ({ name: p.published ? p.title : `${p.title} (טיוטה)`, path: `/${p.slug}`, group: "עמודים שבניתם" })),
    ...items.flatMap(({ t, list }) => list.map((i) => ({ name: i.published ? titleOf(i) : `${titleOf(i)} (טיוטה)`, path: itemPath(t, i), group: t.name }))),
  ];
}
