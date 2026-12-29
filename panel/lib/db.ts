/*
 * הדלת האחת: כל הפאנל והאתר קוראים וכותבים נתונים רק מכאן.
 * המסד הוא D1 של קלאודפלייר. התמונות נשמרות בו, או ב-R2 אם מחובר דלי בשם MEDIA.
 * כל הטבלאות מתחילות ב-panel_, כדי לא להתנגש בטבלאות שכבר יש לאתר.
 */
import { getCloudflareContext } from "@opennextjs/cloudflare";
import { upgradeBlocks } from "@/panel/lib/blocks";
import type { InquiryRow, Media, NewInquiry, Note, Page, Snapshot, User, Version } from "@/panel/lib/types";
import type { ContentType, Item, ItemData } from "@/panel/lib/content";

export type { ContentType, Item, Media, Note, Page, Snapshot, User, Version };

/* רק מה שהפאנל צריך מקלאודפלייר, כדי לא להיות תלויים בקובץ הטיפוסים של הפרויקט */
type Stmt = {
  bind(...v: unknown[]): Stmt;
  run(): Promise<unknown>;
  first<T>(): Promise<T | null>;
  all<T>(): Promise<{ results: T[] }>;
};
type Database = { prepare(sql: string): Stmt; batch(s: Stmt[]): Promise<{ results: unknown[] }[]> };
type Bucket = {
  put(key: string, body: ArrayBuffer, o: { httpMetadata: { contentType: string } }): Promise<unknown>;
  get(key: string): Promise<{ body: ReadableStream; httpMetadata?: { contentType?: string } } | null>;
};
type PanelEnv = { DB?: Database; MEDIA?: Bucket; SESSION_SECRET?: string };

const env = async () => (await getCloudflareContext({ async: true })).env as unknown as PanelEnv;
const db = async (): Promise<Database> => {
  const d = (await env()).DB;
  if (!d) throw new Error("אין חיבור למסד: חסר DB תחת d1_databases ב-wrangler.jsonc");
  return d;
};

/** לקבצים אחרים של הפאנל שיש להם טבלאות משלהם (visits.ts) */
export const database = db;

type TypeRow = Omit<ContentType, "fields" | "has_pages"> & { fields: string; has_pages: number };
const toType = (t: TypeRow): ContentType => ({ id: t.id, slug: t.slug, name: t.name, singular: t.singular, icon: t.icon, fields: JSON.parse(t.fields || "[]"), has_pages: t.has_pages === 1, sort: t.sort });
type ItemRow = Omit<Item, "data" | "published"> & { data: string; published: number };
const toItem = (i: ItemRow): Item => ({ id: i.id, type_id: i.type_id, slug: i.slug, data: JSON.parse(i.data || "{}"), published: i.published === 1, sort: i.sort, updated_at: i.updated_at });

type PageRow = Omit<Page, "blocks" | "published"> & { blocks: string; published: number };
const toPage = (p: PageRow): Page => ({ ...p, blocks: upgradeBlocks(JSON.parse(p.blocks || "[]")), published: p.published === 1 });

/* ---------- טקסטים ---------- */

/** רק מה שנערך. הערכים ההתחלתיים ב-panel/site/fields.ts */
export async function getContentMap(): Promise<Record<string, string>> {
  const { results } = await (await db()).prepare("SELECT key, value FROM panel_content").all<{ key: string; value: string }>();
  return Object.fromEntries(results.map((r) => [r.key, r.value]));
}

/** value=null מחזיר את השדה לברירת המחדל */
export async function setContent(key: string, value: string | null): Promise<void> {
  const d = await db();
  if (value === null) await d.prepare("DELETE FROM panel_content WHERE key = ?1").bind(key).run();
  else
    await d
      .prepare("INSERT INTO panel_content (key, value) VALUES (?1, ?2) ON CONFLICT(key) DO UPDATE SET value = ?2, updated_at = datetime('now')")
      .bind(key, value)
      .run();
}

/* ---------- סוגי תוכן ---------- */

export async function getTypes(): Promise<ContentType[]> {
  const { results } = await (await db()).prepare("SELECT * FROM panel_content_types ORDER BY sort, id").all<TypeRow>();
  return results.map(toType);
}

export async function getType(slug: string): Promise<ContentType | undefined> {
  const t = await (await db()).prepare("SELECT * FROM panel_content_types WHERE slug = ?1").bind(slug).first<TypeRow>();
  return t ? toType(t) : undefined;
}

export async function getTypeById(id: number): Promise<ContentType | undefined> {
  const t = await (await db()).prepare("SELECT * FROM panel_content_types WHERE id = ?1").bind(id).first<TypeRow>();
  return t ? toType(t) : undefined;
}

