"use client";
/* eslint-disable react-hooks/refs -- ctx מחזיק הפניות לחלון ולשכבות. הן עוברות לילדים, ונקראות רק בלחיצה או בגרירה */
/*
 * האתר עצמו, בתוך חלון ברוחב אמיתי של מחשב, טאבלט או נייד.
 * כל הכלים (מסגרות, סרגלים, קווי הפלה) מצוירים מעליו ולא בתוכו, ולכן הם לא משנים את העמוד.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import { BUILD } from "@/panel/lib/build-frame";
import { HOME_ZONES } from "@/panel/lib/blocks";
import { locate, patch, relayer, type Col } from "@/panel/lib/build";
import { Icon } from "@/panel/ui/icons";
import { isHidden, SCREEN, nameOf, useBuild, valueAt, type Build } from "./store";
import { SIZES, boxOf, nodeOf, prepare } from "./frame";
import { press, scaleOf, type Ctx } from "./drag";
import { glide, shapeOf } from "./glide";

/** מה נבחר בלחיצה: אלמנט, ואם אין - הטור, ואם הוא היחיד - האזור */
export function pickAt(b: Build, t: Element | null): string | null {
  const id = t?.closest<HTMLElement>("[data-nk]")?.dataset.n ?? null;
  const p = b.spot(id);
  return p?.k === "col" && p.sec.cols.length === 1 && !p.col.style ? p.sec.id : id;
}

