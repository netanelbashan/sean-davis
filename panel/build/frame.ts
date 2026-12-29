"use client";
/* מדידות בתוך החלון של האתר: איפה כל חלק יושב, ולאן אפשר להפיל */
import { SECTION, locate, type Block, type Target } from "@/panel/lib/build";
import type { Rect } from "./store";

type Kind = "sec" | "col" | "el";
export const SIZES = { desk: { w: 1440, h: 900 }, tab: { w: 820, h: 1100 }, mob: { w: 390, h: 780 } } as const;

const union = (rs: Rect[]): Rect => {
  const left = Math.min(...rs.map((r) => r.left));
  const top = Math.min(...rs.map((r) => r.top));
  return { left, top, width: Math.max(...rs.map((r) => r.left + r.width)) - left, height: Math.max(...rs.map((r) => r.top + r.height)) - top };
};

/** אזור קבוע עטוף בסימון שלא תופס מקום, אז מודדים את מה שבתוכו */
export function boxOf(n: HTMLElement): Rect {
  if (n.style.display !== "contents") return n.getBoundingClientRect();
  const kids = [...n.children].map((c) => c.getBoundingClientRect()).filter((r) => r.height > 0);
  return kids.length ? union(kids) : { left: 0, top: 0, width: 0, height: 0 };
}

export const nodeOf = (doc: Document | null | undefined, id: string | null) => (doc && id ? doc.querySelector<HTMLElement>(`[data-n="${id}"]`) : null);

/** גבהים שתלויים במסך (vh) נמדדים לפי מסך רגיל ולא לפי הגובה של החלון בעורך, אחרת פתיח של מסך מלא היה נמתח */
export function prepare(win: Window, size: () => { w: number; h: number }) {
  const seen = new WeakSet<CSSStyleSheet>();
  const media: [MediaList, string][] = [];
  const yes = "(min-width:0px)";
  const no = "(max-width:0px)";
  const solve = (q: string) => {
    const { w, h } = size();
    return q
      .replace(/\(prefers-reduced-motion:\s*reduce\)/g, yes)
      .replace(/\(prefers-reduced-motion:\s*no-preference\)/g, no)
      .replace(/\((min|max)-height:\s*([\d.]+)px\)/g, (_, m, n) => ((m === "min" ? h >= +n : h <= +n) ? yes : no))
      .replace(/\((min|max)-aspect-ratio:\s*(\d+)\s*\/\s*(\d+)\)/g, (_, m, a, b) => ((m === "min" ? w / h >= +a / +b : w / h <= +a / +b) ? yes : no));
  };
  const walk = (rules: CSSRuleList) => {
    for (const r of rules) {
      const rule = r as CSSMediaRule & CSSStyleRule;
      if (rule.media && /height|aspect|reduced-motion/.test(rule.media.mediaText)) media.push([rule.media, rule.media.mediaText]);
      if (rule.style && /vh/.test(rule.style.cssText)) rule.style.cssText = rule.style.cssText.replace(/(-?\d*\.?\d+)[sdl]?vh\b/g, "calc($1 * var(--pnx-vh))");
      if (rule.cssRules?.length) walk(rule.cssRules);
    }
  };
  const scan = () => {
    const from = media.length;
    for (const s of win.document.styleSheets)
      if (!seen.has(s))
        try {
          walk(s.cssRules);
          seen.add(s);
        } catch {}
    for (const [m, q] of media.slice(from)) m.mediaText = solve(q);
  };
  // בגיליון נפרד ולא על ה-html עצמו: טעינה מחדש של העמוד מוחקת מה שנכתב שם
  const sheet = new (win as unknown as typeof globalThis).CSSStyleSheet();
  win.document.adoptedStyleSheets = [...win.document.adoptedStyleSheets, sheet];
  const resize = () => {
    // האתר מוקטן כדי להיכנס. סרגלי כתיבה שבתוכו חוזרים לגודל רגיל
    const f = win.frameElement as HTMLElement | null;
    const s = f?.offsetWidth ? f.getBoundingClientRect().width / f.offsetWidth : 1;
    const head = win.document.querySelector("body header")?.getBoundingClientRect().height ?? 0;
    sheet.replaceSync(`:root{--pnx-vh:${size().h / 100}px;--pnx-un:${(1 / (s || 1)).toFixed(3)};--pnx-head:${head < 200 ? head : 0}px}`);
    for (const [m, q] of media) m.mediaText = solve(q);
  };
  scan();
  resize();
  const mo = new MutationObserver((list) => {
    scan();
    for (const m of list) for (const n of m.addedNodes) if ((n as Element).tagName === "LINK") n.addEventListener("load", scan);
  });
  mo.observe(win.document.head, { childList: true });
  mo.observe(win.document.body, { childList: true });
  return { resize, stop: () => mo.disconnect() };
}