export type TypeInput = Omit<ContentType, "id" | "sort">;

export async function saveType(id: number | null, t: TypeInput): Promise<number> {
  const d = await db();
  const vals = [t.slug, t.name, t.singular, t.icon, JSON.stringify(t.fields), t.has_pages ? 1 : 0];
  if (id) {
    await d.prepare("UPDATE panel_content_types SET slug=?1, name=?2, singular=?3, icon=?4, fields=?5, has_pages=?6 WHERE id=?7").bind(...vals, id).run();
    return id;
  }
  const row = await d
    .prepare("INSERT INTO panel_content_types (slug, name, singular, icon, fields, has_pages, sort) VALUES (?1, ?2, ?3, ?4, ?5, ?6, (SELECT COALESCE(MAX(sort), 0) + 1 FROM panel_content_types)) RETURNING id")
    .bind(...vals)
    .first<{ id: number }>();
  return row!.id;
}

export async function typeSlugTaken(slug: string, exceptId: number | null): Promise<boolean> {
  return !!(await (await db()).prepare("SELECT id FROM panel_content_types WHERE slug = ?1 AND id != ?2").bind(slug, exceptId ?? 0).first());
}

/** מוחק את הסוג ואת כל הפריטים שלו. אפשר לשחזר מההיסטוריה */
export async function deleteType(id: number): Promise<void> {
  const d = await db();
  await d.batch([d.prepare("DELETE FROM panel_items WHERE type_id = ?1").bind(id), d.prepare("DELETE FROM panel_content_types WHERE id = ?1").bind(id)]);
}

/* ---------- פריטים ---------- */

export async function getItems(typeId: number, opts: { all?: boolean } = {}): Promise<Item[]> {
  const { results } = await (await db())
    .prepare(`SELECT * FROM panel_items WHERE type_id = ?1 ${opts.all ? "" : "AND published = 1"} ORDER BY sort, id`)
    .bind(typeId)
    .all<ItemRow>();
  return results.map(toItem);
}

/** כל הפריטים של כל הסוגים, לדשבורד */
export async function allItems(): Promise<Item[]> {
  const { results } = await (await db()).prepare("SELECT * FROM panel_items ORDER BY id").all<ItemRow>();
  return results.map(toItem);
}

export async function getItem(id: number): Promise<Item | undefined> {
  const r = await (await db()).prepare("SELECT * FROM panel_items WHERE id = ?1").bind(id).first<ItemRow>();
  return r ? toItem(r) : undefined;
}

export async function getItemBySlug(typeId: number, slug: string, opts: { all?: boolean } = {}): Promise<Item | undefined> {
  const r = await (await db())
    .prepare(`SELECT * FROM panel_items WHERE type_id = ?1 AND slug = ?2 ${opts.all ? "" : "AND published = 1"}`)
    .bind(typeId, slug)
    .first<ItemRow>();
  return r ? toItem(r) : undefined;
}

export type ItemInput = { slug: string; data: ItemData; published: boolean };

/** מחזיר את המזהה של הפריט. פריט חדש נכנס לסוף הרשימה */
export async function saveItem(id: number | null, typeId: number, i: ItemInput): Promise<number> {
  const d = await db();
  if (id) {
    await d
      .prepare("UPDATE panel_items SET slug=?1, data=?2, published=?3, updated_at=datetime('now') WHERE id=?4")
      .bind(i.slug, JSON.stringify(i.data), i.published ? 1 : 0, id)
      .run();
    return id;
  }
  const row = await d
    .prepare("INSERT INTO panel_items (type_id, slug, data, published, sort) VALUES (?1, ?2, ?3, ?4, (SELECT COALESCE(MAX(sort), 0) + 1 FROM panel_items WHERE type_id = ?1)) RETURNING id")
    .bind(typeId, i.slug, JSON.stringify(i.data), i.published ? 1 : 0)
    .first<{ id: number }>();
  return row!.id;
}

export async function itemSlugTaken(typeId: number, slug: string, exceptId: number | null): Promise<boolean> {
  return !!(await (await db()).prepare("SELECT id FROM panel_items WHERE type_id = ?1 AND slug = ?2 AND id != ?3").bind(typeId, slug, exceptId ?? 0).first());
}

export async function deleteItem(id: number): Promise<void> {
  await (await db()).prepare("DELETE FROM panel_items WHERE id = ?1").bind(id).run();
}

