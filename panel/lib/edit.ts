/*
 * כל שינוי באתר עובר מכאן: מהפאנל, מהעריכה בלייב ומקלוד.
 * כל שינוי נבדק, נשמר, ונרשם כגרסה בהיסטוריה. עריכות רצופות באותו שדה, תוך שתי דקות, נכנסות לגרסה אחת.
 * הקובץ הזה רץ רק בשרת, ומי שקורא לו כבר בדק שהמשתמש מחובר.
 */
import * as db from "@/panel/lib/db";
import { DEFAULTS, FIELDS } from "@/panel/site/fields";
import { HEX_RE } from "@/panel/lib/design";
import { ANCHOR_RE, COL_STYLE, ELEMENTS, EL_STYLE, HOME_ID, HOME_KEY, HOME_ON, HOME_ZONES, IMAGE_RE, LINK_RE, RESERVED_SLUGS, SEC_STYLE, SLUG_RE, homeBlocks, numOk, upgradeBlocks, videoEmbed, type FieldSpec, type StyleSpec } from "@/panel/lib/blocks";
import { ID_RE, LIMITS, SECTION, locate, newId, overLimit, patch, readEl, writeEl, type Col, type El, type Layers, type Style } from "@/panel/lib/build";
import { elFieldSpec, keySpec, parseKey, type KeyKind } from "@/panel/lib/keys";
import { when } from "@/panel/lib/types";
import { FIELD_KINDS, FIELD_KEY_RE, RESERVED_TYPE_SLUGS, TYPE_ICONS, TYPE_SLUG_RE, emptyValue, lines, num, str, titleOf, type ContentType, type ItemData, type TypeField } from "@/panel/lib/content";
import { diffSnapshots, mergeChanges } from "@/panel/lib/changes";
import type { Block, Page, VersionSource } from "@/panel/lib/types";

/** advanced: רק לכלים של קלוד. בלי זה הם לא נוגעים במבנה של עמודים */
export type Actor = { name: string; source: VersionSource; advanced?: boolean };
export type Result<T = string> = { ok: true; value: T } | { ok: false; error: string };

/**
 * מריץ שינוי ורושם אחריו גרסה, עם מה שהיה ומה שיש בכל שדה.
 * לפני השינוי מוודאים שהגרסה האחרונה היא באמת האתר של עכשיו, כדי שתמיד יהיה לאן לחזור.
 */
export async function mutate<T>(actor: Actor, label: string, mergeKey: string, fn: () => Promise<T>): Promise<T> {
  const before = await db.buildSnapshot();
  let last = await db.latestVersion();
  if (!last || !(await db.isVersion(last.id, before))) {
    await db.insertVersion({ label: last ? "האתר לפני השינוי" : "האתר לפני העריכות", user_name: "", source: "start", merge_key: "", snapshot: before });
    last = undefined;
  }
  const out = await fn();
  const snapshot = await db.buildSnapshot();
  if (JSON.stringify(snapshot) === JSON.stringify(before)) return out;
  const changes = diffSnapshots(before, snapshot);
  if (mergeKey && last && !last.pinned && last.merge_key === mergeKey && last.user_name === actor.name && last.source === actor.source && last.age < 120) {
    const prev = (await db.listVersions({ before: last.id, limit: 1 }))[0];
    if (prev && (await db.isVersion(prev.id, snapshot))) await db.dropVersion(last.id);
    else await db.refreshVersion(last.id, snapshot, label, mergeChanges(last.changes, changes));
  } else {
    await db.insertVersion({ label, user_name: actor.name, source: actor.source, merge_key: mergeKey, snapshot, changes });
    await db.pruneVersions();
  }
  return out;
}

