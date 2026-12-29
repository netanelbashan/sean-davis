"use client";
/* עמוד מהאתר לכל אורכו, מוקטן. כשעוברים עליו עולים שני כפתורים, והעריכה נפתחת באזור שעליו לחצו */
import { useEffect, useRef, useState } from "react";
import { SHOT, zonesOf } from "@/panel/lib/zones";
import { Icon } from "@/panel/ui/icons";
import { NUDGE, useToast } from "@/panel/ui/shell";

const W = 1440;
const H = 900;
type Zone = { top: number; h: number; menu: boolean };

/** גדלים שתלויים בגובה המסך הופכים לקבועים, ואז אפשר למתוח את החלון לכל אורך העמוד בלי שמשהו יזוז */
function freeze(win: Window) {
  const walk = (rules: CSSRuleList) => {
    for (const r of rules) {
      const rule = r as CSSMediaRule & CSSStyleRule;
      if (r.constructor.name === "CSSMediaRule") rule.media.mediaText = win.matchMedia(rule.media.mediaText).matches ? "all" : "not all";
      if (rule.style?.cssText.includes("vh")) rule.style.cssText = rule.style.cssText.replace(/(-?\d*\.?\d+)[sdl]?vh\b/g, (_, n) => `${(Number(n) * H) / 100}px`);
      if (rule.cssRules?.length) walk(rule.cssRules);
    }
  };
  for (const s of win.document.styleSheets) walk(s.cssRules);
}

export default function Shot({ path, name, advanced }: { path: string; name: string; advanced: boolean }) {
  const toast = useToast();
  const box = useRef<HTMLDivElement>(null);
  const frame = useRef<HTMLIFrameElement>(null);
  const [scale, setScale] = useState(0);
  const [zones, setZones] = useState<Zone[]>([]);
  const [was, setWas] = useState(0); // הגובה מהפעם הקודמת: העמוד לא קופץ בזמן הטעינה, וחוזרים בדיוק למקום
  const ready = zones.reduce((m, z) => Math.max(m, z.top + z.h), 0);
  const height = ready || was;

  useEffect(() => {
    const k = `pn-h:${path}`;
    if (ready) sessionStorage.setItem(k, String(ready));
    // eslint-disable-next-line react-hooks/set-state-in-effect -- רק בדפדפן יש sessionStorage
    else setWas(Number(sessionStorage.getItem(k)) || 0);
  }, [ready, path]);

  useEffect(() => {
    const ro = new ResizeObserver(([e]) => setScale(e.contentRect.width / W));
    ro.observe(box.current!);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    const f = frame.current!;
    let ro: ResizeObserver | undefined;
    let dead = false;
    const loaded = async () => {
      const win = f.contentWindow;
      // עמוד 404 נבנה בדפדפן רק אחרי הטעינה, אז מחכים לו רגע
      for (let i = 0; i < 40 && !dead && !win?.document.querySelector("main, section"); i++) await new Promise((r) => setTimeout(r, 150));
      if (dead || !win?.document.querySelector("main, section")) return;
      await win.document.fonts.ready;
      if (dead) return;
      freeze(win);
      const measure = () =>
        setZones(
          zonesOf(win.document).map((el) => {
            const r = el.getBoundingClientRect();
            return { top: r.top + win.scrollY, h: r.height, menu: el.tagName === "HEADER" };
          })
        );
      ro = new ResizeObserver(measure);
      zonesOf(win.document).forEach((el) => ro!.observe(el));
      measure();
    };
    f.addEventListener("load", loaded);
    if (f.contentDocument?.readyState === "complete" && f.contentDocument.URL !== "about:blank") loaded();
    return () => {
      dead = true;
      ro?.disconnect();
      f.removeEventListener("load", loaded);
    };
  }, []);

  const to = `/admin/edit?to=${encodeURIComponent(path)}`;
  /** האזור שמתחת לכפתור. התפריט צף מעל האזור הראשון, אז הוא לא נחשב */
  const aim = (e: React.MouseEvent<HTMLAnchorElement>) => {
    const a = e.currentTarget;
    const r = a.getBoundingClientRect();
    const y = (r.top + r.height / 2 - box.current!.getBoundingClientRect().top) / scale;
    const at = zones.findIndex((z) => !z.menu && y >= z.top && y < z.top + z.h);
    a.href = a.dataset.to! + (at >= 0 ? `&at=${at}` : "");
  };
  const locked = () => {
    toast({ text: "עריכה מתקדמת כבויה. מדליקים אותה במתג שליד השם" });
    window.dispatchEvent(new Event(NUDGE));
  };
  return (
    <div ref={box} className={`pn-shot${ready ? " is-ready" : ""}`} style={height ? { height: height * scale } : undefined}>
      {/* נטען תמיד בגובה של מסך רגיל, ונמתח רק אחרי שהגדלים קבועים. אחרת האתר מתפרס לפי מסך ענק, ותמונות נחתכות */}
      <iframe ref={frame} name={SHOT} src={path} title={`תצוגה: ${name}`} tabIndex={-1} aria-hidden loading="lazy" style={{ width: W, height: ready || H, transform: `scale(${scale})` }} />
      <div className="pn-shot__over">
        <div className="pn-shot__do" role="group" aria-label={`עריכה: ${name}`}>
          <a className="pn-btn" href={to} data-to={to} onClick={aim}>
            <Icon name="edit" size={17} /> עריכה בלייב
          </a>
          {advanced ? (
            <a className="pn-btn is-adv" href={`${to}&build=1`} data-to={`${to}&build=1`} onClick={aim}>
              <Icon name="layers" size={17} /> עריכה מתקדמת
            </a>
          ) : (
            <button type="button" className="pn-btn is-adv is-off" aria-disabled title="נפתח במתג שליד השם" onClick={locked}>
              <Icon name="lock" size={16} /> עריכה מתקדמת
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