/** מחזיר שורות שנמחקו, עם אותו מזהה ובאותו מקום */
export async function putBack(rows: { type?: ContentType; items?: Item[]; page?: Page }): Promise<void> {
  const d = await db();
  const st: Stmt[] = [];
  const t = rows.type;
  if (t)
    st.push(
      d
        .prepare("INSERT INTO panel_content_types (id, slug, name, singular, icon, fields, has_pages, sort) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8)")
        .bind(t.id, t.slug, t.name, t.singular, t.icon, JSON.stringify(t.fields), t.has_pages ? 1 : 0, t.sort ?? 0)
    );
  for (const i of rows.items ?? [])
    st.push(
      d
        .prepare("INSERT INTO panel_items (id, type_id, slug, data, published, sort) VALUES (?1, ?2, ?3, ?4, ?5, ?6)")
        .bind(i.id, i.type_id, i.slug, JSON.stringify(i.data), i.published ? 1 : 0, i.sort ?? 0)
    );
  const p = rows.page;
  if (p)
    st.push(
      d
        .prepare("INSERT INTO panel_pages (id, slug, title, description, blocks, published, sort) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7)")
        .bind(p.id, p.slug, p.title, p.description, JSON.stringify(p.blocks), p.published ? 1 : 0, p.sort ?? 0)
    );
  if (st.length) await d.batch(st);
}

/** סדר חדש לפריטים של סוג אחד, לפי רשימת המזהים */
export async function reorderItems(typeId: number, ids: number[]): Promise<void> {
  const d = await db();
  await d.batch(ids.map((id, i) => d.prepare("UPDATE panel_items SET sort = ?1 WHERE id = ?2 AND type_id = ?3").bind(i, id, typeId)));
}

/** כמה פריטים יש בכל סוג (לתפריט ולסקירה) */
export async function countItems(opts: { published?: boolean } = {}): Promise<Record<number, number>> {
  const { results } = await (await db()).prepare(`SELECT type_id, COUNT(*) AS n FROM panel_items ${opts.published ? "WHERE published = 1" : ""} GROUP BY type_id`).all<{ type_id: number; n: number }>();
  return Object.fromEntries(results.map((r) => [r.type_id, r.n]));
}

/* ---------- עמודים שנבנו בפאנל ---------- */

export async function getPages(opts: { all?: boolean } = {}): Promise<Page[]> {
  const where = opts.all ? "" : "WHERE published = 1";
  const { results } = await (await db()).prepare(`SELECT * FROM panel_pages ${where} ORDER BY sort, id`).all<PageRow>();
  return results.map(toPage);
}

export async function getPageBySlug(slug: string, opts: { all?: boolean } = {}): Promise<Page | undefined> {
  const p = await (await db())
    .prepare(`SELECT * FROM panel_pages WHERE slug = ?1 ${opts.all ? "" : "AND published = 1"}`)
    .bind(slug)
    .first<PageRow>();
  return p ? toPage(p) : undefined;
}

export async function getPageById(id: number): Promise<Page | undefined> {
  const p = await (await db()).prepare("SELECT * FROM panel_pages WHERE id = ?1").bind(id).first<PageRow>();
  return p ? toPage(p) : undefined;
}

export type PageInput = Omit<Page, "id" | "sort" | "updated_at">;

export async function createPage(p: PageInput): Promise<number> {
  const row = await (await db())
    .prepare(
      "INSERT INTO panel_pages (slug, title, description, blocks, published, sort) VALUES (?1, ?2, ?3, ?4, ?5, (SELECT COALESCE(MAX(sort), 0) + 1 FROM panel_pages)) RETURNING id"
    )
    .bind(p.slug, p.title, p.description, JSON.stringify(p.blocks), p.published ? 1 : 0)
    .first<{ id: number }>();
  return row!.id;
}

export async function savePage(id: number, p: PageInput): Promise<void> {
  await (await db())
    .prepare("UPDATE panel_pages SET slug=?1, title=?2, description=?3, blocks=?4, published=?5, updated_at=datetime('now') WHERE id=?6")
    .bind(p.slug, p.title, p.description, JSON.stringify(p.blocks), p.published ? 1 : 0, id)
    .run();
}

export async function pageSlugTaken(slug: string, exceptId: number | null): Promise<boolean> {
  return !!(await (await db()).prepare("SELECT id FROM panel_pages WHERE slug = ?1 AND id != ?2").bind(slug, exceptId ?? 0).first());
}

export async function deletePage(id: number): Promise<void> {
  await (await db()).prepare("DELETE FROM panel_pages WHERE id = ?1").bind(id).run();
}

/* ---------- פניות מהאתר ---------- */

export async function saveInquiry(o: NewInquiry): Promise<void> {
  await (await db())
    .prepare("INSERT INTO panel_inquiries (name, phone, email, subject, message, details) VALUES (?1, ?2, ?3, ?4, ?5, ?6)")
    .bind(o.name, o.phone, o.email, o.subject, o.message, JSON.stringify(o.details))
    .run();
}

