/*
 * עמוד הוא עץ בארבע שכבות: עמוד > אזור > טור > אלמנט.
 * כאן רק המבנה והפעולות עליו, בלי מסד ובלי React, ולכן השרת, האתר והעורך עובדים לפי אותם כללים.
 * מה יש באתר הזה (אלמנטים, אזורים מוכנים, רקעים) כתוב ב-lib/blocks.ts.
 */
export type Style = Record<string, string>;
/** ערכים שונים לטאבלט ולנייד. מה שלא כתוב בנייד מגיע מהטאבלט, ומה שלא כתוב בטאבלט מגיע מהמחשב */
export type Layers = { style?: Style; tab?: Style; mob?: Style };
export type El = { id: string; type: string; data: Record<string, unknown>; hidden?: boolean } & Layers;
/** w: רוחב מתוך 12 */
export type Col = { id: string; w: number; els: El[] } & Layers;
/** אזור. type "section" בנוי מטורים. כל סוג אחר הוא אזור קבוע של האתר, שאפשר רק להזיז ולהסתיר */
export type Block = { id: string; type: string; cols: Col[]; name?: string; hidden?: boolean } & Layers;

export const SECTION = "section";
export const ID_RE = /^[a-z0-9]{4,14}$/;
export const newId = () => Math.random().toString(36).slice(2, 8).padEnd(6, "0");
export const LIMITS = { sections: 60, cols: 12, els: 40, rows: 40, images: 24, all: 400 };

/** יש בעמוד יותר ממה שנשמר? המשפט שמסביר, או ריק. העורך והשרת שואלים את אותה שאלה, ולכן שום דבר לא נחתך בשקט */
export function overLimit(blocks: Block[]): string {
  if (blocks.length > LIMITS.sections) return `עד ${LIMITS.sections} אזורים בעמוד`;
  let all = 0;
  for (const b of blocks)
    for (const [i, c] of (b.cols ?? []).entries()) {
      if (i >= LIMITS.cols) return `עד ${LIMITS.cols} טורים באזור`;
      const els = Array.isArray(c?.els) ? c.els : [];
      all += els.length;
      if (els.length > LIMITS.els) return `עד ${LIMITS.els} אלמנטים בטור. אפשר להמשיך באזור חדש`;
      for (const v of els.flatMap((e) => Object.values(e?.data ?? {}))) {
        if (!Array.isArray(v)) continue;
        const rows = v.some((x) => x && typeof x === "object");
        if (v.length > (rows ? LIMITS.rows : LIMITS.images)) return rows ? `עד ${LIMITS.rows} שורות ברשימה` : `עד ${LIMITS.images} תמונות בגלריה`;
      }
    }
  return all > LIMITS.all ? "יותר מדי אלמנטים בעמוד אחד" : "";
}

/** מוסתר במסך הזה: בכל המסכים, או רק בו */
export const hiddenAt = (n: Layers & { hidden?: boolean }, device: string) => !!n.hidden || (n.style?.on !== undefined && !n.style.on.includes(device[0]));

/** הסדר באמת השתנה, או רק נבנה מחדש? */
export const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

/* ---------- איפה משהו נמצא ---------- */

export type Spot =
  | { k: "sec"; s: number; sec: Block }
  | { k: "col"; s: number; c: number; sec: Block; col: Col }
  | { k: "el"; s: number; c: number; e: number; sec: Block; col: Col; el: El };

export function locate(blocks: Block[], id: string | null | undefined): Spot | null {
  if (!id) return null;
  for (const [s, sec] of blocks.entries()) {
    if (sec.id === id) return { k: "sec", s, sec };
    for (const [c, col] of sec.cols.entries()) {
      if (col.id === id) return { k: "col", s, c, sec, col };
      const e = col.els.findIndex((x) => x.id === id);
      if (e >= 0) return { k: "el", s, c, e, sec, col, el: col.els[e] };
    }
  }
  return null;
}

export const allEls = (blocks: Block[]) => blocks.flatMap((b) => b.cols.flatMap((c) => c.els));

/* ---------- שינויים. כל פעולה מחזירה עץ חדש ולא נוגעת בקודם ---------- */

const at = <T>(list: T[], i: number, x: T) => [...list.slice(0, Math.max(0, i)), x, ...list.slice(Math.max(0, i))];
const without = <T>(list: T[], i: number) => list.filter((_, k) => k !== i);
const swap = <T>(list: T[], i: number, x: T) => list.map((y, k) => (k === i ? x : y));

