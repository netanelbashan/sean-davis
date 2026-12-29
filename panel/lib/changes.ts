/*
 * מה בדיוק השתנה: משווים את האתר לפני ואחרי, ומקבלים שורה לכל שדה - מה היה ומה יש.
 * נשמר עם כל גרסה, וההיסטוריה ו"להמשיך מאיפה שעצרתם" בפאנל בנויות מזה. בלי מסד, נקרא גם בדפדפן.
 */
import { DEFAULTS, FIELDS, PAGES } from "@/panel/site/fields";
import { ELEMENTS, HOME_ID, HOME_KEY, homeBlocks, zoneName } from "@/panel/lib/blocks";
import { same, type Block, type El } from "@/panel/lib/build";
import { itemPath, lines, num, str, titleOf, type ContentType, type Item, type TypeField } from "@/panel/lib/content";
import type { Page, RichNode, Snapshot } from "@/panel/lib/types";

export type Change = {
  key: string;
  /** איפה באתר: "דף הבית", מאמר "איך בוחרים" */
  where: string;
  label: string;
  from: string;
  to: string;
  kind?: "image" | "order" | "color" | "design";
  /** לאן ללחוץ כדי להמשיך לערוך את זה */
  href?: string;
};

const MAX = 40;
const LONG = 110;

const editAt = (path: string, key?: string) => `/admin/edit?to=${encodeURIComponent(path)}${key ? `&k=${encodeURIComponent(key)}` : ""}`;

function plain(n: RichNode | null | undefined): string {
  if (!n) return "";
  if (n.type === "text") return n.text ?? "";
  return (n.content ?? []).map(plain).join(n.type === "doc" ? " " : "").trim();
}

/** טקסט ארוך נחתך סביב המקום שהשתנה */
function clip(a: string, b: string): [string, string] {
  if (a.length <= LONG && b.length <= LONG) return [a, b];
  let i = 0;
  while (i < a.length && i < b.length && a[i] === b[i]) i++;
  const at = Math.max(0, i - 30);
  const cut = (s: string) => (s ? `${at > 0 ? "..." : ""}${s.slice(at, at + LONG)}${s.length > at + LONG ? "..." : ""}` : "");
  return [cut(a), cut(b)];
}

const state = (p: boolean) => (p ? "באתר" : "טיוטה");

function fieldChanges(f: TypeField, a: unknown, b: unknown, base: Pick<Change, "key" | "where" | "href">): Change[] {
  if (JSON.stringify(a ?? null) === JSON.stringify(b ?? null)) return [];
  const row = (from: string, to: string, extra: Partial<Change> = {}): Change => {
    const [x, y] = clip(from, to);
    return { ...base, label: f.label, from: x, to: y, ...extra };
  };
  if (f.kind === "image") return [row(str(a), str(b), { kind: "image" })];
  if (f.kind === "number") return [row(num(a) ? num(a).toLocaleString("he-IL") : "", num(b) ? num(b).toLocaleString("he-IL") : "")];
  if (f.kind === "rich") return [row(plain(a as RichNode), plain(b as RichNode))];
  if (f.kind !== "list") return [row(str(a), str(b))];
  const x = lines(a);
  const y = lines(b);
  const name = f.item || f.label;
  if (x.length === y.length) {
    const moved = [...x].sort().join("\n") === [...y].sort().join("\n");
    if (moved) return [row(x.join(" · "), y.join(" · "), { kind: "order", label: `הסדר של ${f.label}` })];
    return x.flatMap((v, i) => (v === y[i] ? [] : [row(v, y[i], { key: `${base.key}.${i}`, label: `${name} ${i + 1}` })]));
  }
  const gone = x.filter((v) => !y.includes(v)).map((v) => row(v, "", { key: `${base.key}#${v}`, label: name }));
  const added = y.filter((v) => !x.includes(v)).map((v) => row("", v, { key: `${base.key}#${v}`, label: name }));
  return [...gone, ...added];
}