export default function Canvas({ b, ctx, path, keys }: { b: Build; ctx: Ctx; path: string; keys: (e: KeyboardEvent) => void }) {
  const stage = useRef<HTMLDivElement>(null);
  const over = useRef<HTMLDivElement>(null);
  const device = useBuild(b, (s) => s.device);
  const viewing = useBuild(b, (s) => s.viewing);
  const dragging = useBuild(b, (s) => !!s.drag);
  const ready = useBuild(b, (s) => s.ready);
  const [area, setArea] = useState({ w: 0, h: 0 });
  const [src] = useState(path);
  const prep = useRef<ReturnType<typeof prepare> | null>(null);

  useEffect(() => {
    const ro = new ResizeObserver(([e]) => setArea({ w: e.contentRect.width, h: e.contentRect.height }));
    ro.observe(stage.current!);
    return () => ro.disconnect();
  }, []);

  const W = device === "desk" ? Math.max(SIZES.desk.w, area.w) : SIZES[device].w;
  const scale = area.w ? Math.min(1, area.w / W) : 0;

  useEffect(() => {
    prep.current?.resize();
  }, [device, scale]);

  /* ---------- מה שקורה בתוך החלון ---------- */

  const wire = useCallback(() => {
    const f = ctx.frame.current;
    const win = f?.contentWindow;
    if (!win || !f?.contentDocument?.body) return;
    prep.current?.stop();
    prep.current = prepare(win, () => SIZES[b.get().device]);
    // הצבעים של האתר, בשביל דוגמיות הצבע והציורים של האזורים בצד
    const page = win.document.querySelector(".pb-build");
    const bd = document.querySelector<HTMLElement>(".bd");
    if (page && bd) {
      const cs = win.getComputedStyle(page);
      for (const k of ["brand", "dark", "light", "card", "soft", "tint", "text"]) bd.style.setProperty(`--p-${k}`, cs.getPropertyValue(`--p-${k}`));
      const under = [page, win.document.body, win.document.documentElement].map((n) => win.getComputedStyle(n).backgroundColor).find((x) => !/^(transparent|rgba\(.*, 0\))$/.test(x));
      bd.style.setProperty("--p-paper", under ?? "#fff");
    }
    b.set({ ready: b.get().ready + 1, hov: null });
    let skip = false;
    const el = (t: EventTarget | null) => (t && (t as Node).nodeType === 1 ? (t as Element) : null);
    const typing = (t: Element | null) => !!t?.closest('[contenteditable="true"], [contenteditable="plaintext-only"], .pnx-rich, .pnx-row, input, textarea, select');

    win.addEventListener(
      "pointerdown",
      (e) => {
        skip = false;
        b.set({ menu: null });
        const t = el(e.target);
        if (typing(t) || b.get().viewing) return;
        const id = pickAt(b, t);
        const p = b.spot(id);
        // אזור גוררים מהידית שלו. לחיצה על שטח ריק באזור רק בוחרת אותו
        if (id && p?.k === "el") press(b, ctx, { t: "move", id }, e, true, (d) => (skip = d));
      },
      true
    );
    win.addEventListener(
      "click",
      (e) => {
        const t = el(e.target);
        if (b.get().viewing) return;
        if (t?.closest("a")) e.preventDefault();
        if (skip) {
          skip = false;
          e.preventDefault();
          e.stopImmediatePropagation();
          return;
        }
        if (typing(t)) return;
        const id = pickAt(b, t);
        if (t?.closest(".pb-empty, .pb-blank")) {
          b.select(id);
          b.set({ tab: "add", addTab: id ? "els" : "secs" });
          return;
        }
        // תמונה: לחיצה ראשונה בוחרת, והשנייה פותחת את החלפת התמונה
        if (id && id !== b.get().sel && t?.closest('[data-kind="image"]')) {
          e.preventDefault();
          e.stopPropagation();
        }
        b.select(id);
      },
      true
    );
    win.addEventListener("submit", (e) => (e.preventDefault(), e.stopPropagation()), true);
    win.addEventListener("dragstart", (e) => e.preventDefault(), true);
    win.addEventListener(
      "pointermove",
      (e) => {
        if (b.get().drag || b.get().viewing || e.buttons) return;
        const id = pickAt(b, el(e.target));
        if (id !== b.get().hov) b.set({ hov: id });
      },
      { passive: true }
    );
    win.addEventListener("contextmenu", (e) => {
      const t = el(e.target);
      const id = pickAt(b, t);
      if (!id || typing(t) || b.get().viewing) return;
      e.preventDefault();
      const r = f.getBoundingClientRect();
      const s = scaleOf(f);
      b.select(id);
      b.set({ menu: { id, x: r.left + e.clientX * s, y: r.top + e.clientY * s } });
    });
    win.addEventListener("keydown", (e) => !typing(el(e.target)) && keys(e));
  }, [b, ctx, keys]);

  useEffect(() => {
    const f = ctx.frame.current!;
    f.addEventListener("load", wire);
    if (f.contentDocument?.readyState === "complete" && f.contentDocument.URL !== "about:blank") wire();
    return () => f.removeEventListener("load", wire);
  }, [wire, ctx]);
  useEffect(() => () => prep.current?.stop(), []);

  /* ---------- מה שזז מחליק למקומו ---------- */

  useEffect(() => {
    let blocks = b.get().blocks;
    return b.subscribe(() => {
      const now = b.get().blocks;
      if (now === blocks) return;
      const same = shapeOf(now) === shapeOf(blocks);
      blocks = now;
      const doc = ctx.frame.current?.contentDocument;
      if (!same && doc) glide(doc);
    });
  }, [b, ctx]);

  /* ---------- הכלים שמעל העמוד הולכים אחרי החלקים שלהם ---------- */

  useEffect(() => {
    let raf = 0;
    const tick = () => {
      raf = requestAnimationFrame(tick);
      const f = ctx.frame.current;
      const doc = f?.contentDocument;
      if (!f || !doc || !over.current) return;
      const s = f.offsetWidth ? f.getBoundingClientRect().width / f.offsetWidth : 1;
      // תוויות לא עולות על התפריט של האתר, שנשאר למעלה
      const bar = doc.querySelector("body header")?.getBoundingClientRect();
      const head = bar && bar.top <= 0 && bar.height < 200 ? Math.max(0, bar.bottom) * s : 0;
      for (const n of over.current.querySelectorAll<HTMLElement>("[data-at]")) {
        const t = nodeOf(doc, n.dataset.at!);
        const r = t && boxOf(t);
        const next = n.dataset.next ? nodeOf(doc, n.dataset.next)?.getBoundingClientRect() : null;
        // ידית הרוחב קיימת רק בין שני טורים שבאמת יושבים זה ליד זה
        const off = !r || r.height === 0 || (n.dataset.next !== undefined && (!next || next.right > r.left + 2 || next.top > r.top + r.height));
        if (n.hidden !== off) n.hidden = off;
        if (off) continue;
        const css = next
          ? `left:${((next.right + r.left) / 2) * s}px;top:${Math.min(r.top, next.top) * s}px;height:${(Math.max(r.top + r.height, next.bottom) - Math.min(r.top, next.top)) * s}px`
          : `left:${r.left * s}px;top:${r.top * s}px;width:${r.width * s}px;height:${r.height * s}px;--top:${Math.max(0, head - r.top * s)}px`;
        if (n.dataset.css !== css) {
          n.dataset.css = css;
          n.style.cssText = css;
        }
        n.classList.toggle("is-top", r.top * s < 40 + head);
      }
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [ctx]);

  return (
    <div ref={stage} className="bd-stage" data-device={device} dir="ltr">
      {/* יוצאים מהעמוד כולו, ולא רק עוברים אל תווית שמעליו */}
      <div className={`bd-frame${ready ? " is-ready" : ""}`} onPointerLeave={() => !b.get().drag && b.set({ hov: null })} style={{ width: W * scale || "100%", height: area.h || "100%" }}>
        <iframe ref={ctx.frame} name={BUILD} src={src} title="העמוד שעורכים" style={{ width: W, height: scale ? area.h / scale : "100%", transform: `scale(${scale || 1})` }} />
        {!viewing && (
          <div ref={over} className="bd-over" dir="rtl" onWheel={(e) => ctx.frame.current?.contentWindow?.scrollBy({ top: e.deltaY / (scale || 1), behavior: "instant" })}>
            <Hover b={b} ctx={ctx} />
            <Spot b={b} />
            <Selected b={b} ctx={ctx} />
            <Waiting b={b} />
            <Handles b={b} ctx={ctx} />
            <DropMark b={b} scale={scale} />
          </div>
        )}
        {!ready && <p className="bd-load">פותחים את העמוד...</p>}
      </div>
      {dragging && <div className="bd-shield" />}
    </div>
  );
}

/* ---------- מעבר עכבר: מסגרת דקה לאלמנט, ותווית לאזור שגם גוררים ממנה ---------- */

function Hover({ b, ctx }: { b: Build; ctx: Ctx }) {
  const hov = useBuild(b, (s) => (s.drag ? null : s.hov));
  const sel = useBuild(b, (s) => s.sel);
  const blocks = useBuild(b, (s) => s.blocks);
  const here = locate(blocks, hov) ?? locate(blocks, sel);
  if (!here) return null;
  const sec = here.sec;
  const p = locate(blocks, hov);
  return (
    <>
      {p && p.k !== "sec" && hov !== sel && (
        <div className="bd-hov" data-at={hov!} data-k={p.k}>
          <span className="bd-hov__name">{nameOf(p).name}</span>
        </div>
      )}
      <div className="bd-sec" data-at={sec.id}>
        {sec.id !== sel && (
          <button
            type="button"
            className="bd-sec__tag"
            title="גוררים כדי להזיז, לוחצים כדי לבחור"
            onPointerDown={(e) => press(b, ctx, { t: "move", id: sec.id }, e)}
            onClick={() => b.select(sec.id)}
          >
            <Icon name="grip" size={14} />
            {nameOf({ k: "sec", s: here.s, sec }).name}
          </button>
        )}
        {[here.s, here.s + 1].map((i, n) => (
          <button key={n} type="button" className={`bd-seam${n ? " bd-seam--end" : ""}`} aria-label={n ? "להוסיף אזור מתחת" : "להוסיף אזור מעל"} title="להוסיף אזור כאן" onClick={() => b.set({ sel: null, at: i, tab: "add", addTab: "secs" })}>
            <Icon name="plus" size={16} />
          </button>
        ))}
      </div>
    </>
  );
}

/* ---------- מה שנבחר: מסגרת וסרגל קטן ---------- */

/** המקום שסומן ב"+", עד שבוחרים מה ייכנס אליו */
function Spot({ b }: { b: Build }) {
  const i = useBuild(b, (s) => (s.drag || s.tab !== "add" ? null : s.at));
  const blocks = useBuild(b, (s) => s.blocks);
  if (i === null || !blocks.length) return null;
  return (
    <div className={`bd-spot${i >= blocks.length ? " is-end" : ""}`} data-at={blocks[Math.min(i, blocks.length - 1)].id}>
      <span>ייכנס כאן</span>
    </div>
  );
}

function Selected({ b, ctx }: { b: Build; ctx: Ctx }) {
  const sel = useBuild(b, (s) => (s.drag ? null : s.sel));
  const blocks = useBuild(b, (s) => s.blocks);
  const device = useBuild(b, (s) => s.device);
  const p = locate(blocks, sel);
  if (!p || !sel) return null;
  const { name } = nameOf(p);
  const fixed = p.k === "sec" && !!HOME_ZONES[p.sec.type];
  const hidden = isHidden(p, device);
  const where = device === "desk" || fixed ? "מהאתר" : `ב${SCREEN[device]}`;
  const act = (icon: string, title: string, run: () => void) => (
    <button type="button" title={title} aria-label={title} onClick={run}>
      <Icon name={icon} size={15} />
    </button>
  );
  return (
    <div className="bd-sel" data-at={sel} data-k={p.k}>
      <div className="bd-tools" role="toolbar" aria-label={name}>
        <button type="button" className="bd-tools__name" title="גוררים כדי להזיז" onPointerDown={(e) => press(b, ctx, { t: "move", id: sel }, e)}>
          <Icon name="grip" size={14} />
          {name}
        </button>
        {act(p.k === "col" ? "back" : "up", p.k === "col" ? "ימינה" : "למעלה", () => b.nudge(-1))}
        {act(p.k === "col" ? "chevL" : "down", p.k === "col" ? "שמאלה" : "למטה", () => b.nudge(1))}
        {!fixed && act("copy", "לשכפל", () => b.dup())}
        {(p.k !== "col" || device !== "desk" || hidden) && act(hidden ? "eyeoff" : "eye", hidden ? "להציג" : `להסתיר ${where}`, () => b.hide())}
        {!fixed && act("trash", "למחוק", () => b.del())}
      </div>
    </div>
  );
}

/* ---------- אזורים מוסתרים: כתוב עליהם שהם לא באתר, וכפתור אחד מציג אותם ---------- */

function Waiting({ b }: { b: Build }) {
  const blocks = useBuild(b, (s) => s.blocks);
  return blocks
    .filter((x) => x.hidden)
    .map((x) => (
      <div key={x.id} className="bd-wait" data-at={x.id}>
        <span>
          <Icon name="eyeoff" size={14} /> לא מופיע באתר
          <button type="button" onClick={() => b.hide(x.id)}>
            להציג
          </button>
        </span>
      </div>
    ));
}

const setW = (c: Col, w: number, dev: "desk" | "tab" | "mob"): Col => (dev === "desk" ? { ...c, w } : relayer(c, dev, "w", String(w)));

/* ---------- רוחב של טורים: גוררים את הקו שביניהם ---------- */

function Handles({ b, ctx }: { b: Build; ctx: Ctx }) {
  const id = useBuild(b, (s) => (s.drag ? null : (locate(s.blocks, s.sel)?.sec.id ?? locate(s.blocks, s.hov)?.sec.id ?? null)));
  const blocks = useBuild(b, (s) => s.blocks);
  const device = useBuild(b, (s) => s.device);
  const [live, setLive] = useState<string | null>(null);
  const p = locate(blocks, id);
  if (p?.k !== "sec" || p.sec.cols.length < 2) return null;
  const cols = p.sec.cols;
  const down = (e: React.PointerEvent<HTMLDivElement>, i: number) => {
    const f = ctx.frame.current;
    const node = nodeOf(f?.contentDocument, cols[i].id)?.parentElement;
    if (!f || !node) return;
    e.preventDefault();
    const h = e.currentTarget;
    h.setPointerCapture(e.pointerId);
    const unit = (node.getBoundingClientRect().width * scaleOf(f)) / 12;
    const dev = b.get().device;
    const [a, c] = [Number(valueAt(cols[i], "w", dev).value), Number(valueAt(cols[i + 1], "w", dev).value)];
    const x0 = e.clientX;
    const merge = `w:${cols[i].id}:${e.timeStamp}`;
    setLive(cols[i].id);
    const mv = (m: PointerEvent) => {
      const d = Math.max(2 - a, Math.min(c - 2, Math.round((x0 - m.clientX) / unit)));
      const next = patch(patch(b.get().blocks, cols[i].id, { col: (x) => setW(x, a + d, dev) }), cols[i + 1].id, { col: (x) => setW(x, c - d, dev) });
      b.apply(next, { merge });
    };
    const up = () => {
      setLive(null);
      h.removeEventListener("pointermove", mv);
    };
    h.addEventListener("pointermove", mv);
    h.addEventListener("pointerup", up, { once: true });
    h.addEventListener("pointercancel", up, { once: true });
  };
  return cols.slice(0, -1).map((c, i) => (
    <div key={c.id} className={`bd-width${live === c.id ? " is-on" : ""}`} data-at={c.id} data-next={cols[i + 1].id} title="גוררים כדי לשנות את הרוחב" onPointerDown={(e) => down(e, i)}>
      <span>
        {Math.round((Number(valueAt(c, "w", device).value) / 12) * 100)}% | {Math.round((Number(valueAt(cols[i + 1], "w", device).value) / 12) * 100)}%
      </span>
    </div>
  ));
}

/* ---------- הקו שמראה איפה זה ייפול ---------- */

/** מזיזים אזור שלם, או שאלמנט הופך לאזור משלו */
const sameKind = (b: Build) => {
  const src = b.get().drag?.src;
  return src?.t === "move" && b.spot(src.id)?.k === "sec";
};

function DropMark({ b, scale }: { b: Build; scale: number }) {
  const d = useBuild(b, (s) => (s.drop?.on === "canvas" ? s.drop : null));
  if (!d) return null;
  const { left, top, width, height } = d.rect;
  const name = d.fill ? "" : d.target.k === "sec" ? (sameKind(b) ? "לכאן" : "אזור חדש כאן") : d.target.k === "col" ? "טור חדש" : "";
  return (
    <div className={`bd-drop${d.fill ? " bd-drop--fill" : ""}${width ? "" : " bd-drop--col"}`} data-k={d.target.k} style={{ left: left * scale, top: top * scale, width: width * scale, height: height * scale }}>
      {name && <span>{name}</span>}
    </div>
  );
}