export async function getInquiries(): Promise<InquiryRow[]> {
  const { results } = await (await db()).prepare("SELECT * FROM panel_inquiries ORDER BY id DESC LIMIT 200").all<Omit<InquiryRow, "details"> & { details: string }>();
  return results.map((r) => ({ ...r, details: JSON.parse(r.details || "[]") }));
}

export async function countNewInquiries(): Promise<number> {
  const r = await (await db()).prepare("SELECT COUNT(*) AS n FROM panel_inquiries WHERE status = 'new'").first<{ n: number }>();
  return r?.n ?? 0;
}

export async function setInquiryStatus(id: number, status: InquiryRow["status"]): Promise<void> {
  await (await db()).prepare("UPDATE panel_inquiries SET status = ?1 WHERE id = ?2").bind(status, id).run();
}

/* ---------- תמונות: נשמרות במסד, או ב-R2 אם מחובר, ומוגשות מ-/media ---------- */

const IMAGE_TYPES: Record<string, string> = { "image/webp": "webp", "image/jpeg": "jpg", "image/png": "png" };
const MAX_R2 = 6 * 1024 * 1024;
const MAX_DB = 1.4 * 1024 * 1024; // שורה במסד היא עד 2MB, והתמונה נשמרת כטקסט שגדול ממנה בשליש

/** בודק את תחילת הקובץ עצמו. הסוג שהדפדפן מצהיר עליו לא מספיק */
function sniff(b: Uint8Array): string {
  const at = (i: number, s: string) => [...s].every((c, k) => b[i + k] === c.charCodeAt(0));
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "image/jpeg";
  if (b[0] === 0x89 && at(1, "PNG")) return "image/png";
  if (at(0, "RIFF") && at(8, "WEBP")) return "image/webp";
  return "";
}

export async function uploadImage(file: File, meta: { width?: number; height?: number; alt?: string } = {}): Promise<string> {
  const { MEDIA } = await env();
  if (file.size > (MEDIA ? MAX_R2 : MAX_DB)) throw new Error(`התמונה גדולה מדי: עד ${MEDIA ? "6MB" : "1.4MB"}`);
  const body = await file.arrayBuffer();
  const type = sniff(new Uint8Array(body));
  const ext = IMAGE_TYPES[type];
  if (!ext) throw new Error("רק תמונות webp, jpg או png");
  const key = `${new Date().toISOString().slice(0, 10)}/${crypto.randomUUID()}.${ext}`;
  if (MEDIA) await MEDIA.put(key, body, { httpMetadata: { contentType: type } });
  else await (await db()).prepare("INSERT INTO panel_files (key, type, body) VALUES (?1, ?2, ?3)").bind(key, type, Buffer.from(body).toString("base64")).run();
  const url = `/media/${key}`;
  const name = (file.name || "").replace(/\.[^.]+$/, "").slice(0, 80);
  await (await db())
    .prepare("INSERT INTO panel_media (url, name, alt, width, height) VALUES (?1, ?2, ?3, ?4, ?5)")
    .bind(url, name, (meta.alt ?? "").slice(0, 160), Math.round(meta.width ?? 0), Math.round(meta.height ?? 0))
    .run();
  return url;
}

export async function getImage(key: string): Promise<{ body: BodyInit; type: string } | null> {
  const { MEDIA } = await env();
  const o = MEDIA ? await MEDIA.get(key) : null;
  if (o) return { body: o.body, type: o.httpMetadata?.contentType ?? "application/octet-stream" };
  const r = await (await db()).prepare("SELECT type, body FROM panel_files WHERE key = ?1").bind(key).first<{ type: string; body: string }>();
  return r ? { body: new Uint8Array(Buffer.from(r.body, "base64")), type: r.type } : null;
}

export async function listMedia(): Promise<Media[]> {
  const { results } = await (await db()).prepare("SELECT * FROM panel_media ORDER BY created_at DESC LIMIT 500").all<Media>();
  return results;
}

export async function setMediaAlt(url: string, alt: string): Promise<void> {
  await (await db()).prepare("UPDATE panel_media SET alt = ?1 WHERE url = ?2").bind(alt, url).run();
}

/* ---------- משתמשים ---------- */

export async function countUsers(): Promise<number> {
  const r = await (await db()).prepare("SELECT COUNT(*) AS n FROM panel_users").first<{ n: number }>();
  return r?.n ?? 0;
}

export async function listUsers(): Promise<User[]> {
  const { results } = await (await db()).prepare("SELECT id, name, email, created_at, last_login FROM panel_users ORDER BY id").all<User>();
  return results;
}