/* ---------- לאן זה ייפול ---------- */

export type Hit = { target: Target; rect: Rect; fill?: boolean };
/** אלמנטים קטנים שאפשר לשים זה ליד זה */
const SMALL = new Set(["button", "image", "eyebrow"]);

export function hitCanvas(doc: Document, blocks: Block[], piece: { k: Kind; type?: string }, x: number, y: number, scale: number): Hit | null {
  const W = doc.documentElement.clientWidth;
  const list = blocks
    .map((b, i) => ({ b, i, n: nodeOf(doc, b.id) }))
    .filter((s) => s.n)
    .map((s) => ({ ...s, r: boxOf(s.n!) }))
    .filter((s) => s.r.height > 0);
  const line = (top: number): Rect => ({ left: 0, top, width: W, height: 0 });
  if (!list.length) return { target: { k: "sec", i: blocks.length }, rect: line(120) };

  const s = list.find((z) => y < z.r.top + z.r.height) ?? list.at(-1)!;
  const end = s.r.top + s.r.height;
  const between = (after: boolean): Hit => ({ target: { k: "sec", i: s.i + (after ? 1 : 0) }, rect: line(after ? end : s.r.top) });
  const edge = Math.min(22 / scale, s.r.height * 0.16);
  if (piece.k === "sec" || s.b.type !== SECTION) return between(y > s.r.top + s.r.height / 2);
  if (y < s.r.top + edge) return between(false);
  if (y > end - edge) return between(true);

  const cols = s.b.cols.map((c, i) => ({ c, i, n: nodeOf(doc, c.id) })).flatMap((c) => (c.n ? [{ ...c, r: c.n.getBoundingClientRect() }] : [])).filter((c) => c.r.width > 0);
  if (!cols.length) return between(true);
  const far = (r: DOMRect) => Math.hypot(Math.max(r.left - x, 0, x - r.right), Math.max(r.top - y, 0, y - r.bottom) * 2);
  const c = cols.reduce((a, b) => (far(b.r) < far(a.r) ? b : a));
  // האתר מימין לשמאל: הצד הימני של טור הוא "לפניו"
  const beside = (after: boolean): Hit => ({ target: { k: "col", sec: s.b.id, i: c.i + (after ? 1 : 0) }, rect: { left: after ? c.r.left : c.r.right, top: c.r.top, width: 0, height: c.r.height } });
  if (piece.k === "col") return beside(x < (c.r.left + c.r.right) / 2);
  const side = Math.min(26 / scale, c.r.width * 0.14);
  if (s.b.cols.length < 6 && c.c.els.length) {
    if (x > c.r.right - side) return beside(false);
    if (x < c.r.left + side) return beside(true);
  }
  if (!c.c.els.length) return { target: { k: "el", col: c.c.id, i: 0 }, rect: c.r, fill: true };

  const els = c.c.els.map((e, i) => ({ e, i, n: nodeOf(doc, e.id) })).flatMap((e) => (e.n ? [{ ...e, r: e.n.getBoundingClientRect() }] : [])).filter((e) => e.r.height > 0);
  if (!els.length) return { target: { k: "el", col: c.c.id, i: 0 }, rect: c.r, fill: true };
  const rows: { from: number; to: number; r: Rect; els: typeof els }[] = [];
  for (const e of els) {
    const last = rows.at(-1);
    if (e.e.style?.join && last) Object.assign(last, { to: e.i, r: union([last.r, e.r]), els: [...last.els, e] });
    else rows.push({ from: e.i, to: e.i, r: e.r, els: [e] });
  }
  const over = rows.find((r) => y >= r.r.top && y <= r.r.top + r.r.height);
  if (over && SMALL.has(piece.type ?? "")) {
    for (const e of over.els) {
      if (!SMALL.has(e.e.type)) continue;
      const r = (e.n!.firstElementChild ?? e.n!).getBoundingClientRect();
      const pad = Math.max(20, r.width * 0.3);
      const bar = (l: number): Rect => ({ left: l, top: r.top, width: 0, height: r.height });
      if (x > r.right - pad && x < r.right + 80) return { target: { k: "el", col: c.c.id, i: e.i, join: e.e.style?.join ? "after" : "before" }, rect: bar(r.right + 6) };
      if (x < r.left + pad && x > r.left - 160) return { target: { k: "el", col: c.c.id, i: e.i + 1, join: "after" }, rect: bar(r.left - 6) };
    }
  }
  const n = rows.findIndex((r) => y < r.r.top + r.r.height / 2);
  const at = n < 0 ? rows.length : n;
  const a = rows[at - 1]?.r;
  const b = rows[at]?.r;
  const top = a && b ? (a.top + a.height + b.top) / 2 : b ? b.top - 8 : a!.top + a!.height + 8;
  return { target: { k: "el", col: c.c.id, i: at < rows.length ? rows[at].from : rows.at(-1)!.to + 1 }, rect: { left: c.r.left, top, width: c.r.width, height: 0 } };
}