export const emptyCol = (w = 12): Col => ({ id: newId(), w, els: [] });
export const emptySection = (widths = [12]): Block => ({ id: newId(), type: SECTION, cols: widths.map((w) => emptyCol(w)) });

export function patch(blocks: Block[], id: string, fn: { sec?: (b: Block) => Block; col?: (c: Col) => Col; el?: (e: El) => El }): Block[] {
  const p = locate(blocks, id);
  if (!p) return blocks;
  if (p.k === "sec") return fn.sec ? swap(blocks, p.s, fn.sec(p.sec)) : blocks;
  const col = p.k === "col" ? (fn.col?.(p.col) ?? p.col) : { ...p.col, els: swap(p.col.els, p.e, fn.el?.(p.el) ?? p.el) };
  return swap(blocks, p.s, { ...p.sec, cols: swap(p.sec.cols, p.c, col) });
}

export function remove(blocks: Block[], id: string): Block[] {
  const p = locate(blocks, id);
  if (!p) return blocks;
  if (p.k === "sec") return without(blocks, p.s);
  if (p.k === "el") {
    // הראשון בשורה יצא: מי שישב לידו פותח עכשיו את השורה
    const next = p.col.els[p.e + 1];
    const els = without(next?.style?.join && !p.el.style?.join ? swap(p.col.els, p.e + 1, unjoin(next)) : p.col.els, p.e);
    return swap(blocks, p.s, { ...p.sec, cols: swap(p.sec.cols, p.c, { ...p.col, els }) });
  }
  if (p.sec.cols.length === 1) return swap(blocks, p.s, { ...p.sec, cols: [{ ...p.col, els: [] }] });
  // הרוחב של הטור שהוסר עובר לשכן שלו, כדי שלא יישאר חור
  const cols = without(p.sec.cols, p.c);
  const n = Math.min(p.c, cols.length - 1);
  const free = p.sec.cols.reduce((m, c) => m + c.w, 0) <= 12 ? p.col.w : 0;
  return swap(blocks, p.s, { ...p.sec, cols: swap(cols, n, { ...cols[n], w: Math.min(12, cols[n].w + free) }) });
}

/** מזהים חדשים לכל מה שבפנים */
export const cloneEl = (e: El): El => ({ ...structuredClone(e), id: newId() });
export const cloneCol = (c: Col): Col => ({ ...structuredClone(c), id: newId(), els: c.els.map(cloneEl) });
/** השם לקישור לא עובר לעותק: שני אזורים עם אותו שם, והקישור לא יודע לאן */
export const cloneSection = (b: Block): Block => ({ ...restyle(structuredClone(b), "anchor", ""), id: newId(), cols: b.cols.map(cloneCol) });

export type Piece = { k: "sec"; sec: Block } | { k: "col"; col: Col } | { k: "el"; el: El };
/** לאן: בין אזורים, בין טורים, או בין אלמנטים בטור. join: באותה שורה, אחרי האלמנט שלפניו או לפני זה שאחריו */
export type Target = { k: "sec"; i: number } | { k: "col"; sec: string; i: number } | { k: "el"; col: string; i: number; join?: "after" | "before" };

/** מכניס חלק למקום. חלק קטן שמונח בין אזורים מקבל אזור משלו */
export function insert(blocks: Block[], piece: Piece, to: Target): Block[] {
  if (to.k === "sec") {
    const sec: Block = piece.k === "sec" ? piece.sec : { ...emptySection(), cols: [piece.k === "col" ? { ...piece.col, w: 12 } : { ...emptyCol(), els: [unjoin(piece.el)] }] };
    return at(blocks, to.i, sec);
  }
  if (to.k === "col") {
    const p = locate(blocks, to.sec);
    if (p?.k !== "sec" || p.sec.type !== SECTION || piece.k === "sec") return blocks;
    const col = piece.k === "col" ? piece.col : { ...emptyCol(), els: [unjoin(piece.el)] };
    // אזור שכבר יורד לכמה שורות שומר על הרוחב של הטורים שלו, והחדש מצטרף לשורה
    const next = at(p.sec.cols, to.i, col);
    return swap(blocks, p.s, { ...p.sec, cols: p.sec.cols.reduce((m, c) => m + c.w, 0) > 12 ? next : fit(next) });
  }
  if (piece.k !== "el") return blocks;
  const p = locate(blocks, to.col);
  if (p?.k !== "col") return blocks;
  const next = p.col.els[to.i];
  const el = to.i > 0 && (to.join === "after" || next?.style?.join) ? joined(piece.el) : unjoin(piece.el);
  const els = to.join === "before" && next ? swap(p.col.els, to.i, joined(next)) : p.col.els;
  return patch(blocks, to.col, { col: (c) => ({ ...c, els: at(els, to.i, el) }) });
}

