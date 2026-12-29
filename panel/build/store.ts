"use client";
/*
 * המוח של העורך: העץ של העמוד, מה נבחר, שמירה לבד, וביטול/חזרה.
 * החלון שבו מוצג האתר קורא מכאן ישר (lib/build-frame.ts), ולכן כל שינוי נראה באותו רגע.
 */
import { useSyncExternalStore } from "react";
import { loadBuild, saveBuild } from "@/panel/live";
import { EL_STYLE, ELEMENTS, HOME_ZONES, LINK_RE, PRESETS, newElement, videoEmbed, zoneName } from "@/panel/lib/blocks";
import { SECTION, cloneCol, cloneEl, cloneSection, duplicate, emptySection, hiddenAt, insert, locate, move, nudge, overLimit, patch, readEl, relayer, remove, restyle, same, setHidden, writeEl, type Block, type FieldAt, type Piece, type Col, type El, type Layers, type Spot, type Style, type Target } from "@/panel/lib/build";
import type { FrameStore, FrameToast } from "@/panel/lib/build-frame";
import { elFieldSpec } from "@/panel/lib/keys";

export type Device = "desk" | "tab" | "mob";
export type Save = "saved" | "dirty" | "saving" | "error" | "conflict";
/** מה גוררים: אלמנט חדש, אזור מוכן, או חלק שכבר בעמוד */
export type Source = { t: "el"; type: string } | { t: "sec"; key: string } | { t: "blank"; widths: number[] } | { t: "move"; id: string };
export type Rect = { left: number; top: number; width: number; height: number };
export type Drop = { target: Target; rect: Rect; on: "canvas" | "layers"; fill?: boolean };
export type Pick = { current?: string; title: string; onPick: (url: string) => void | Promise<void> };
export type Toast = FrameToast & { id: number };
export type Menu = { x: number; y: number; id: string };

type State = {
  pageId: number | null;
  published: boolean;
  blocks: Block[];
  sel: string | null;
  hov: string | null;
  device: Device;
  /** בטאבלט ובנייד: שינוי עיצוב נשמר רק למסך הזה, או לכולם */
  scope: "one" | "all";
  save: Save;
  error: string;
  /** המקום שנבחר ב"+" בין אזורים */
  at: number | null;
  tab: "add" | "set";
  addTab: "els" | "secs";
  drag: { src: Source; label: string; icon: string; x: number; y: number } | null;
  drop: Drop | null;
  canUndo: boolean;
  canRedo: boolean;
  menu: Menu | null;
  pick: Pick | null;
  toasts: Toast[];
  /** צופים בגרסה ישנה: בלי כלים */
  viewing: boolean;
  /** האתר בחלון מוכן */
  ready: number;
};

type Step = { t: "tree"; before: Block[]; after: Block[]; selB: string | null; selA: string | null; merge?: string; time: number } | { t: "ext"; undo: () => Promise<unknown>; redo: () => Promise<unknown> };

const CLIP = "panel-clip";
type Clip = { piece: Piece; style?: Style; kind: string };