function itemChanges(type: ContentType, a: Item | undefined, b: Item | undefined): Change[] {
  const one = (b ?? a)!;
  const where = `${type.singular} "${titleOf(one)}"`;
  const path = b ? itemPath(type, b) : "";
  const href = b ? (path ? editAt(path) : `/admin/content/${type.slug}/${b.id}`) : undefined;
  const key = `item:${one.id}`;
  if (!a) return [{ key, where, label: type.singular, from: "", to: titleOf(one), href }];
  if (!b) return [{ key, where, label: type.singular, from: titleOf(one), to: "" }];
  const out = type.fields.flatMap((f) => fieldChanges(f, a.data[f.key], b.data[f.key], { key: `${key}:${f.key}`, where, href: path ? editAt(path, `${key}:${f.key}`) : href }));
  if (a.published !== b.published) out.push({ key: `${key}:@pub`, where, label: "מצב", from: state(a.published), to: state(b.published), href });
  if (a.slug !== b.slug) out.push({ key: `${key}:@slug`, where, label: "כתובת", from: a.slug, to: b.slug, href });
  return out;
}

function pageChanges(a: Page | undefined, b: Page | undefined): Change[] {
  const one = (b ?? a)!;
  const where = one.id === HOME_ID ? one.title : `עמוד "${one.title}"`;
  const href = b ? editAt(`/${b.slug}`) : undefined;
  const key = `page:${one.id}`;
  if (!a) return [{ key, where, label: "עמוד", from: "", to: one.title, href }];
  if (!b) return [{ key, where, label: "עמוד", from: one.title, to: "" }];
  const out: Change[] = [];
  const add = (k: string, label: string, from: string, to: string) => {
    if (from === to) return;
    const [x, y] = clip(from, to);
    out.push({ key: `${key}:@${k}`, where, label, from: x, to: y, href });
  };
  add("title", "כותרת", a.title, b.title);
  add("slug", "כתובת", a.slug, b.slug);
  add("desc", "תיאור לגוגל", a.description, b.description);
  add("pub", "מצב", state(a.published), state(b.published));
  const seen = (h: boolean | undefined) => (h ? "מוסתר" : "מופיע");
  const sec = (z: Block) => `אזור "${zoneName(z)}"`;
  for (const x of a.blocks) if (!b.blocks.some((y) => y.id === x.id)) out.push({ key: `${key}:${x.id}`, where, label: "אזור", from: zoneName(x), to: "", href });
  for (const y of b.blocks) {
    const x = a.blocks.find((z) => z.id === y.id);
    if (!x) {
      out.push({ key: `${key}:${y.id}`, where, label: "אזור", from: "", to: zoneName(y), href });
      continue;
    }
    if (!x.hidden !== !y.hidden) out.push({ key: `${key}:${y.id}:@off`, where, label: sec(y), from: seen(x.hidden), to: seen(y.hidden), href });
    const look = (z: Block) => [z.style, z.tab, z.mob, z.cols.map((c) => [c.id, c.w, c.style, c.tab, c.mob])];
    if (!same(look(x), look(y))) out.push({ key: `${key}:${y.id}:@look`, where, label: sec(y), from: "1", to: "2", kind: "design", href });
  }
  if (!same(a.blocks.map((x) => x.id).filter((id) => b.blocks.some((y) => y.id === id)), b.blocks.map((x) => x.id).filter((id) => a.blocks.some((y) => y.id === id))))
    out.push({ key: `${key}:@order`, where, label: "סדר האזורים", from: "1", to: "2", kind: "order", href });
  out.push(...elChanges(a.blocks, b.blocks, { key, where, href, path: b.slug }));
  return out;
}