const joined = (e: El): El => ({ ...e, style: { ...e.style, join: "1" } });
const unjoin = (e: El): El => {
  if (!e.style?.join) return e;
  const { join: _, ...style } = e.style;
  const { style: __, ...rest } = e;
  return Object.keys(style).length ? { ...rest, style } : rest;
};

/** טורים שכבר לא נכנסים בשורה אחת מתחלקים שווה */
export function fit(cols: Col[]): Col[] {
  if (cols.length < 2 || cols.length > 6 || cols.reduce((m, c) => m + c.w, 0) <= 12) return cols;
  const w = Math.floor(12 / cols.length);
  return cols.map((c, i) => ({ ...c, w: i < 12 - w * cols.length ? w + 1 : w }));
}

/** רוחב חדש לטור אחד. השכן שלו בשורה נותן או מקבל את ההפרש, כמו בגרירת הקו, ולכן שום טור לא נופל לשורה הבאה */
export function setWidth(cols: Col[], id: string, w: number): Col[] {
  let row: number[] = [];
  let sum = 0;
  for (let i = 0; i < cols.length; i++) {
    if (sum + cols[i].w > 12) {
      if (row.some((j) => cols[j].id === id)) break;
      row = [];
      sum = 0;
    }
    row.push(i);
    sum += cols[i].w;
  }
  const at = row.findIndex((j) => cols[j].id === id);
  if (at < 0) return cols;
  const me = row[at];
  const near = row[at + 1] ?? row[at - 1];
  if (near === undefined) return swap(cols, me, { ...cols[me], w: Math.max(2, Math.min(12, w)) });
  const free = 12 - sum;
  const to = Math.max(2, Math.min(cols[me].w + free + cols[near].w - 2, w));
  const d = to - cols[me].w;
  const give = d > free ? d - free : d < 0 && !free ? d : 0;
  return swap(swap(cols, me, { ...cols[me], w: to }), near, { ...cols[near], w: cols[near].w - give });
}

export function take(blocks: Block[], id: string): Piece | null {
  const p = locate(blocks, id);
  return !p ? null : p.k === "sec" ? { k: "sec", sec: p.sec } : p.k === "col" ? { k: "col", col: p.col } : { k: "el", el: p.el };
}

/** מזיז חלק קיים. היעד נמדד לפני שהחלק יצא ממקומו */
export function move(blocks: Block[], id: string, to: Target): Block[] {
  const p = locate(blocks, id);
  const piece = take(blocks, id);
  if (!p || !piece) return blocks;
  let t = to;
  if (to.k === "sec" && p.k === "sec" && p.s < to.i) t = { ...to, i: to.i - 1 };
  if (to.k === "col" && p.k === "col" && p.sec.id === to.sec) {
    const cols = without(p.sec.cols, p.c);
    return swap(blocks, p.s, { ...p.sec, cols: at(cols, p.c < to.i ? to.i - 1 : to.i, p.col) });
  }
  if (to.k === "el" && p.k === "el" && p.col.id === to.col && p.e < to.i) t = { ...to, i: to.i - 1 };
  // האזור שממנו לקחנו את הטור האחרון נשאר עם טור ריק, והמזהה שלו לא מתנגש עם הטור שזז
  let rest = remove(blocks, id);
  if (p.k === "col" && p.sec.cols.length === 1) rest = swap(blocks, p.s, { ...p.sec, cols: [emptyCol()] });
  return insert(rest, piece, t);
}

export function duplicate(blocks: Block[], id: string): { blocks: Block[]; id: string } {
  const p = locate(blocks, id);
  if (!p) return { blocks, id };
  if (p.k === "sec") {
    const x = cloneSection(p.sec);
    return { blocks: at(blocks, p.s + 1, x), id: x.id };
  }
  if (p.k === "col") {
    const x = cloneCol(p.col);
    return { blocks: insert(blocks, { k: "col", col: x }, { k: "col", sec: p.sec.id, i: p.c + 1 }), id: x.id };
  }
  const x = cloneEl(p.el);
  return { blocks: patch(blocks, p.col.id, { col: (c) => ({ ...c, els: at(c.els, p.e + 1, x) }) }), id: x.id };
}