export async function getUserById(id: number): Promise<User | undefined> {
  return (await (await db()).prepare("SELECT id, name, email FROM panel_users WHERE id = ?1").bind(id).first<User>()) ?? undefined;
}

export async function getUserLogin(email: string): Promise<(User & { pass_hash: string }) | undefined> {
  return (await (await db()).prepare("SELECT id, name, email, pass_hash FROM panel_users WHERE email = ?1").bind(email).first<User & { pass_hash: string }>()) ?? undefined;
}

/* ---------- איפוס סיסמה ---------- */

/** האם הקישור עדיין בתוקף (בלי לנצל אותו). מחזיר את המשתמש */
export async function peekReset(tokenHash: string): Promise<User | undefined> {
  return (
    (await (await db())
      .prepare("SELECT u.id, u.name, u.email FROM panel_password_resets r JOIN panel_users u ON u.id = r.user_id WHERE r.token_hash = ?1 AND r.used_at IS NULL AND r.expires_at > datetime('now')")
      .bind(tokenHash)
      .first<User>()) ?? undefined
  );
}

/** מנצל את הקישור: מסמן אותו כמשומש באותה פקודה, כך ששתי לחיצות במקביל לא יעברו שתיהן */
export async function takeReset(tokenHash: string): Promise<number | undefined> {
  const r = await (await db())
    .prepare("UPDATE panel_password_resets SET used_at = datetime('now') WHERE token_hash = ?1 AND used_at IS NULL AND expires_at > datetime('now') RETURNING user_id")
    .bind(tokenHash)
    .first<{ user_id: number }>();
  return r?.user_id;
}

/** אחרי שינוי סיסמה, כל קישור אחר שנשלח לאותו משתמש מת */
export async function clearResets(userId: number): Promise<void> {
  await (await db()).prepare("DELETE FROM panel_password_resets WHERE user_id = ?1").bind(userId).run();
}

export async function getUserHash(id: number): Promise<string | undefined> {
  return (await (await db()).prepare("SELECT pass_hash FROM panel_users WHERE id = ?1").bind(id).first<{ pass_hash: string }>())?.pass_hash;
}

export async function createUser(name: string, email: string, passHash: string): Promise<number> {
  const r = await (await db())
    .prepare("INSERT INTO panel_users (name, email, pass_hash) VALUES (?1, ?2, ?3) RETURNING id")
    .bind(name, email, passHash)
    .first<{ id: number }>();
  return r!.id;
}

export async function setUserPassword(id: number, passHash: string): Promise<void> {
  await (await db()).prepare("UPDATE panel_users SET pass_hash = ?1 WHERE id = ?2").bind(passHash, id).run();
}

export async function setUserName(id: number, name: string): Promise<void> {
  await (await db()).prepare("UPDATE panel_users SET name = ?1 WHERE id = ?2").bind(name, id).run();
}

export async function deleteUser(id: number): Promise<void> {
  const d = await db();
  await d.batch([d.prepare("DELETE FROM panel_mcp_tokens WHERE user_id = ?1").bind(id), d.prepare("DELETE FROM panel_users WHERE id = ?1").bind(id)]);
}

export async function touchLogin(id: number): Promise<void> {
  await (await db()).prepare("UPDATE panel_users SET last_login = datetime('now') WHERE id = ?1").bind(id).run();
}

/* ---------- היסטוריה: כל שינוי הוא גרסה עם צילום מלא ---------- */

export async function buildSnapshot(): Promise<Snapshot> {
  const d = await db();
  const [content, types, items, pages] = await d.batch([
    d.prepare("SELECT key, value FROM panel_content"),
    d.prepare("SELECT * FROM panel_content_types ORDER BY sort, id"),
    d.prepare("SELECT * FROM panel_items ORDER BY type_id, sort, id"),
    d.prepare("SELECT * FROM panel_pages ORDER BY sort, id"),
  ]);
  return {
    v: 1,
    content: Object.fromEntries((content.results as { key: string; value: string }[]).map((r) => [r.key, r.value])),
    types: (types.results as TypeRow[]).map(toType),
    // בלי תאריך העדכון: שני צילומים של אותו אתר צריכים להיות זהים
    items: (items.results as ItemRow[]).map((r) => ({ ...toItem(r), updated_at: undefined })),
    pages: (pages.results as PageRow[]).map((r) => ({ ...toPage(r), updated_at: undefined })),
  };
}