export function createBuild(init: { pageId: number | null; blocks: Block[]; rev: string; published: boolean }) {
  let st: State = {
    pageId: init.pageId,
    published: init.published,
    blocks: init.blocks,
    sel: null,
    hov: null,
    device: "desk",
    scope: "one",
    save: "saved",
    error: "",
    at: null,
    tab: "add",
    addTab: "els",
    drag: null,
    drop: null,
    canUndo: false,
    canRedo: false,
    menu: null,
    pick: null,
    toasts: [],
    viewing: false,
    ready: 0,
  };
  let rev = init.rev;
  let undo: Step[] = [];
  let redo: Step[] = [];
  let dirty = false;
  let busy: Promise<boolean> | null = null;
  /** נשלח ולא ידוע אם נשמר: נפל החיבור, או שרעננו באמצע */
  let sent: Block[] | null = null;
  const LATE = `${CLIP}-late-${init.pageId}`;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const subs = new Set<() => void>();

  const set = (p: Partial<State>) => {
    st = { ...st, ...p };
    subs.forEach((f) => f());
  };
  const marks = () => ({ canUndo: undo.length > 0, canRedo: redo.length > 0 });

  /* ---------- שמירה ---------- */

  const later = (ms = 700) => {
    clearTimeout(timer);
    timer = setTimeout(flush, ms);
  };

  function flush(): Promise<boolean> {
    clearTimeout(timer);
    if (busy) return busy.then((ok) => (ok && dirty ? flush() : ok));
    if (!dirty || st.pageId === null) return Promise.resolve(true);
    const id = st.pageId;
    busy = (async () => {
      while (dirty) {
        dirty = false;
        set({ save: "saving" });
        const now = st.blocks;
        const r = await saveBuild(id, now, rev, sent).catch(() => null);
        if (!r) sent = now;
        if (r?.ok) {
          rev = r.value.rev;
          sent = null;
          try {
            sessionStorage.removeItem(LATE);
          } catch {}
          continue;
        }
        dirty = true;
        if (r && "conflict" in r && r.conflict) set({ save: "conflict", error: r.error });
        else {
          set({ save: "error", error: r?.error ?? "אין חיבור. מנסים שוב" });
          if (!r) later(4000);
        }
        return false;
      }
      set({ save: "saved", error: "" });
      return true;
    })().finally(() => (busy = null));
    return busy;
  }

  /** רעננו או יצאו לפני שהשמירה הסתיימה: שומרים את העמוד בצד, וכשחוזרים ממשיכים ממנו */
  function park() {
    try {
      sessionStorage.setItem(LATE, JSON.stringify({ time: Date.now(), blocks: st.blocks }));
    } catch {}
  }
  function resume() {
    try {
      const late = JSON.parse(sessionStorage.getItem(LATE) ?? "null") as { time: number; blocks: Block[] } | null;
      if (!late || Date.now() - late.time > 60000 || same(late.blocks, st.blocks)) return;
      sent = late.blocks;
      dirty = true;
      set({ blocks: late.blocks, save: "dirty" });
      later(1200);
    } catch {}
  }

  /** מישהו אחר (או קלוד) שינה את העמוד: לטעון את שלו, או לשמור את שלי מעליו */
  async function settle(mine: boolean) {
    if (st.pageId === null) return;
    const now = await loadBuild(st.pageId).catch(() => null);
    if (!now) return;
    rev = now.rev;
    if (mine) {
      dirty = true;
      return void flush();
    }
    dirty = false;
    undo = [];
    redo = [];
    set({ blocks: now.blocks, sel: locate(now.blocks, st.sel) ? st.sel : null, save: "saved", error: "", ...marks() });
  }

  /** חזרו ללשונית: אם העמוד השתנה בינתיים ואין כאן שינויים, פשוט מציגים את החדש */
  async function peek() {
    if (st.pageId === null || dirty || busy || st.viewing) return;
    const now = await loadBuild(st.pageId).catch(() => null);
    if (!now || dirty || busy || now.rev === rev) return;
    rev = now.rev;
    undo.push({ t: "tree", before: st.blocks, after: now.blocks, selB: null, selA: null, time: 0 });
    set({ blocks: now.blocks, sel: locate(now.blocks, st.sel) ? st.sel : null, ...marks() });
    toast({ text: "העמוד התעדכן ממקום אחר" });
  }

  /* ---------- שינוי, ביטול וחזרה ---------- */

  /** false: השינוי לא נכנס, ונאמר למה */
  function apply(next: Block[], o: { sel?: string | null; merge?: string } = {}): boolean {
    const sel = o.sel === undefined ? st.sel : o.sel;
    if (st.viewing || same(next, st.blocks)) {
      if (sel !== st.sel) set({ sel });
      return true;
    }
    const over = overLimit(next);
    if (over) return toast({ text: over, tone: "error" }), false;
    const last = undo.at(-1);
    const time = Date.now();
    if (o.merge && last?.t === "tree" && last.merge === o.merge && time - last.time < 3000) undo[undo.length - 1] = { ...last, after: next, selA: sel, time };
    else undo = [...undo.slice(-99), { t: "tree", before: st.blocks, after: next, selB: st.sel, selA: sel, merge: o.merge, time }];
    redo = [];
    dirty = true;
    set({ blocks: next, sel, save: st.save === "conflict" ? "conflict" : "dirty", ...marks() });
    if (st.save !== "conflict") later();
    return true;
  }

  async function step(back: boolean) {
    const from = back ? undo : redo;
    const s = from.pop();
    if (!s) return;
    (back ? redo : undo).push(s);
    if (s.t === "ext") {
      set(marks());
      await (back ? s.undo : s.redo)();
      return;
    }
    dirty = true;
    const blocks = back ? s.before : s.after;
    const sel = back ? s.selB : s.selA;
    // "אותו שינוי" לא נמשך מעבר לביטול
    if (undo.length) undo[undo.length - 1] = { ...undo[undo.length - 1], ...(undo.at(-1)!.t === "tree" ? { merge: undefined } : {}) } as Step;
    set({ blocks, sel: locate(blocks, sel) ? sel : null, save: "dirty", ...marks() });
    later(300);
  }

  /* ---------- הודעות ---------- */

  function toast(t: FrameToast) {
    const id = Date.now() + Math.random();
    set({ toasts: [...st.toasts.slice(-2), { ...t, id }] });
    setTimeout(() => set({ toasts: st.toasts.filter((x) => x.id !== id) }), t.undo ? 7000 : 4500);
  }

  /* ---------- פעולות ---------- */

  const spot = (id: string | null = st.sel): Spot | null => locate(st.blocks, id);
  const isFixed = (p: Spot | null) => p?.k === "sec" && p.sec.type !== SECTION;

  /** אזור חדש בעמוד שכבר באתר מחכה מוסתר, עד שהוא מוכן */
  const wait = (p: Piece): Piece => (p.k === "sec" && st.published ? { k: "sec", sec: { ...p.sec, hidden: true } } : p);

  /** המקום הטבעי למשהו חדש שהוסיפו בלחיצה ולא בגרירה: אחרי מה שנבחר */
  function nextSpot(k: Piece["k"]): Target {
    const p = spot();
    if (st.at !== null) return { k: "sec", i: st.at };
    if (!p) return { k: "sec", i: st.blocks.length };
    if (k === "sec" || isFixed(p)) return { k: "sec", i: p.s + 1 };
    if (k === "col") return { k: "col", sec: p.sec.id, i: p.k === "sec" ? p.sec.cols.length : p.c + 1 };
    if (p.k === "el") {
      let i = p.e + 1;
      while (p.col.els[i]?.style?.join) i++;
      return { k: "el", col: p.col.id, i };
    }
    const col = p.k === "col" ? p.col : p.sec.cols.at(-1)!;
    return { k: "el", col: col.id, i: col.els.length };
  }

  function put(piece: Piece, target: Target) {
    const id = piece.k === "sec" ? piece.sec.id : piece.k === "col" ? piece.col.id : piece.el.id;
    let next = insert(st.blocks, piece, target);
    // אלמנט חדש שקיבל אזור משלו בעמוד שבאתר: גם האזור הזה מחכה
    if (piece.k !== "sec" && target.k === "sec" && st.published) next = next.map((b) => (st.blocks.some((x) => x.id === b.id) ? b : setHidden(b, true)));
    set({ at: null });
    if (apply(next, { sel: id })) set({ tab: "set" });
  }

  const pieceOf = (src: Source): Piece | null => {
    if (src.t === "el") return { k: "el", el: newElement(src.type) };
    if (src.t === "sec") return wait({ k: "sec", sec: PRESETS[src.key].make() });
    if (src.t === "blank") return wait({ k: "sec", sec: emptySection(src.widths) });
    return null;
  };

  const api = {
    get: () => st,
    subscribe(f: () => void) {
      subs.add(f);
      return () => void subs.delete(f);
    },
    set,
    apply,
    flush,
    park,
    resume,
    settle,
    peek,
    toast,
    spot,
    isDirty: () => dirty || !!busy,
    undo: () => step(true),
    redo: () => step(false),
    select(id: string | null) {
      if (id === st.sel) return;
      set({ sel: id, at: null, menu: null, ...(id ? { tab: "set" as const } : {}) });
    },
    add(src: Source, target?: Target) {
      const p = pieceOf(src);
      if (p) put(p, target ?? nextSpot(p.k));
    },
    drop(src: Source, target: Target) {
      if (src.t !== "move") return api.add(src, target);
      apply(move(st.blocks, src.id, target), { sel: src.id });
    },
    del(id = st.sel) {
      const p = spot(id);
      if (!p || !id) return;
      if (isFixed(p)) return toast({ text: "את האזור הזה אפשר להסתיר, לא למחוק" });
      const near = p.k === "el" ? (p.col.els[p.e + 1] ?? p.col.els[p.e - 1])?.id ?? p.col.id : p.k === "col" ? p.sec.id : null;
      apply(remove(st.blocks, id), { sel: near });
    },
    dup(id = st.sel) {
      const p = spot(id);
      if (!p || !id) return;
      if (isFixed(p)) return toast({ text: "אזור קבוע מופיע פעם אחת בעמוד" });
      const r = duplicate(st.blocks, id);
      apply(p.k === "sec" && st.published ? patch(r.blocks, r.id, { sec: (b) => setHidden(b, true) }) : r.blocks, { sel: r.id });
    },
    nudge(dir: -1 | 1, id = st.sel) {
      if (id) apply(nudge(st.blocks, id, dir));
    },
    setDevice: (device: Device) => set({ device, scope: "one", menu: null }),
    /** בחירת עיצוב. במחשב היא חלה על כל המסכים, ובטאבלט או בנייד רק שם, אלא אם בחרו "בכל המסכים". null = חזרה לערך של המסך הגדול יותר */
    look(id: string, key: string, value: string | null, o: { merge?: string; all?: boolean } = {}) {
      const p = spot(id);
      if (!p) return;
      // null הוא תמיד "להוריד את מה ששונה במסך הזה". הערך של המחשב לא נמחק ככה
      const here = st.device !== "desk" && (value === null || (st.scope === "one" && !o.all));
      const edit = <T extends Layers>(n: T): T => {
        if (here) return relayer(n, st.device as "tab" | "mob", key, value);
        const base = key === "w" ? { ...n, w: Number(value) || 12 } : "data" in n && isLook(p, key) ? { ...n, data: { ...(n as unknown as El).data, [key]: value ?? "" } } : restyle(n, key, value ?? "");
        // "בכל המסכים" באמת אומר בכולם: מה שהיה שונה בטאבלט ובנייד מתיישר
        return st.device === "desk" ? base : relayer(relayer(base, "tab", key, null), "mob", key, null);
      };
      apply(patch(st.blocks, id, { sec: edit, col: edit, el: edit }), { merge: o.merge });
    },
    /** באילו מסכים רואים: אותיות מתוך d t m. הכל = בלי הגבלה */
    screens(id: string, on: string) {
      apply(patch(st.blocks, id, { sec: (n) => restyleOn(n, on), col: (n) => restyleOn(n, on), el: (n) => restyleOn(n, on) }));
    },
    hide(id = st.sel) {
      const p = spot(id);
      if (!p || !id) return;
      const node = p.k === "el" ? p.el : p.k === "col" ? p.col : p.sec;
      const whole = p.k !== "col" && (node as El).hidden;
      const c = st.device[0];
      const on = node.style?.on ?? "dtm";
      // להציג: קודם כל שיראו את זה במסך שמסתכלים עליו, גם אם הוסתר רק בו
      if (!isFixed(p) && !on.includes(c)) {
        const more = [..."dtm"].filter((x) => x === c || on.includes(x)).join("");
        const show = <T extends Layers & { hidden?: boolean }>(n: T): T => setHidden(restyleOn(n, more), false);
        apply(patch(st.blocks, id, { sec: show, col: show, el: show }));
        return toast({ text: `מופיע ב${SCREEN[st.device]}` });
      }
      if (st.device !== "desk" && !whole && !isFixed(p)) {
        api.screens(id, on.replace(c, ""));
        return toast({ text: `מוסתר ב${SCREEN[st.device]}. בשאר המסכים לא השתנה כלום` });
      }
      if (p.k === "col") return;
      apply(patch(st.blocks, id, { sec: (b) => setHidden(b, !whole), el: (e) => setHidden(e, !whole) }));
      if (!whole && p.k === "sec" && p.sec.type === "homeorder") toast({ text: "שימו לב: הכפתורים באתר מובילים לטופס הזה" });
    },
    copy(id = st.sel) {
      const p = spot(id);
      if (!p || isFixed(p)) return;
      const piece: Piece = p.k === "sec" ? { k: "sec", sec: p.sec } : p.k === "col" ? { k: "col", col: p.col } : { k: "el", el: p.el };
      const kind = p.k === "el" ? p.el.type : p.k;
      try {
        localStorage.setItem(CLIP, JSON.stringify({ piece, style: (p.k === "sec" ? p.sec : p.k === "col" ? p.col : p.el).style, kind } satisfies Clip));
        toast({ text: "הועתק" });
      } catch {}
    },
    clip(): Clip | null {
      try {
        const c = JSON.parse(localStorage.getItem(CLIP) ?? "null") as Clip | null;
        return c?.piece && (c.piece.k !== "el" || ELEMENTS[c.piece.el.type]) ? c : null;
      } catch {
        return null;
      }
    },
    paste() {
      const c = api.clip();
      if (!c) return;
      const p = c.piece;
      const copy: Piece = p.k === "sec" ? wait({ k: "sec", sec: cloneSection(p.sec) }) : p.k === "col" ? { k: "col", col: cloneCol(p.col) } : { k: "el", el: cloneEl(p.el) };
      put(copy, nextSpot(p.k));
    },
    /** מעביר רק את המראה: צבע, רווחים ויישור, ובאותו סוג אלמנט גם את אפשרויות המראה שלו */
    pasteStyle(id = st.sel) {
      const c = api.clip();
      const p = spot(id);
      if (!c || !p || !id || isFixed(p) || c.piece.k !== p.k) return;
      const from = c.piece;
      // באילו מסכים רואים, שם לקישור ומקום בשורה שייכים לחלק עצמו ולא למראה שלו
      const OWN = ["on", "anchor", "join"];
      const dress = (n: Layers, look: Style = {}): Style => ({ ...Object.fromEntries(Object.entries(look).filter(([k]) => !OWN.includes(k))), ...Object.fromEntries(Object.entries(n.style ?? {}).filter(([k]) => OWN.includes(k))) });
      apply(
        patch(st.blocks, id, {
          sec: (b) => ({ ...b, style: dress(b, c.style), tab: (from as { sec: Block }).sec.tab, mob: (from as { sec: Block }).sec.mob }),
          // גם העיצוב של טאבלט ונייד עובר, חוץ מהרוחב: הוא שייך לטור עצמו
          col: (x) => {
            const lay = (d: "tab" | "mob") => {
              const { w: _, ...look } = (from as { col: Col }).col[d] ?? {};
              const all = { ...look, ...(x[d]?.w !== undefined ? { w: x[d].w } : {}) };
              return Object.keys(all).length ? all : undefined;
            };
            return { ...x, style: dress(x, c.style), tab: lay("tab"), mob: lay("mob") };
          },
          el: (e) => {
            const spec = ELEMENTS[e.type];
            const looks = from.k === "el" && from.el.type === e.type ? Object.fromEntries(Object.entries(spec.fields).filter(([, f]) => f.look).map(([k]) => [k, from.el.data[k]])) : {};
            const style = Object.fromEntries(Object.entries(c.style ?? {}).filter(([k]) => spec.style.includes(k) && EL_STYLE[k]));
            return { ...e, data: { ...e.data, ...looks }, style: dress(e, style), ...(from.k === "el" && from.el.type === e.type ? { tab: from.el.tab, mob: from.el.mob } : {}) };
          },
        })
      );
    },
    /** שדה אחד. מה שלא עובר בשרת לא נכנס, כדי ששגיאה אחת לא תעצור את השמירה של כל העמוד */
    setField(id: string, at: FieldAt, value: unknown, merge?: string): boolean {
      const p = spot(id);
      if (p?.k !== "el") return false;
      const f = elFieldSpec(p.el.type, at.field, at.sub);
      let v = value;
      if (typeof v === "string" && f) {
        if (f.kind === "link") {
          v = fixLink(v);
          if (v && !LINK_RE.test(v as string)) return toast({ text: "קישור לא תקין. אפשר ‎/about‎, ‎#contact‎, מספר טלפון או https://", tone: "error" }), false;
        } else if (f.kind === "video") {
          v = v.trim();
          if (v) v = `https://${(v as string).replace(/^https?:\/\//, "")}`;
          if (v && !videoEmbed(v as string)) return toast({ text: "צריך קישור לסרטון מיוטיוב או מוימאו", tone: "error" }), false;
        } else if (f.max) v = v.slice(0, f.max);
      }
      if (at.index === undefined && typeof v === "string" && readEl(p.el, at) === v) return true;
      apply(patch(st.blocks, id, { el: (e) => writeEl(e, at, v) }), { merge });
      return true;
    },
  };

  const frame: FrameStore = {
    subscribe: api.subscribe,
    get: () => st,
    setField: api.setField,
    saved(u, r) {
      undo = [...undo.slice(-99), { t: "ext", undo: u, redo: r }];
      redo = [];
      set(marks());
    },
    toast,
    pickImage: (pick) => set({ pick }),
  };

  return { ...api, frame };
}

