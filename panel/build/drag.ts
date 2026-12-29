"use client";
/*
 * גרירה אחת לכל מקום: מהפאנל, מרשימת השכבות, ומהעמוד עצמו.
 * הלחיצה הופכת לגרירה רק אחרי כמה פיקסלים, ולכן אותו דבר אפשר גם ללחוץ.
 */
import { ELEMENTS, PRESETS } from "@/panel/lib/blocks";
import { nameOf, type Build, type Source } from "./store";
import { hitCanvas, hitLayers, nodeOf } from "./frame";

export type Ctx = { frame: React.RefObject<HTMLIFrameElement | null>; layers: React.RefObject<HTMLElement | null> };

export const scaleOf = (f: HTMLIFrameElement) => f.getBoundingClientRect().width / f.offsetWidth || 1;

const kindOf = (b: Build, src: Source): { k: "sec" | "col" | "el"; type?: string } => {
  if (src.t === "el") return { k: "el", type: src.type };
  if (src.t !== "move") return { k: "sec" };
  const p = b.spot(src.id);
  return p?.k === "el" ? { k: "el", type: p.el.type } : { k: p?.k ?? "sec" };
};

const labelOf = (b: Build, src: Source) => {
  if (src.t === "el") return { label: ELEMENTS[src.type].name, icon: ELEMENTS[src.type].icon };
  if (src.t === "sec") return { label: PRESETS[src.key].name, icon: "section" };
  if (src.t === "blank") return { label: "אזור ריק", icon: "section" };
  const n = nameOf(b.spot(src.id));
  return { label: n.snip || n.name, icon: n.icon };
};

/** down: האירוע שהתחיל. inFrame: הוא קרה בתוך החלון של האתר. done(true) = הייתה גרירה */
export function press(b: Build, ctx: Ctx, src: Source, down: PointerEvent | React.PointerEvent, inFrame = false, done?: (dragged: boolean) => void) {
  if (down.button !== 0 || b.get().viewing) return;
  const f = ctx.frame.current;
  const win = f?.contentWindow;
  const kind = kindOf(b, src);
  let on = false;
  let raf = 0;
  const toParent = (e: { clientX: number; clientY: number }, inside: boolean) => {
    if (!inside || !f) return { x: e.clientX, y: e.clientY };
    const r = f.getBoundingClientRect();
    const s = scaleOf(f);
    return { x: r.left + e.clientX * s, y: r.top + e.clientY * s };
  };
  const from = toParent(down, inFrame);
  let at = from;

  const aim = () => {
    const st = b.get();
    const lay = ctx.layers.current;
    const lr = lay?.getBoundingClientRect();
    if (lay && lr && lr.width && at.x >= lr.left && at.x <= lr.right && at.y >= lr.top && at.y <= lr.bottom) {
      const h = hitLayers(lay, st.blocks, kind.k, at.y);
      return b.set({ drop: h && { ...h, on: "layers" } });
    }
    const r = f?.getBoundingClientRect();
    if (!f || !r || at.x < r.left - 30 || at.x > r.right + 30 || at.y < r.top || at.y > r.bottom || !f.contentDocument) return b.set({ drop: null });
    const s = scaleOf(f);
    const h = hitCanvas(f.contentDocument, st.blocks, kind, (at.x - r.left) / s, (at.y - r.top) / s, s);
    b.set({ drop: h && { ...h, on: "canvas" } });
  };

  // קרוב לקצה: העמוד גולל לבד
  const roll = () => {
    raf = requestAnimationFrame(roll);
    const r = f?.getBoundingClientRect();
    const lay = ctx.layers.current;
    const lr = lay?.getBoundingClientRect();
    const speed = (top: number, bottom: number) => (at.y < top + 70 ? -Math.min(1, (top + 70 - at.y) / 70) : at.y > bottom - 70 ? Math.min(1, (at.y - bottom + 70) / 70) : 0) * 18;
    if (lay && lr && at.x >= lr.left && at.x <= lr.right) {
      const v = speed(lr.top, lr.bottom);
      if (v) (lay.scrollBy(0, v * 0.6), aim());
    } else if (r && win && at.x >= r.left && at.x <= r.right) {
      const v = speed(r.top, r.bottom);
      if (v) (win.scrollBy({ top: v / scaleOf(f!), behavior: "instant" }), aim());
    }
  };

  const start = () => {
    on = true;
    if (src.t === "move") nodeOf(f?.contentDocument, src.id)?.setAttribute("data-drag", "");
    document.documentElement.classList.add("bd-dragging");
    b.set({ drag: { src, ...labelOf(b, src), x: at.x, y: at.y }, hov: null, menu: null });
    raf = requestAnimationFrame(roll);
  };
  const moved = (inside: boolean) => (e: PointerEvent) => {
    at = toParent(e, inside);
    if (!on && Math.hypot(at.x - from.x, at.y - from.y) < 6) return;
    e.preventDefault();
    if (!on) start();
    const d = b.get().drag;
    if (d) b.set({ drag: { ...d, x: at.x, y: at.y } });
    aim();
  };
  const outer = moved(false);
  const inner = moved(true);
  const finish = (drop: boolean) => {
    cancelAnimationFrame(raf);
    for (const [w, mv] of [
      [window, outer],
      [win, inner],
    ] as const) {
      w?.removeEventListener("pointermove", mv, true);
      w?.removeEventListener("pointerup", up, true);
      w?.removeEventListener("pointercancel", cancel, true);
      w?.removeEventListener("keydown", key, true);
    }
    document.documentElement.classList.remove("bd-dragging");
    f?.contentDocument?.querySelectorAll("[data-drag]").forEach((n) => n.removeAttribute("data-drag"));
    const to = b.get().drop;
    if (on) b.set({ drag: null, drop: null });
    if (on && drop && to) b.drop(src, to.target);
    done?.(on);
  };
  const up = () => finish(true);
  const cancel = () => finish(false);
  const key = (e: KeyboardEvent) => {
    if (e.key !== "Escape") return;
    e.preventDefault();
    e.stopPropagation();
    finish(false);
  };
  for (const [w, mv] of [
    [window, outer],
    [win, inner],
  ] as const) {
    w?.addEventListener("pointermove", mv, true);
    w?.addEventListener("pointerup", up, true);
    w?.addEventListener("pointercancel", cancel, true);
    w?.addEventListener("keydown", key, true);
  }
}