/** כותב צילום חזרה למסד, הכל או כלום */
export async function applySnapshot(s: Snapshot): Promise<void> {
  const d = await db();
  const st: Stmt[] = [d.prepare("DELETE FROM panel_content"), d.prepare("DELETE FROM panel_items"), d.prepare("DELETE FROM panel_content_types"), d.prepare("DELETE FROM panel_pages")];
  for (const [k, v] of Object.entries(s.content)) st.push(d.prepare("INSERT INTO panel_content (key, value) VALUES (?1, ?2)").bind(k, v));
  s.types.forEach((t, i) =>
    st.push(
      d
        .prepare("INSERT INTO panel_content_types (id, slug, name, singular, icon, fields, has_pages, sort) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8)")
        .bind(t.id, t.slug, t.name, t.singular, t.icon, JSON.stringify(t.fields), t.has_pages ? 1 : 0, t.sort ?? i)
    )
  );
  s.items.forEach((it, i) =>
    st.push(
      d
        .prepare("INSERT INTO panel_items (id, type_id, slug, data, published, sort) VALUES (?1, ?2, ?3, ?4, ?5, ?6)")
        .bind(it.id, it.type_id, it.slug, JSON.stringify(it.data), it.published ? 1 : 0, it.sort ?? i)
    )
  );
  s.pages.forEach((p, i) =>
    st.push(
      d
        .prepare("INSERT INTO panel_pages (id, slug, title, description, blocks, published, sort) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7)")
        .bind(p.id, p.slug, p.title, p.description, JSON.stringify(p.blocks), p.published ? 1 : 0, p.sort ?? i)
    )
  );
  await d.batch(st);
}

type VersionRow = Omit<Version, "pinned" | "changes"> & { pinned: number; merge_key: string; changes: string };
const VERSION = "id, label, user_name, source, pinned, pin_name, created_at, changes";
const toVersion = (v: VersionRow): Version => ({ id: v.id, label: v.label, user_name: v.user_name, source: v.source, pinned: v.pinned === 1, pin_name: v.pin_name, created_at: v.created_at, changes: JSON.parse(v.changes || "[]") });

export async function countVersions(): Promise<number> {
  const r = await (await db()).prepare("SELECT COUNT(*) AS n FROM panel_versions").first<{ n: number }>();
  return r?.n ?? 0;
}

export async function latestVersion(): Promise<(Version & { merge_key: string; age: number }) | undefined> {
  const r = await (await db())
    .prepare(`SELECT ${VERSION}, merge_key, (julianday('now') - julianday(created_at)) * 86400 AS age FROM panel_versions ORDER BY id DESC LIMIT 1`)
    .first<VersionRow & { age: number }>();
  return r ? { ...toVersion(r), merge_key: r.merge_key, age: r.age } : undefined;
}

export async function insertVersion(v: { label: string; user_name: string; source: string; merge_key: string; snapshot: Snapshot; changes?: Version["changes"] }): Promise<number> {
  const r = await (await db())
    .prepare("INSERT INTO panel_versions (label, user_name, source, merge_key, snapshot, changes) VALUES (?1, ?2, ?3, ?4, ?5, ?6) RETURNING id")
    .bind(v.label, v.user_name, v.source, v.merge_key, JSON.stringify(v.snapshot), JSON.stringify(v.changes ?? []))
    .first<{ id: number }>();
  return r!.id;
}

/** כמה עריכות רצופות באותו שדה נכנסות לגרסה אחת */
export async function refreshVersion(id: number, snapshot: Snapshot, label: string, changes: Version["changes"]): Promise<void> {
  await (await db())
    .prepare("UPDATE panel_versions SET snapshot = ?1, label = ?2, changes = ?4, created_at = datetime('now') WHERE id = ?3")
    .bind(JSON.stringify(snapshot), label, id, JSON.stringify(changes))
    .run();
}

export async function listVersions(opts: { pinned?: boolean; limit?: number; before?: number } = {}): Promise<Version[]> {
  const where: string[] = [];
  const args: unknown[] = [];
  if (opts.pinned) where.push("pinned = 1");
  if (opts.before) {
    args.push(opts.before);
    where.push(`id < ?${args.length}`);
  }
  args.push(Math.min(opts.limit ?? 60, 200));
  const sql = `SELECT ${VERSION} FROM panel_versions ${where.length ? "WHERE " + where.join(" AND ") : ""} ORDER BY id DESC LIMIT ?${args.length}`;
  const { results } = await (await db())
    .prepare(sql)
    .bind(...args)
    .all<VersionRow>();
  return results.map(toVersion);
}

/** האם הגרסה הזאת היא בדיוק האתר כמו שהוא בצילום */
export async function isVersion(id: number, s: Snapshot): Promise<boolean> {
  return !!(await (await db()).prepare("SELECT 1 FROM panel_versions WHERE id = ?1 AND snapshot = ?2").bind(id, JSON.stringify(s)).first());
}