/** "ביטול" אחרי מחיקה: מחזיר את מה שנמחק מהגרסה האחרונה שבה הוא עוד היה */
export async function undelete(kind: "item" | "page" | "type", id: number, actor: Actor): Promise<Result> {
  for (const v of await db.listVersions({ limit: 30 })) {
    const s = await db.getVersionSnapshot(v.id);
    if (!s) continue;
    const key = `gone:${kind}:${id}`;
    if (kind === "item") {
      const item = s.items.find((i) => i.id === id);
      if (!item) continue;
      if (await db.getItem(id)) return { ok: true, value: "כבר כאן" };
      if (!(await db.getTypeById(item.type_id))) return { ok: false, error: "סוג התוכן שלו כבר לא קיים" };
      if (item.slug && (await db.itemSlugTaken(item.type_id, item.slug, null))) return { ok: false, error: "הכתובת שלו כבר תפוסה" };
      await mutate(actor, `החזרת "${titleOf(item)}"`, key, () => db.putBack({ items: [item] }));
    } else if (kind === "page") {
      const page = s.pages.find((p) => p.id === id);
      if (!page) continue;
      if (await db.getPageById(id)) return { ok: true, value: "כבר כאן" };
      if (await db.pageSlugTaken(page.slug, null)) return { ok: false, error: "הכתובת שלו כבר תפוסה" };
      await mutate(actor, `החזרת העמוד "${page.title}"`, key, () => db.putBack({ page }));
    } else {
      const type = s.types.find((t) => t.id === id);
      if (!type) continue;
      if (await db.getTypeById(id)) return { ok: true, value: "כבר כאן" };
      if (await db.typeSlugTaken(type.slug, null)) return { ok: false, error: "הכתובת שלו כבר תפוסה" };
      await mutate(actor, `החזרת "${type.name}"`, key, () => db.putBack({ type, items: s.items.filter((i) => i.type_id === id) }));
    }
    return { ok: true, value: "הוחזר" };
  }
  return { ok: false, error: "לא מצאנו את זה בהיסטוריה" };
}

/** שורה ברשימה של פריט (יתרון, שלב): להזיז, למחוק או להחזיר למקום */
export async function editRow(key: string, op: { move: number } | { remove: true } | { insert: string }, actor: Actor): Promise<Result> {
  const k = parseKey(key);
  if (!k || k.t !== "item" || k.index === undefined) return { ok: false, error: "השורה הזאת לא קיימת" };
  const f = await itemField(k.id, k.field, k.index);
  if (!f) return { ok: false, error: "השורה הזאת לא קיימת" };
  const list = [...lines(f.item.data[k.field])];
  let out = "";
  if ("insert" in op) {
    const c = clean(f.kind, op.insert, f.max);
    if (!c.ok) return c;
    if (!c.value || list.length >= 80) return { ok: false, error: "אי אפשר להוסיף את השורה" };
    list.splice(Math.min(k.index, list.length), 0, c.value);
  } else {
    if (k.index >= list.length) return { ok: false, error: "השורה הזאת לא קיימת" };
    const [x] = list.splice(k.index, 1);
    out = x;
    if ("move" in op) {
      const to = Math.round(Number(op.move));
      if (!Number.isInteger(to) || to < 0 || to > list.length) return { ok: false, error: "אין לאן להזיז" };
      list.splice(to, 0, x);
    }
  }
  await mutate(actor, `${f.type.singular} "${titleOf(f.item)}" · ${f.field.label}`, `rows:${k.id}:${k.field}`, () =>
    db.saveItem(f.item.id, f.item.type_id, { ...f.item, data: { ...f.item.data, [k.field]: list } })
  );
  return { ok: true, value: out };
}

/** תוכן עשיר של פריט, מהעורך שעל העמוד */
export async function applyRich(key: string, doc: unknown, actor: Actor): Promise<Result> {
  const k = parseKey(key);
  if (k?.t === "page" && k.block) {
    const page = await getPg(k.id);
    const p = page && locate(page.blocks, k.block);
    if (!page || p?.k !== "el" || elFieldSpec(p.el.type, k.field)?.kind !== "rich") return { ok: false, error: "השדה הזה לא קיים" };
    await mutate(actor, `${pgName(page)} · ${ELEMENTS[p.el.type].name}`, key, () => putBlocks(page, patch(page.blocks, p.el.id, { el: (e) => writeEl(e, { field: k.field }, cleanRich(doc)) })));
    return { ok: true, value: "נשמר" };
  }
  const f = k?.t === "item" ? await itemField(k.id, k.field) : null;
  if (!f || f.field.kind !== "rich") return { ok: false, error: "השדה הזה לא קיים" };
  const r = doc ? (cleanRich(doc) as { content?: unknown[] } | null) : null;
  const value = r && Array.isArray(r.content) && r.content.length ? r : null;
  await mutate(actor, `${f.type.singular} "${titleOf(f.item)}" · ${f.label}`, key, () => db.saveItem(f.item.id, f.item.type_id, { ...f.item, data: { ...f.item.data, [f.field.key]: value } }));
  return { ok: true, value: "נשמר" };
}