/** אלמנטים: מה נוסף, מה ירד, מה זז, ומה השתנה בתוך כל אחד */
function elChanges(a: Block[], b: Block[], at: { key: string; where: string; href?: string; path: string }): Change[] {
  const out: Change[] = [];
  const map = (list: Block[]) => new Map(list.flatMap((s) => s.cols.flatMap((c) => c.els.map((e, i) => [e.id, { e, s: s.id, at: `${c.id}:${i}` }] as const))));
  const [x, y] = [map(a), map(b)];
  const has = (list: Block[], id: string) => list.some((s) => s.id === id);
  const { where, href } = at;
  const name = (e: El) => ELEMENTS[e.type]?.name ?? "אלמנט";
  // אלמנט שנוסף או ירד יחד עם האזור שלו כבר כתוב בשורה של האזור
  for (const [id, p] of x) if (!y.has(id) && has(b, p.s)) out.push({ key: `${at.key}:${id}`, where, label: "אלמנט", from: name(p.e), to: "", href });
  let moved = false;
  for (const [id, q] of y) {
    const p = x.get(id);
    if (!p) {
      if (has(a, q.s)) out.push({ key: `${at.key}:${id}`, where, label: "אלמנט", from: "", to: name(q.e), href });
      continue;
    }
    if (p.at.split(":")[0] !== q.at.split(":")[0]) moved = true;
    const label = name(q.e);
    const base = { where, href: editAt(`/${at.path}`, `${at.key}:${id}:x`) };
    if (!p.e.hidden !== !q.e.hidden) out.push({ ...base, key: `${at.key}:${id}:@off`, label, from: p.e.hidden ? "מוסתר" : "מופיע", to: q.e.hidden ? "מוסתר" : "מופיע" });
    let look = !same([p.e.style, p.e.tab, p.e.mob], [q.e.style, q.e.tab, q.e.mob]);
    for (const [f, spec] of Object.entries(ELEMENTS[q.e.type]?.fields ?? {})) {
      const [m, n] = [p.e.data[f], q.e.data[f]];
      if (same(m ?? null, n ?? null)) continue;
      if (spec.look) {
        look = true;
        continue;
      }
      const row = { ...base, key: `${at.key}:${id}:${f}`, label: `${label} · ${spec.label}`, href: editAt(`/${at.path}`, `${at.key}:${id}:${f}`) };
      if (spec.kind === "image") out.push({ ...row, from: str(m), to: str(n), kind: "image" });
      else if (spec.kind === "images") out.push({ ...row, from: `${lines(m).length} תמונות`, to: `${lines(n).length} תמונות` });
      else {
        const words = (v: unknown) => (spec.kind === "rich" ? plain(v as RichNode) : spec.kind === "rows" ? (Array.isArray(v) ? v : []).map((r) => Object.values(r as object).join(": ")).join(" · ") : str(v));
        const [u, v] = clip(words(m), words(n));
        out.push({ ...row, from: u, to: v });
      }
    }
    if (look) out.push({ ...base, key: `${at.key}:${id}:@look`, label, from: "1", to: "2", kind: "design" });
  }
  const order = (m: typeof x, n: typeof x) => [...m.keys()].filter((id) => n.has(id));
  if (moved || !same(order(x, y), order(y, x))) out.push({ key: `${at.key}:@els`, where, label: "סדר האלמנטים", from: "1", to: "2", kind: "order", href });
  return out;
}