/** שינוי שבוטל מיד לא משאיר שורה בהיסטוריה */
export async function dropVersion(id: number): Promise<void> {
  await (await db()).prepare("DELETE FROM panel_versions WHERE id = ?1 AND pinned = 0").bind(id).run();
}

export async function getVersion(id: number): Promise<Version | undefined> {
  const r = await (await db()).prepare(`SELECT ${VERSION} FROM panel_versions WHERE id = ?1`).bind(id).first<VersionRow>();
  return r ? toVersion(r) : undefined;
}

export async function getVersionSnapshot(id: number): Promise<Snapshot | undefined> {
  const r = await (await db()).prepare("SELECT snapshot FROM panel_versions WHERE id = ?1").bind(id).first<{ snapshot: string }>();
  return r ? (JSON.parse(r.snapshot) as Snapshot) : undefined;
}

export async function setPinned(id: number, pinned: boolean, name: string): Promise<void> {
  await (await db()).prepare("UPDATE panel_versions SET pinned = ?1, pin_name = ?2 WHERE id = ?3").bind(pinned ? 1 : 0, name, id).run();
}

/** היום לפי שעון ישראל, 2026-12-28 */
export const dayOf = (d: Date) => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jerusalem" }).format(d);
const at = (sql: string) => new Date(sql.replace(" ", "T") + "Z");
export const BACKUP_DAYS = 30;

/** הגרסה הראשונה (האתר כמו שעלה), והגרסה האחרונה של כל יום. מזה בנויים הגיבויים */
export async function backupVersions(): Promise<{ launch?: { id: number; created_at: string }; days: { day: string; id: number; changes: number }[]; since: string }> {
  const d = await db();
  const [first, rows, user] = (await d.batch([
    d.prepare("SELECT id, created_at, source FROM panel_versions ORDER BY id LIMIT 1"),
    d.prepare("SELECT id, created_at, source FROM panel_versions WHERE created_at > datetime('now', ?1) ORDER BY id").bind(`-${BACKUP_DAYS + 2} days`),
    d.prepare("SELECT 0 AS id, MIN(created_at) AS created_at, '' AS source FROM panel_users"),
  ])) as { results: { id: number; created_at: string; source: string }[] }[];
  const days = new Map<string, { day: string; id: number; changes: number }>();
  for (const v of rows.results) {
    const day = dayOf(at(v.created_at));
    const x = days.get(day) ?? { day, id: v.id, changes: 0 };
    days.set(day, { day, id: v.id, changes: x.changes + (v.source === "start" ? 0 : 1) });
  }
  const launch = first.results[0];
  const since = [launch?.created_at, user.results[0]?.created_at].filter((x): x is string => !!x).sort()[0];
  return { launch, days: [...days.values()], since: dayOf(since ? at(since) : new Date()) };
}

/** שומרים 400 גרסאות אחרונות, כל מה שסומן בסימניה, את הגרסה הראשונה, ואת האחרונה של כל אחד מ-30 הימים האחרונים */
export async function pruneVersions(): Promise<void> {
  const d = await db();
  const { results } = await d.prepare("SELECT id FROM panel_versions WHERE pinned = 0 AND id < (SELECT id FROM panel_versions ORDER BY id DESC LIMIT 1 OFFSET 400)").all<{ id: number }>();
  if (!results.length) return;
  const b = await backupVersions();
  const keep = new Set([b.launch?.id, ...b.days.map((x) => x.id)]);
  // הגרסה שלפני החלון של 30 יום היא המצב של הימים השקטים שבתחילתו
  const firstDay = b.days[0]?.id;
  if (firstDay) keep.add(Math.max(0, ...results.map((r) => r.id).filter((id) => id < firstDay)));
  const gone = results.map((r) => r.id).filter((id) => !keep.has(id));
  if (gone.length) await d.prepare("DELETE FROM panel_versions WHERE id IN (SELECT value FROM json_each(?1))").bind(JSON.stringify(gone)).run();
}

/** הגרסה האחרונה שלפני היום הזה */
export async function versionBefore(id: number): Promise<number | undefined> {
  return (await (await db()).prepare("SELECT id FROM panel_versions WHERE id < ?1 ORDER BY id DESC LIMIT 1").bind(id).first<{ id: number }>())?.id;
}

/* ---------- הערות ---------- */

export async function addNote(n: Pick<Note, "path" | "target" | "target_label" | "body" | "user_name">): Promise<number> {
  const r = await (await db())
    .prepare("INSERT INTO panel_notes (path, target, target_label, body, user_name) VALUES (?1, ?2, ?3, ?4, ?5) RETURNING id")
    .bind(n.path, n.target, n.target_label, n.body, n.user_name)
    .first<{ id: number }>();
  return r!.id;
}