/** מנקה ערך לפי הסוג שלו. מחזיר שגיאה בעברית אם הוא לא תקין */
export function clean(kind: KeyKind, raw: unknown, max: number): Result {
  const s = typeof raw === "string" ? raw : "";
  if (kind === "image") return IMAGE_RE.test(s) ? { ok: true, value: s } : { ok: false, error: "צריך לבחור תמונה מספריית המדיה" };
  if (kind === "color") {
    const v = s.trim().toLowerCase();
    return HEX_RE.test(v) ? { ok: true, value: v } : { ok: false, error: "צריך צבע בצורה #a1b2c3" };
  }
  if (kind === "link") {
    const v = s.trim();
    return !v || LINK_RE.test(v) ? { ok: true, value: v } : { ok: false, error: "קישור לא תקין. אפשר /about, #contact, https://... או tel:" };
  }
  let v = s.replace(/\r\n?/g, "\n").replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, "");
  v = kind === "multi" ? v.replace(/\n{3,}/g, "\n\n").trim() : v.replace(/\s*\n\s*/g, " ").trim();
  if (v.length > max) return { ok: false, error: `ארוך מדי: עד ${max} תווים` };
  return { ok: true, value: v };
}

/** הערך הנוכחי של שדה, ותווית שמובנת לבני אדם */
export async function readField(key: string): Promise<{ label: string; kind: KeyKind; value: string; where: string } | null> {
  const k = parseKey(key);
  const spec = keySpec(key);
  if (!k || !spec) return null;
  if (k.t === "c") {
    const map = await db.getContentMap();
    return { label: spec.label, kind: spec.kind, value: map[k.name] ?? DEFAULTS[k.name], where: spec.section };
  }
  if (k.t === "item") {
    const f = await itemField(k.id, k.field, k.index);
    if (!f) return null;
    const v = f.item.data[k.field];
    const value = k.index !== undefined ? lines(v)[k.index] : f.field.kind === "number" ? String(num(v)) : str(v);
    return value === undefined ? null : { label: f.label, kind: f.kind, value, where: `${f.type.singular} "${titleOf(f.item)}"` };
  }
  const page = await getPg(k.id);
  if (!page) return null;
  if (!k.block) return k.id === HOME_ID ? null : { label: spec.label, kind: "text", value: page.title, where: pgName(page) };
  const p = locate(page.blocks, k.block);
  const fs = p?.k === "el" ? elFieldSpec(p.el.type, k.field, k.sub) : null;
  if (p?.k !== "el" || !fs) return null;
  return { label: `${fs.block} · ${fs.label}`, kind: keyKind(fs), value: readEl(p.el, k) ?? "", where: pgName(page) };
}

const keyKind = (f: Pick<FieldSpec, "kind">): KeyKind => (f.kind === "images" || f.kind === "image" ? "image" : f.kind === "link" ? "link" : f.kind === "multi" ? "multi" : "text");