export const SCREEN: Record<Device, string> = { desk: "מחשב", tab: "טאבלט", mob: "נייד" };

const isLook = (p: Spot, key: string) => p.k === "el" && !!ELEMENTS[p.el.type]?.fields[key];

function restyleOn<T extends Layers>(n: T, on: string): T {
  if (on === "dtm") return restyle(n, "on", "");
  // לא מופיע בשום מסך: גם זו בחירה, ולכן נשמר ערך ריק ולא נמחק
  return { ...n, style: { ...n.style, on } };
}

/** מוסתר במסך שמסתכלים עליו עכשיו */
export const isHidden = (p: Spot, device: Device) => hiddenAt(p.k === "el" ? p.el : p.k === "col" ? p.col : p.sec, device);

/** הערך שרואים במסך הזה, ומאיפה הוא מגיע */
export function valueAt(node: Layers & { w?: number; data?: Record<string, unknown> }, key: string, device: Device): { value: string; from: Device } {
  if (device === "mob" && node.mob?.[key] !== undefined) return { value: node.mob[key], from: "mob" };
  if (device !== "desk" && node.tab?.[key] !== undefined) return { value: node.tab[key], from: "tab" };
  // טורים יורדים זה מתחת לזה במסך קטן, אלא אם נקבע אחרת
  if (key === "w") return { value: device === "desk" ? String(node.w) : "12", from: "desk" };
  const d = node.data?.[key];
  return { value: typeof d === "string" ? d : (node.style?.[key] ?? ""), from: "desk" };
}