export async function listNotes(status?: Note["status"]): Promise<Note[]> {
  const d = await db();
  const q = status ? d.prepare("SELECT * FROM panel_notes WHERE status = ?1 ORDER BY id DESC LIMIT 200").bind(status) : d.prepare("SELECT * FROM panel_notes ORDER BY id DESC LIMIT 200");
  return (await q.all<Note>()).results;
}

export async function getNote(id: number): Promise<Note | undefined> {
  return (await (await db()).prepare("SELECT * FROM panel_notes WHERE id = ?1").bind(id).first<Note>()) ?? undefined;
}

export async function resolveNote(id: number, reply: string): Promise<void> {
  await (await db()).prepare("UPDATE panel_notes SET status = 'done', reply = ?1, resolved_at = datetime('now') WHERE id = ?2").bind(reply, id).run();
}

export async function reopenNote(id: number): Promise<void> {
  await (await db()).prepare("UPDATE panel_notes SET status = 'open', resolved_at = NULL WHERE id = ?1").bind(id).run();
}

export async function deleteNote(id: number): Promise<void> {
  await (await db()).prepare("DELETE FROM panel_notes WHERE id = ?1").bind(id).run();
}

export async function countOpenNotes(): Promise<number> {
  const r = await (await db()).prepare("SELECT COUNT(*) AS n FROM panel_notes WHERE status = 'open'").first<{ n: number }>();
  return r?.n ?? 0;
}

/* ---------- חיבור לקלוד ---------- */

export type TokenRow = { id: number; user_id: number; label: string; created_at: string; last_used: string | null; user_name?: string };

export async function addToken(userId: number, hash: string, label: string): Promise<void> {
  await (await db()).prepare("INSERT INTO panel_mcp_tokens (user_id, token_hash, label) VALUES (?1, ?2, ?3)").bind(userId, hash, label).run();
}

export async function findToken(hash: string): Promise<(TokenRow & { user_name: string }) | undefined> {
  return (
    (await (await db())
      .prepare("SELECT t.id, t.user_id, t.label, t.created_at, t.last_used, u.name AS user_name FROM panel_mcp_tokens t JOIN panel_users u ON u.id = t.user_id WHERE t.token_hash = ?1")
      .bind(hash)
      .first<TokenRow & { user_name: string }>()) ?? undefined
  );
}

export async function listTokens(): Promise<TokenRow[]> {
  const { results } = await (await db())
    .prepare("SELECT t.id, t.user_id, t.label, t.created_at, t.last_used, u.name AS user_name FROM panel_mcp_tokens t JOIN panel_users u ON u.id = t.user_id ORDER BY t.id DESC")
    .all<TokenRow>();
  return results;
}

export async function touchToken(id: number): Promise<void> {
  await (await db()).prepare("UPDATE panel_mcp_tokens SET last_used = datetime('now') WHERE id = ?1").bind(id).run();
}

export async function deleteToken(id: number): Promise<void> {
  await (await db()).prepare("DELETE FROM panel_mcp_tokens WHERE id = ?1").bind(id).run();
}

export async function getSetting(key: string): Promise<string | undefined> {
  return (await (await db()).prepare("SELECT value FROM panel_settings WHERE key = ?1").bind(key).first<{ value: string }>())?.value;
}

export async function setSetting(key: string, value: string | null): Promise<void> {
  const d = await db();
  if (value === null) await d.prepare("DELETE FROM panel_settings WHERE key = ?1").bind(key).run();
  else await d.prepare("INSERT INTO panel_settings (key, value) VALUES (?1, ?2) ON CONFLICT(key) DO UPDATE SET value = ?2").bind(key, value).run();
}

/* ---------- כניסה לפאנל ---------- */

export async function secrets() {
  const e = await env();
  return { secret: e.SESSION_SECRET };
}

/** הגבלת קצב לפי כתובת, ברבע השעה האחרונה: כניסות כושלות (login) ופניות מהאתר (inquiry) */
export async function attemptsLeft(kind: "login" | "inquiry", ip: string, max: number): Promise<boolean> {
  const d = await db();
  await d.prepare("DELETE FROM panel_attempts WHERE at < datetime('now', '-15 minutes')").run();
  const r = await d.prepare("SELECT COUNT(*) AS n FROM panel_attempts WHERE kind = ?1 AND ip = ?2").bind(kind, ip).first<{ n: number }>();
  return (r?.n ?? 0) < max;
}

export async function recordAttempt(kind: "login" | "inquiry", ip: string): Promise<void> {
  await (await db()).prepare("INSERT INTO panel_attempts (kind, ip) VALUES (?1, ?2)").bind(kind, ip).run();
}