/** שומר שדה אחד. הפעולה היחידה שהעריכה בלייב וקלוד משתמשים בה לטקסט ותמונה */
export async function applyField(key: string, raw: unknown, actor: Actor): Promise<Result> {
  const k = parseKey(key);
  const spec = keySpec(key);
  if (!k || !spec) return { ok: false, error: "השדה הזה לא קיים" };

  if (k.t === "c") {
    const c = clean(spec.kind, raw, spec.max);
    if (!c.ok) return c;
    const f = FIELDS[k.name];
    await mutate(actor, `${f.section} · ${f.label}`, key, () => db.setContent(k.name, c.value === f.d ? null : c.value));
    return c;
  }

  if (k.t === "item") {
    const f = await itemField(k.id, k.field, k.index);
    if (!f) return { ok: false, error: "השדה הזה לא קיים" };
    const { item, type, field } = f;
    if (field.kind === "rich") return { ok: false, error: "את התוכן העשיר עורכים בפאנל" };
    let value: unknown;
    let out = "";
    if (field.kind === "number") {
      const n = Number(String(raw ?? "").replace(/[^\d.]/g, ""));
      // ריק = בלי מחיר. מילה במקום מספר ("חינם") לא הופכת בשקט ל-0
      if (!Number.isFinite(n) || (String(raw ?? "").trim() && !/\d/.test(String(raw)))) return { ok: false, error: "צריך מספר" };
      value = Math.max(0, Math.min(10_000_000, Math.round(n)));
      out = String(value);
    } else {
      const c = f.kind === "image" && raw === "" ? ({ ok: true, value: "" } as const) : clean(f.kind, raw, f.max);
      if (!c.ok) return c;
      out = c.value;
      if (k.index !== undefined) {
        const list = [...lines(item.data[k.field])];
        // המספר שאחרי האחרון הוא שורה חדשה בסוף
        if (k.index > list.length || k.index >= 80) return { ok: false, error: "השורה הזאת לא קיימת" };
        if (c.value) list[k.index] = c.value;
        else list.splice(k.index, 1); // שורה שנמחקה כולה יוצאת מהרשימה
        value = list;
      } else {
        if (k.field === "title" && !c.value) return { ok: false, error: `ל${type.singular} חייב להיות שם` };
        value = c.value;
      }
    }
    await mutate(actor, `${type.singular} "${titleOf(item)}" · ${f.label}`, key, () => db.saveItem(item.id, item.type_id, { ...item, data: { ...item.data, [k.field]: value } }));
    return { ok: true, value: out };
  }

  // עמוד
  const page = await getPg(k.id);
  if (!page) return { ok: false, error: "העמוד לא נמצא" };
  if (!k.block) {
    if (page.id === HOME_ID) return { ok: false, error: "השדה הזה לא קיים" };
    const c = clean("text", raw, 80);
    if (!c.ok) return c;
    if (!c.value) return { ok: false, error: "לעמוד חייבת להיות כותרת" };
    await mutate(actor, `עמוד "${page.title}" · כותרת`, key, () => db.savePage(page.id, { ...page, title: c.value }));
    return c;
  }
  const p = locate(page.blocks, k.block);
  const fs = p?.k === "el" ? elFieldSpec(p.el.type, k.field, k.sub) : null;
  if (p?.k !== "el" || !fs || !["text", "multi", "image", "images", "link", "video"].includes(fs.kind)) return { ok: false, error: "השדה הזה לא קיים באלמנט" };
  if ((fs.kind === "images" || !!k.sub) !== (k.index !== undefined)) return { ok: false, error: "חסר מספר השורה" };
  const c = cleanField(fs, raw);
  if (!c.ok) return c;
  await mutate(actor, `${pgName(page)} · ${fs.block} · ${fs.label}`, key, () => putBlocks(page, patch(page.blocks, p.el.id, { el: (e) => writeEl(e, k, c.value) })));
  return { ok: true, value: String(c.value) };
}

/* ---------- עמוד שבנוי משכבות. דף הבית הוא עמוד 0 ---------- */

const pgName = (p: Page) => (p.id === HOME_ID ? "דף הבית" : `עמוד "${p.title}"`);

export async function getPg(id: number): Promise<Page | undefined> {
  if (id !== HOME_ID) return db.getPageById(id);
  if (!HOME_ON) return undefined;
  return { id, slug: "", title: "דף הבית", description: "", published: true, blocks: homeBlocks((await db.getContentMap())[HOME_KEY]) };
}

const putBlocks = (p: Page, blocks: Block[]) => (p.id === HOME_ID ? db.setContent(HOME_KEY, JSON.stringify(blocks) === JSON.stringify(homeBlocks()) ? null : JSON.stringify(blocks)) : db.savePage(p.id, { ...p, blocks }));

/** טביעת אצבע של העמוד: מי שבא לשמור מראה על איזה עמוד הוא עבד */
export function revOf(blocks: Block[]): string {
  const s = JSON.stringify(blocks);
  let a = 5381;
  let b = 52711;
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i);
    a = (a * 33) ^ c;
    b = (b * 33) ^ c;
  }
  return `${(a >>> 0).toString(36)}${(b >>> 0).toString(36)}${s.length.toString(36)}`;
}

/**
 * שומר את כל העמוד מהעורך. אם מישהו אחר שינה אותו בינתיים, לא דורסים.
 * sent: מה שהעורך כבר שלח ולא קיבל עליו תשובה (נפל החיבור, או רעננו באמצע). אם זה מה שבמסד, זו השמירה שלו ולא של מישהו אחר
 */