export const nodeAt = (p: Spot): El | Col | Block => (p.k === "el" ? p.el : p.k === "col" ? p.col : p.sec);

/** 050-1234567 הופך ל-tel:, ו-www. לכתובת מלאה */
export function fixLink(raw: string): string {
  const v = raw.trim();
  if (/^[\d+][\d\-\s]{7,}$/.test(v)) return `tel:${v.replace(/[^\d+]/g, "")}`;
  if (/^[^\s@/]+@[^\s@/]+\.[a-z]{2,}$/i.test(v)) return `mailto:${v}`;
  if (/^http:\/\//i.test(v)) return v.replace(/^http:/i, "https:");
  if (/^(www\.|[a-z0-9-]+\.(com|co\.il|org|net|me|io)\b)/i.test(v)) return `https://${v}`;
  return v;
}

export type Build = ReturnType<typeof createBuild>;

export function useBuild<T>(b: Build, pick: (s: State) => T): T {
  return useSyncExternalStore(b.subscribe, () => pick(b.get()), () => pick(b.get()));
}

/** איך קוראים לחלק הזה, ואיזה אייקון יש לו */
export function nameOf(p: Spot | null): { name: string; icon: string; snip: string } {
  if (!p) return { name: "", icon: "doc", snip: "" };
  if (p.k === "sec") return { name: zoneName(p.sec), icon: HOME_ZONES[p.sec.type] ? "pin" : "section", snip: "" };
  if (p.k === "col") return { name: `טור ${p.c + 1}`, icon: "column", snip: "" };
  const spec = ELEMENTS[p.el.type];
  const d = p.el.data;
  const first = [d.title, d.text, d.label, d.quote, d.accent].find((x) => typeof x === "string" && x) as string | undefined;
  return { name: spec?.name ?? "אלמנט", icon: spec?.icon ?? "doc", snip: (first ?? "").slice(0, 40) };
}