/** צעד אחד למעלה או למטה. אלמנט שבקצה הטור עובר לטור הבא */
export function nudge(blocks: Block[], id: string, dir: -1 | 1): Block[] {
  const p = locate(blocks, id);
  if (!p) return blocks;
  if (p.k === "sec") return move(blocks, id, { k: "sec", i: dir < 0 ? Math.max(0, p.s - 1) : Math.min(blocks.length, p.s + 2) });
  if (p.k === "col") return move(blocks, id, { k: "col", sec: p.sec.id, i: dir < 0 ? Math.max(0, p.c - 1) : Math.min(p.sec.cols.length, p.c + 2) });
  // בתוך שורה של כמה אלמנטים מחליפים מקום עם השכן, ומחוץ לה מדלגים על שורה שלמה
  const els = p.col.els;
  const same = (i: number) => !!els[i]?.style?.join;
  if (dir < 0 && p.e > 0) {
    if (same(p.e)) return move(blocks, id, { k: "el", col: p.col.id, i: p.e - 1, join: "before" });
    let i = p.e - 1;
    while (i > 0 && same(i)) i--;
    return move(blocks, id, { k: "el", col: p.col.id, i });
  }
  if (dir > 0 && p.e < els.length - 1) {
    if (same(p.e + 1)) return move(blocks, id, { k: "el", col: p.col.id, i: p.e + 2, join: "after" });
    let i = p.e + 2;
    while (same(i)) i++;
    return move(blocks, id, { k: "el", col: p.col.id, i });
  }
  const next = p.sec.cols[p.c + dir];
  return next ? move(blocks, id, { k: "el", col: next.id, i: dir < 0 ? next.els.length : 0 }) : blocks;
}

/** חלוקה חדשה לטורים. מה שהיה בטור שנעלם עובר לאחרון שנשאר */
export function setWidths(blocks: Block[], id: string, widths: number[]): Block[] {
  return patch(blocks, id, {
    sec: (b) => {
      const cols = widths.map((w, i) => (b.cols[i] ? { ...b.cols[i], w } : emptyCol(w)));
      const extra = b.cols.slice(widths.length).flatMap((c) => c.els);
      if (extra.length) cols[cols.length - 1] = { ...cols[cols.length - 1], els: [...cols[cols.length - 1].els, ...extra] };
      return { ...b, cols };
    },
  });
}

/** סגנון: ערך ריק מוחק, כדי שהעץ יישאר קטן ונקי */
export function restyle<T extends { style?: Style }>(node: T, key: string, value: string): T {
  const style = { ...node.style };
  if (value) style[key] = value;
  else delete style[key];
  const { style: _, ...rest } = node;
  return (Object.keys(style).length ? { ...rest, style } : rest) as T;
}

/** ערך שחל רק במסך אחד. null מחזיר אותו להיות כמו במסך הגדול יותר */
export function relayer<T extends Layers>(node: T, at: "tab" | "mob", key: string, value: string | null): T {
  const layer = { ...node[at] };
  if (value === null) delete layer[key];
  else layer[key] = value;
  const { [at]: _, ...rest } = node;
  return (Object.keys(layer).length ? { ...rest, [at]: layer } : rest) as T;
}

export function setHidden<T extends { hidden?: boolean }>(node: T, on: boolean): T {
  const { hidden: _, ...rest } = node;
  return (on ? { ...rest, hidden: true } : rest) as T;
}

/* ---------- שדה אחד באלמנט: title, או images.2, או rows.1.q ---------- */

export type FieldAt = { field: string; index?: number; sub?: string };

export function readEl(el: El, { field, index, sub }: FieldAt): string | undefined {
  const v = el.data[field];
  if (index === undefined) return typeof v === "string" ? v : undefined;
  const row = Array.isArray(v) ? v[index] : undefined;
  if (sub) return row && typeof row === "object" ? String((row as Record<string, unknown>)[sub] ?? "") : undefined;
  return typeof row === "string" ? row : undefined;
}

/** תמונה בגלריה שקיבלה ערך ריק יוצאת מהרשימה */
export function writeEl(el: El, { field, index, sub }: FieldAt, value: unknown): El {
  if (index === undefined) return { ...el, data: { ...el.data, [field]: value } };
  const list = Array.isArray(el.data[field]) ? [...(el.data[field] as unknown[])] : [];
  if (index > list.length) return el;
  if (sub) list[index] = { ...((list[index] as object) ?? {}), [sub]: value };
  else if (value === "") list.splice(index, 1);
  else list[index] = value;
  return { ...el, data: { ...el.data, [field]: list } };
}