export async function saveBlocks(pageId: number, input: unknown, base: string, actor: Actor, sent?: unknown): Promise<Result<{ rev: string }> & { conflict?: true }> {
  const page = Number.isInteger(pageId) ? await getPg(pageId) : undefined;
  if (!page) return { ok: false, error: "העמוד לא נמצא" };
  const now = revOf(page.blocks);
  if (now !== base) {
    const mine = sent ? cleanBlocks(sent, page.id === HOME_ID) : null;
    if (!mine?.ok || revOf(mine.value) !== now) return { ok: false, error: "העמוד השתנה בינתיים במקום אחר", conflict: true };
  }
  const c = cleanBlocks(input, page.id === HOME_ID);
  if (!c.ok) return c;
  await mutate(actor, pgName(page), `build:${page.id}`, () => putBlocks(page, c.value));
  return { ok: true, value: { rev: revOf(c.value) } };
}

/* ---------- ניקוי: כל מה שמגיע מבחוץ (העורך או קלוד) עובר כאן ---------- */

/** ערך של שדה אחד, לפי הסוג שלו */
function cleanField(f: FieldSpec, v: unknown): Result<unknown> {
  const max = f.max ?? 1500;
  switch (f.kind) {
    case "toggle":
      return { ok: true, value: v === true };
    case "choice":
      return { ok: true, value: f.options?.some(([o]) => o === v) || (typeof v === "string" && numOk(f.num, v)) ? v : (f.options?.find(([o]) => o === "") ?? f.options?.[0])?.[0] };
    case "type":
      return { ok: true, value: typeof v === "string" && TYPE_SLUG_RE.test(v) ? v : "" };
    case "rich":
      return { ok: true, value: cleanRich(v) };
    case "image":
    case "images": {
      if (Array.isArray(v)) return { ok: true, value: v.filter((x) => typeof x === "string" && IMAGE_RE.test(x)).slice(0, LIMITS.images) };
      return !v ? { ok: true, value: f.kind === "images" && v === undefined ? [] : "" } : clean("image", v, 300);
    }
    case "video": {
      const u = typeof v === "string" ? v.trim() : "";
      return !u || videoEmbed(u) ? { ok: true, value: u.slice(0, 200) } : { ok: false, error: "צריך קישור לסרטון מיוטיוב או מוימאו" };
    }
    case "rows": {
      const out: Record<string, string>[] = [];
      for (const r of Array.isArray(v) ? v.slice(0, LIMITS.rows) : []) {
        const row: Record<string, string> = {};
        for (const [k, c] of Object.entries(f.cols ?? {})) {
          const x = clean(c.kind, (r as Record<string, unknown> | null)?.[k] ?? "", c.max);
          if (!x.ok) return { ok: false, error: `${c.label}: ${x.error}` };
          row[k] = x.value;
        }
        out.push(row);
      }
      return { ok: true, value: out };
    }
    default:
      return clean(f.kind === "link" ? "link" : f.kind === "multi" ? "multi" : "text", v ?? "", max);
  }
}

type Look = Pick<StyleSpec, "kind" | "options" | "num" | "resp">;

/** בחירה מוכנה, או מידה מדויקת בתוך הטווח */
const validLook = (f: Look, x: string) =>
  f.kind === "image" ? IMAGE_RE.test(x) : f.kind === "toggle" ? x === "1" : f.kind === "anchor" ? ANCHOR_RE.test(x) : f.kind === "screens" ? /^(d?t?m?)$/.test(x) && x !== "dtm" : !!f.options?.some(([o]) => o === x) || numOk(f.num, x);

/** הסגנון הכללי, ומה ששונה בטאבלט ובנייד. looks: אפשרויות מראה ששמורות בתוך האלמנט, כמו גודל של כותרת */
function cleanStyle(specs: Record<string, StyleSpec>, node: Layers | undefined, looks: Record<string, Look> = {}): Layers {
  const out: Layers = {};
  const base: Style = {};
  for (const [k, f] of Object.entries(specs)) {
    const x = node?.style?.[k];
    if (typeof x === "string" && (x || f.kind === "screens") && validLook(f, x)) base[k] = x;
  }
  if (Object.keys(base).length) out.style = base;
  for (const at of ["tab", "mob"] as const) {
    const layer: Style = {};
    for (const [k, f] of Object.entries({ ...specs, ...looks })) {
      const x = node?.[at]?.[k];
      if (f.resp && typeof x === "string" && validLook(f, x)) layer[k] = x;
    }
    if (Object.keys(layer).length) out[at] = layer;
  }
  return out;
}

