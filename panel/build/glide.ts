"use client";
/*
 * אזור או אלמנט שזז מחליק למקום החדש, ומי שמסביבו מפנה לו מקום. חדש עולה בעדינות. ככה רואים מה קרה.
 * מודדים רגע לפני שהעמוד מצטייר מחדש, ורגע אחרי. שום דבר לא נשמר ולא נשאר על העמוד.
 */
import type { Block } from "@/panel/lib/build";

const TIME = 340;
const EASE = "cubic-bezier(0.22, 1, 0.36, 1)";
const FAR = 420; // מי שבא מרחוק נכנס מהקצה, ולא חוצה את כל העמוד

/** מי נמצא איפה. טקסט או צבע שהשתנו לא מזיזים כלום */
export const shapeOf = (blocks: Block[]) => blocks.map((b) => `${b.id}${b.hidden ? "~" : ""}(${b.cols.map((c) => `${c.id}[${c.els.map((e) => e.id).join()}]`).join()})`).join();

const boxed = (n: HTMLElement) => (n.style.display === "contents" ? (n.firstElementChild as HTMLElement | null) : n);
const near = (v: number) => Math.max(-FAR, Math.min(FAR, v));

export function glide(doc: Document) {
  const win = doc.defaultView;
  if (!win || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const all = () => [...doc.querySelectorAll<HTMLElement>("[data-n]")];
  const spot = (n: HTMLElement) => {
    const r = boxed(n)?.getBoundingClientRect();
    return r && r.height ? { x: r.left + win.scrollX, y: r.top + win.scrollY, top: r.top, bottom: r.bottom } : null;
  };
  const was = new Map(all().map((n) => [n.dataset.n!, spot(n)]));
  const watch = new (win as unknown as typeof globalThis).MutationObserver(() => {
    done();
    // הסדר הוא מבחוץ פנימה: מה שהאזור כבר זז, האלמנט שבתוכו לא זז שוב
    const moved = new Map<HTMLElement, { x: number; y: number } | null>();
    for (const n of all()) {
      const now = spot(n);
      const el = boxed(n);
      const old = was.get(n.dataset.n!);
      const parent = n.parentElement?.closest<HTMLElement>("[data-n]");
      const up = parent ? moved.get(parent) : { x: 0, y: 0 };
      if (!now || !el || up === null) {
        moved.set(n, up === null ? null : { x: 0, y: 0 });
        continue;
      }
      const seen = now.bottom > -FAR && now.top < win.innerHeight + FAR;
      if (!old) {
        moved.set(n, null);
        if (seen) el.animate([{ opacity: 0, translate: "0 14px" }, { opacity: 1, translate: "0 0" }], { duration: TIME, easing: EASE });
        continue;
      }
      const x = near(old.x - now.x - (up?.x ?? 0));
      const y = near(old.y - now.y - (up?.y ?? 0));
      moved.set(n, { x: x + (up?.x ?? 0), y: y + (up?.y ?? 0) });
      if (seen && (Math.abs(x) > 1 || Math.abs(y) > 1)) el.animate([{ translate: `${x}px ${y}px` }, { translate: "0 0" }], { duration: TIME, easing: EASE, composite: "add" });
    }
  });
  const late = setTimeout(() => done(), 500);
  function done() {
    clearTimeout(late);
    watch.disconnect();
  }
  watch.observe(doc.body, { childList: true, subtree: true });
}