/** אותו דבר, ברשימת השכבות */
export function hitLayers(box: HTMLElement, blocks: Block[], kind: Kind, y: number): Hit | null {
  const rows = [...box.querySelectorAll<HTMLElement>("[data-lid]")].map((n) => ({ n, id: n.dataset.lid!, r: n.getBoundingClientRect() }));
  if (!rows.length) return { target: { k: "sec", i: blocks.length }, rect: box.getBoundingClientRect() };
  const line = (r: DOMRect, after: boolean): Rect => ({ left: r.left, top: after ? r.bottom : r.top, width: r.width, height: 0 });
  if (kind === "sec") {
    const tops = rows.filter((r) => locate(blocks, r.id)?.k === "sec");
    const groups = tops.map((t) => ({ t, g: (t.n.closest("li") ?? t.n).getBoundingClientRect() }));
    const g = groups.find(({ g }) => y < g.top + g.height / 2);
    const last = groups.at(-1)!;
    if (!g) return { target: { k: "sec", i: blocks.length }, rect: line(last.g, true) };
    return { target: { k: "sec", i: locate(blocks, g.t.id)!.s }, rect: line(g.g, false) };
  }
  const row = rows.find((r) => y < r.r.bottom) ?? rows.at(-1)!;
  const p = locate(blocks, row.id);
  if (!p) return null;
  const low = y > row.r.top + row.r.height / 2;
  const between: Hit = { target: { k: "sec", i: p.s + (low ? 1 : 0) }, rect: line(row.r, low) };
  if (p.sec.type !== SECTION) return between;
  if (kind === "col") {
    if (p.k === "sec") return { target: { k: "col", sec: p.sec.id, i: p.sec.cols.length }, rect: row.r, fill: true };
    return { target: { k: "col", sec: p.sec.id, i: p.c + (low ? 1 : 0) }, rect: line(row.r, low) };
  }
  if (p.k === "sec") {
    const third = (y - row.r.top) / row.r.height;
    if (third < 0.25) return { target: { k: "sec", i: p.s }, rect: line(row.r, false) };
    const col = p.sec.cols[0];
    return { target: { k: "el", col: col.id, i: col.els.length }, rect: row.r, fill: true };
  }
  if (p.k === "col") return { target: { k: "el", col: p.col.id, i: p.col.els.length }, rect: row.r, fill: true };
  return { target: { k: "el", col: p.col.id, i: p.e + (low ? 1 : 0) }, rect: line(row.r, low) };
}