const WIDTH: Look = { kind: "choice", resp: true, options: Array.from({ length: 11 }, (_, i) => [String(i + 2), ""]) };

/** בודק ומנקה עמוד שלם. מזהה חסר או כפול מקבל מזהה חדש */
export function cleanBlocks(input: unknown, home = false): Result<Block[]> {
  if (!Array.isArray(input)) return { ok: false, error: "העמוד צריך להיות רשימה של אזורים" };
  const blocks = upgradeBlocks(input);
  const over = overLimit(blocks);
  if (over) return { ok: false, error: over };
  const seen = new Set<string>();
  const idOf = (v: unknown) => {
    let id = typeof v === "string" && ID_RE.test(v) && !HOME_ZONES[v] ? v : newId();
    while (seen.has(id)) id = newId();
    seen.add(id);
    return id;
  };
  const hidden = (x: { hidden?: unknown }) => (x.hidden === true ? { hidden: true } : {});
  const out: Block[] = [];
  for (const b of blocks) {
    if (HOME_ZONES[b.type]) {
      if (home && !out.some((x) => x.type === b.type)) out.push({ id: b.type, type: b.type, cols: [], ...hidden(b) });
      continue;
    }
    const cols: Col[] = [];
    for (const c of b.cols) {
      const els: El[] = [];
      for (const e of Array.isArray(c?.els) ? c.els : []) {
        const spec = ELEMENTS[e?.type];
        if (!spec) return { ok: false, error: `אלמנט לא מוכר: ${String(e?.type)}` };
        const data: Record<string, unknown> = {};
        for (const [name, f] of Object.entries(spec.fields)) {
          const r = cleanField(f, e.data?.[name]);
          if (!r.ok) return { ok: false, error: `${spec.name} · ${f.label}: ${r.error}` };
          data[name] = r.value;
        }
        const allowed = Object.fromEntries(Object.entries(EL_STYLE).filter(([k]) => k === "join" || k === "on" || spec.style.includes(k)));
        els.push({ id: idOf(e.id), type: e.type, data, ...cleanStyle(allowed, e, spec.fields as Record<string, Look>), ...hidden(e) });
      }
      cols.push({ id: idOf(c?.id), w: Math.max(2, Math.min(12, Math.round(Number(c?.w)) || 12)), els, ...cleanStyle(COL_STYLE, c, { w: WIDTH }) });
    }
    if (!cols.length) cols.push({ id: idOf(null), w: 12, els: [] });
    const name = typeof b.name === "string" ? b.name.replace(/\s+/g, " ").trim().slice(0, 40) : "";
    out.push({ id: idOf(b.id), type: SECTION, ...(name ? { name } : {}), cols, ...cleanStyle(SEC_STYLE, b), ...hidden(b) });
  }
  return { ok: true, value: home ? homeBlocks(JSON.stringify(out)) : out };
}

/** כתובת של עמוד: מה לא בסדר בה, או ריק */
export async function slugProblem(slug: string, exceptId: number | null): Promise<string> {
  if (!SLUG_RE.test(slug)) return "הכתובת באנגלית בלבד: אותיות קטנות, מספרים ומקפים";
  if (RESERVED_SLUGS.has(slug)) return "הכתובת הזאת שמורה לאתר. בחרו אחרת";
  if ((await db.getType(slug))?.has_pages) return "הכתובת הזאת שייכת לסוג תוכן. בחרו אחרת";
  return (await db.pageSlugTaken(slug, exceptId)) ? "כבר יש עמוד עם הכתובת הזאת" : "";
}

/* ---------- תוכן חופשי מהעורך: רק מה שהאתר יודע להציג ---------- */

const NODES = new Set(["doc", "paragraph", "heading", "text", "bulletList", "orderedList", "listItem", "blockquote", "image", "hardBreak", "horizontalRule"]);
const MARKS = new Set(["bold", "italic", "link"]);