export function diffSnapshots(a: Snapshot, b: Snapshot): Change[] {
  const out: Change[] = [];

  for (const k of new Set([...Object.keys(a.content), ...Object.keys(b.content)])) {
    const f = FIELDS[k];
    const from = a.content[k] ?? DEFAULTS[k] ?? "";
    const to = b.content[k] ?? DEFAULTS[k] ?? "";
    if (!f || from === to) continue;
    const page = f.page === "global" ? "home" : f.page;
    const [x, y] = clip(from, to);
    out.push({
      key: `c:${k}`,
      where: k.startsWith("design.") ? "מערכת העיצוב" : f.page === "global" ? "בכל האתר" : (PAGES[f.page]?.name ?? f.page),
      label: f.off ? `${f.off} · ${f.label}` : f.label,
      from: x,
      to: y,
      kind: f.kind === "image" || f.kind === "color" ? f.kind : undefined,
      href: k.startsWith("design.") ? "/admin/design" : f.off ? `/admin/texts/${page}` : editAt(PAGES[page]?.path ?? "/", `c:${k}`),
    });
  }

  for (const id of new Set([...a.types, ...b.types].map((t) => t.id))) {
    const x = a.types.find((t) => t.id === id);
    const y = b.types.find((t) => t.id === id);
    const t = (y ?? x)!;
    const where = `סוג תוכן "${t.name}"`;
    const href = y ? `/admin/content/${y.slug}/settings` : undefined;
    if (!x || !y) out.push({ key: `type:${id}`, where, label: "סוג תוכן", from: x?.name ?? "", to: y?.name ?? "", href });
    else {
      if (x.name !== y.name) out.push({ key: `type:${id}:name`, where, label: "שם", from: x.name, to: y.name, href });
      const names = (z: ContentType) => z.fields.map((f) => f.label).join(", ");
      if (JSON.stringify(x.fields) !== JSON.stringify(y.fields)) out.push({ key: `type:${id}:fields`, where, label: "שדות", from: names(x), to: names(y), href });
    }
    // סוג שנמחק או חזר לוקח איתו את הפריטים שלו. שורה אחת מספיקה
    if (!x || !y) continue;
    const p = a.items.filter((i) => i.type_id === id);
    const q = b.items.filter((i) => i.type_id === id);
    const was = new Map(p.map((i) => [i.id, i]));
    const now = new Map(q.map((i) => [i.id, i]));
    for (const i of new Set([...was.keys(), ...now.keys()])) out.push(...itemChanges(y, was.get(i), now.get(i)));
    const o1 = p.filter((i) => now.has(i.id)).map((i) => i.id).join();
    const o2 = q.filter((i) => was.has(i.id)).map((i) => i.id).join();
    if (o1 !== o2) out.push({ key: `order:${id}`, where: y.name, label: "הסדר", from: o1, to: o2, kind: "order", href: `/admin/content/${y.slug}` });
  }

  const home = (s: Snapshot): Page => ({ id: HOME_ID, slug: "", title: PAGES.home.name, description: "", published: true, blocks: homeBlocks(s.content[HOME_KEY]) });
  if (a.content[HOME_KEY] !== b.content[HOME_KEY]) out.push(...pageChanges(home(a), home(b)));
  for (const id of new Set([...a.pages, ...b.pages].map((p) => p.id))) out.push(...pageChanges(a.pages.find((p) => p.id === id), b.pages.find((p) => p.id === id)));

  return out.slice(0, MAX);
}

/** שני שינויים ברצף באותו שדה הם שינוי אחד: מה שהיה בהתחלה, ומה שיש בסוף */
export function mergeChanges(old: Change[], next: Change[]): Change[] {
  const m = new Map(old.map((c) => [c.key, c]));
  for (const c of next) m.set(c.key, { ...c, from: m.get(c.key)?.from ?? c.from });
  return [...m.values()].filter((c) => c.from !== c.to).slice(0, MAX);
}

/* ---------- שורות ההיסטוריה ---------- */

export type HistoryRow = { id: number; label: string; who: string; source: string; pinned: boolean; time: number; changes: Change[] };
export type HistoryGroup<T extends HistoryRow> = { head: T; rows: T[]; where: string; changes: Change[] };

/** שינויים רצופים של אותו אדם באותו מקום, תוך חצי שעה, הם שורה אחת. הרשימה מגיעה מהחדש לישן */
export function groupHistory<T extends HistoryRow>(list: T[]): HistoryGroup<T>[] {
  const out: HistoryGroup<T>[] = [];
  for (const v of list) {
    const where = [...new Set(v.changes.map((c) => c.where))].slice(0, 2).join(", ");
    const g = out.at(-1);
    const last = g?.rows.at(-1);
    if (g && last && where && g.where === where && !v.pinned && !last.pinned && v.who === last.who && v.source === last.source && v.source !== "restore" && last.time - v.time < 30 * 60_000) {
      g.rows.push(v);
      g.changes = mergeChanges(v.changes, g.changes);
    } else out.push({ head: v, rows: [v], where, changes: v.changes });
  }
  return out;
}