export function cleanRich(v: unknown, depth = 0): unknown {
  if (!v || typeof v !== "object" || depth > 12) return null;
  const n = v as { type?: string; text?: string; attrs?: Record<string, unknown>; marks?: { type: string; attrs?: Record<string, unknown> }[]; content?: unknown[] };
  if (!n.type || !NODES.has(n.type)) return null;
  const out: Record<string, unknown> = { type: n.type };
  if (n.type === "text") out.text = typeof n.text === "string" ? n.text.slice(0, 5000) : "";
  if (n.type === "heading") out.attrs = { level: n.attrs?.level === 3 ? 3 : 2 };
  if (n.type === "image") {
    const src = String(n.attrs?.src ?? "");
    if (!IMAGE_RE.test(src)) return null;
    out.attrs = { src, alt: String(n.attrs?.alt ?? "").slice(0, 160) };
  }
  if (Array.isArray(n.marks)) {
    const marks = n.marks
      .filter((m) => MARKS.has(m.type))
      .map((m) => {
        if (m.type !== "link") return { type: m.type };
        const href = String(m.attrs?.href ?? "");
        return LINK_RE.test(href) ? { type: "link", attrs: { href } } : null;
      })
      .filter(Boolean);
    if (marks.length) out.marks = marks;
  }
  if (Array.isArray(n.content)) out.content = n.content.slice(0, 400).map((c) => cleanRich(c, depth + 1)).filter(Boolean);
  if (n.type === "doc" && !Array.isArray(out.content)) out.content = [];
  return out;
}

/* ---------- פריטים מסוגי תוכן ---------- */

/** השדה של פריט לפי המפתח, עם הסוג שלו: מה מותר לכתוב בו ואיך קוראים לו */
async function itemField(id: number, key: string, index?: number) {
  const item = await db.getItem(id);
  const type = item && (await db.getTypeById(item.type_id));
  const field = type?.fields.find((f) => f.key === key);
  if (!item || !type || !field) return null;
  if ((field.kind === "list") !== (index !== undefined)) return null;
  const kind: KeyKind = field.kind === "image" ? "image" : field.kind === "link" ? "link" : field.kind === "multi" || (field.kind === "list" && field.long) ? "multi" : "text";
  const max = key === "title" ? 120 : field.kind === "list" ? (field.long ? 600 : 400) : FIELD_KINDS[field.kind].max || 300;
  const label = index !== undefined ? `${field.item || field.label} ${index + 1}` : field.label;
  return { item, type, field, kind, max, label };
}

/** בודק ומנקה את השדות של פריט לפי הסוג שלו. partial: שדה שלא נשלח שומר את הערך הקודם */
export function cleanItemData(type: ContentType, input: Record<string, unknown>, cur: ItemData = {}, partial = false): Result<ItemData> {
  const out: ItemData = {};
  for (const f of type.fields) {
    if (partial && !(f.key in input)) {
      out[f.key] = f.key in cur ? cur[f.key] : emptyValue(f.kind);
      continue;
    }
    const v = input[f.key];
    if (f.kind === "number") {
      const n = Math.round(Number(v) || 0);
      out[f.key] = Math.max(0, Math.min(10_000_000, n));
    } else if (f.kind === "rich") {
      const r = v ? (cleanRich(v) as { content?: unknown[] } | null) : null;
      out[f.key] = r && Array.isArray(r.content) && r.content.length ? r : null;
    } else if (f.kind === "list") {
      const list = Array.isArray(v) ? v.slice(0, 80) : [];
      const clean_: string[] = [];
      for (const x of list) {
        const c = clean(f.long ? "multi" : "text", x, f.long ? 600 : 400);
        if (!c.ok) return { ok: false, error: `${f.label}: ${c.error}` };
        if (c.value) clean_.push(c.value);
      }
      out[f.key] = clean_;
    } else if (f.kind === "image" && !v) {
      out[f.key] = "";
    } else {
      const kind: KeyKind = f.kind === "image" ? "image" : f.kind === "link" ? "link" : f.kind === "multi" ? "multi" : "text";
      const c = clean(kind, v ?? "", f.key === "title" ? 120 : FIELD_KINDS[f.kind].max);
      if (!c.ok) return { ok: false, error: `${f.label}: ${c.error}` };
      out[f.key] = c.value;
    }
  }
  if (!str(out.title)) return { ok: false, error: `חסר שם ל${type.singular}` };
  return { ok: true, value: out };
}

/** בודק הגדרה של סוג תוכן שהגיעה מהפאנל */
export function cleanType(input: Partial<ContentType>, cur?: ContentType): Result<Omit<ContentType, "id" | "sort">> {
  const t = (v: unknown, max: number) => (typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, max) : "");
  const name = t(input.name, 40);
  const singular = t(input.singular, 30);
  if (!name) return { ok: false, error: "חסר שם לסוג התוכן" };
  if (!singular) return { ok: false, error: "חסר שם לפריט אחד" };
  const slug = cur ? cur.slug : t(input.slug, 31).toLowerCase();
  if (!TYPE_SLUG_RE.test(slug)) return { ok: false, error: "הכתובת באנגלית: אותיות קטנות, מספרים ומקפים, ומתחילה באות" };
  if (RESERVED_TYPE_SLUGS.has(slug)) return { ok: false, error: "הכתובת הזאת שמורה. בחרו אחרת" };
  const icon = (TYPE_ICONS as readonly string[]).includes(String(input.icon)) ? String(input.icon) : "doc";
  const raw = Array.isArray(input.fields) ? input.fields.slice(0, 30) : [];
  const fields: TypeField[] = [];
  const seen = new Set<string>();
  for (const [i, x] of raw.entries()) {
    const f = (x ?? {}) as Partial<TypeField>;
    const label = t(f.label, 40);
    if (!label) return { ok: false, error: `לשדה ${i + 1} חסר שם` };
    const kind = (Object.keys(FIELD_KINDS) as TypeField["kind"][]).includes(f.kind as TypeField["kind"]) ? (f.kind as TypeField["kind"]) : "text";
    let key = typeof f.key === "string" && FIELD_KEY_RE.test(f.key) ? f.key : "";
    if (!key) for (let n = fields.length + 1; !key || seen.has(key); n++) key = `f${n}`;
    if (seen.has(key)) return { ok: false, error: "שני שדות עם אותו מזהה" };
    seen.add(key);
    const field: TypeField = { key, label, kind };
    const hint = t(f.hint, 120);
    if (hint) field.hint = hint;
    if (kind === "list") {
      const item = t(f.item, 30);
      if (item) field.item = item;
      if (f.long) field.long = true;
    }
    if (kind === "text" && f.suggest) field.suggest = true;
    fields.push(field);
  }
  // השדה הראשון הוא תמיד השם של הפריט
  if (!fields.length || fields[0].key !== "title") {
    const at = fields.findIndex((f) => f.key === "title");
    if (at > 0) fields.unshift(...fields.splice(at, 1));
    else if (at < 0) fields.unshift({ key: "title", label: "שם", kind: "text" });
  }
  fields[0] = { ...fields[0], kind: "text" };
  return { ok: true, value: { slug, name, singular, icon, fields, has_pages: cur ? cur.has_pages : true } };
}

/** שחזור גרסה: כותב את הצילום שלה חזרה, ונרשם כגרסה חדשה כדי שאפשר יהיה לבטל גם את השחזור */
export async function restoreVersion(id: number, actor: Actor): Promise<Result> {
  const v = await db.getVersion(id);
  const s = await db.getVersionSnapshot(id);
  if (!v || !s) return { ok: false, error: "הגרסה לא נמצאה" };
  await mutate({ ...actor, source: "restore" }, `שחזור לגרסה מ-${when(v.created_at)}`, "", () => db.applySnapshot(s));
  return { ok: true, value: "שוחזר" };
}

/** כמה טקסטים כלליים בבת אחת (טופס הטקסטים בפאנל). גרסה אחת לכל השמירה */
export async function applyContent(values: Record<string, unknown>, actor: Actor, label: string, mergeKey = ""): Promise<Result<number>> {
  const clean_: [string, string | null][] = [];
  for (const [name, raw] of Object.entries(values)) {
    const f = FIELDS[name];
    if (!f) return { ok: false, error: "שדה לא מוכר" };
    const c = clean(f.kind, raw, f.max);
    if (!c.ok) return { ok: false, error: `${f.label}: ${c.error}` };
    clean_.push([name, c.value === f.d ? null : c.value]);
  }
  if (!clean_.length) return { ok: true, value: 0 };
  await mutate(actor, label, mergeKey, async () => {
    for (const [k, v] of clean_) await db.setContent(k, v);
  });
  return { ok: true, value: clean_.length };
}
