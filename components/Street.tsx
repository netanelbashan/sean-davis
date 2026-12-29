"use client";
// The real studies (a list in the panel) as one street, drawn to scale: each building's AREA is its purchase price,
// and the solid part of that area is the share depreciated in the first year.
import { useEffect, useRef } from "react";
import type { Study } from "@/lib/lists";
import { E } from "@/panel/edit/Content";

type Pt = [number, number]; // x 0..1 left to right, y 0..1 from the ground up
const SHAPES: Record<string, { ratio: number; outline: Pt[]; detail: string[]; door: [number, number, number] }> = {
  // detail lines are in the same 0..1 space: "x1 y1 x2 y2"
  office: { ratio: 0.72, outline: [[0, 0], [0, 1], [1, 0.86], [1, 0]], detail: ["0 .2 1 .2", "0 .4 1 .4", "0 .6 1 .6", "0 .78 1 .78", ".25 .2 .25 .95", ".5 .2 .5 .92", ".75 .2 .75 .88"], door: [0.42, 0.16, 0.13] },
  retail: { ratio: 3.1, outline: [[0, 0], [0, 0.72], [0.3, 0.72], [0.3, 1], [0.46, 0.9], [0.46, 0.72], [1, 0.72], [1, 0]], detail: ["0 .46 1 .46", "0 .54 1 .54", ".1 0 .1 .46", ".2 0 .2 .46", ".3 0 .3 .72", ".46 0 .46 .72", ".56 0 .56 .46", ".67 0 .67 .46", ".78 0 .78 .46", ".89 0 .89 .46"], door: [0.35, 0.06, 0.36] },
  multifamily: { ratio: 1.15, outline: [[0, 0], [0, 0.84], [0.25, 1], [0.5, 0.84], [0.75, 1], [1, 0.84], [1, 0]], detail: ["0 .28 1 .28", "0 .56 1 .56", "0 .84 1 .84", ".25 0 .25 .84", ".5 0 .5 .84", ".75 0 .75 .84", ".06 .38 .19 .38", ".31 .38 .44 .38", ".56 .38 .69 .38", ".81 .38 .94 .38", ".06 .66 .19 .66", ".31 .66 .44 .66", ".56 .66 .69 .66", ".81 .66 .94 .66"], door: [0.46, 0.08, 0.2] },
  nursing: { ratio: 2.6, outline: [[0, 0], [0, 0.62], [0.36, 0.62], [0.5, 1], [0.64, 0.62], [1, 0.62], [1, 0]], detail: ["0 .62 1 .62", ".36 0 .36 .62", ".64 0 .64 .62", ".06 .22 .14 .22", ".06 .46 .14 .46", ".2 .22 .28 .22", ".2 .46 .28 .46", ".72 .22 .8 .22", ".72 .46 .8 .46", ".86 .22 .94 .22", ".86 .46 .94 .46"], door: [0.46, 0.08, 0.4] },
  store: { ratio: 1.9, outline: [[0, 0], [0, 0.74], [0.62, 0.74], [0.62, 1], [1, 0.9], [1, 0]], detail: ["0 .5 1 .5", "0 .58 .62 .58", ".15 0 .15 .5", ".31 0 .31 .5", ".46 0 .46 .5", ".62 0 .62 .74"], door: [0.74, 0.14, 0.36] },
};
const K = 0.0086; // square pixels per dollar, at the base size

const area = (p: Pt[]) => Math.abs(p.reduce((s, [x, y], i) => { const [a, b] = p[(i + 1) % p.length]; return s + x * b - a * y; }, 0) / 2);
/** The part of the outline that lies below height h */
const below = (p: Pt[], h: number): Pt[] => p.flatMap((q, i): Pt[] => {
  const r = p[(i + 1) % p.length], a = q[1] <= h, b = r[1] <= h, out: Pt[] = a ? [q] : [];
  if (a !== b) { const t = (h - q[1]) / (r[1] - q[1]); out.push([q[0] + (r[0] - q[0]) * t, h]); }
  return out;
});
const levelFor = (p: Pt[], share: number) => { let lo = 0, hi = 1; const goal = area(p) * share; for (let i = 0; i < 30; i++) { const m = (lo + hi) / 2; if (area(below(p, m)) < goal) lo = m; else hi = m; } return (lo + hi) / 2; };

const build = (studies: Study[]) => studies.map((s) => {
  const g = SHAPES[s.shape.trim().toLowerCase()] ?? SHAPES.office, h = Math.sqrt((Math.max(s.price, 5e5) * K) / (area(g.outline) * g.ratio)), share = s.price ? Math.min(1, s.first / s.price) : 0;
  return { ...s, g, h: Math.round(h * 10) / 10, w: Math.round(h * g.ratio * 10) / 10, share, level: levelFor(g.outline, share) };
});

const short = (n: number) => (n >= 1e6 ? `$${(n / 1e6).toFixed(1)}M` : `$${Math.round(n / 1e3)}K`);

export default function Street({ studies }: { studies: Study[] }) {
  const built = build(studies);
  const wrap = useRef<HTMLElement>(null), rail = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const w = wrap.current!, r = rail.current!, mq = matchMedia("(min-width: 1000px) and (min-height: 560px) and (prefers-reduced-motion: no-preference)");
    const houses = [...r.querySelectorAll("[data-house]")];
    let far = 0, raf = 0;
    const place = () => { raf = 0; if (!mq.matches) return; const p = Math.min(1, Math.max(0, -w.getBoundingClientRect().top / (far || 1))); r.style.transform = `translate3d(${-p * far}px,0,0)`; };
    const size = () => {
      if (mq.matches) { r.style.transform = ""; far = Math.max(0, r.scrollWidth - innerWidth); w.style.height = `${innerHeight + far}px`; w.dataset.pinned = ""; r.removeAttribute("tabindex"); }
      else { w.style.height = ""; r.style.transform = ""; delete w.dataset.pinned; r.tabIndex = 0; }
      place();
    };
    const on = () => { raf ||= requestAnimationFrame(place); };
    const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { (e.target as HTMLElement).dataset.in = ""; io.unobserve(e.target); } }), { threshold: 0.35 });
    houses.forEach((h) => io.observe(h));
    w.dataset.ready = "";
    const ro = new ResizeObserver(size); ro.observe(document.body);
    size(); addEventListener("scroll", on, { passive: true }); mq.addEventListener("change", size);
    return () => { cancelAnimationFrame(raf); ro.disconnect(); io.disconnect(); removeEventListener("scroll", on); mq.removeEventListener("change", size); };
  }, []);

  return (
    <section className="street" id="results" ref={wrap} aria-labelledby="results-title">
      <div className="pin">
        <div className="rail" ref={rail} tabIndex={0} role="group" aria-label={`${built.length} studies, scroll sideways`}>
          <div className="street-head">
            <E as="h2" id="results-title" k="c:results.title" />
            <E as="p" k="c:results.text" multi />
          </div>
          <ul>
            {built.map((b) => {
              const X = (x: number) => (x * b.w).toFixed(1), Y = (y: number) => ((1 - y) * b.h).toFixed(1);
              const d = "M" + b.g.outline.map(([x, y]) => `${X(x)} ${Y(y)}`).join("L") + "Z", id = `clip-${b.id}`;
              return (
                <li key={b.id} data-house style={{ ["--w" as string]: b.w, ["--h" as string]: b.h, ["--level" as string]: b.level }}>
                  <p className="sum d">{short(b.first)}</p>
                  <svg viewBox={`-1 -1 ${b.w + 2} ${b.h + 2}`} role="img" aria-label={`${Math.round(b.share * 100)}% of the building is solid blue`}>
                    <clipPath id={id}><path d={d} /></clipPath>
                    <path className="wall" d={d} />
                    <g clipPath={`url(#${id})`}><rect className="fill" width={b.w} height={b.h} y={0} /></g>
                    <path className="ink" d={d + b.g.detail.map((l) => { const [x, y, a, c] = l.split(" ").map(Number); return `M${X(x)} ${Y(y)}L${X(a)} ${Y(c)}`; }).join("") + `M${X(b.g.door[0])} ${Y(0)}V${Y(b.g.door[2])}H${X(b.g.door[0] + b.g.door[1])}V${Y(0)}`} />
                  </svg>
                  <div className="plate"><E as="h3" k={`item:${b.id}:title`} v={b.type} /><E as="p" k={`item:${b.id}:city`} v={b.city} label="עיר ומדינה" /><p>Bought for <E k={`item:${b.id}:price`} v={b.priceText} label="סכום הקנייה" /></p><p><b>{Math.round(b.share * 100)}%</b> written off in year one</p></div>
                </li>
              );
            })}
          </ul>
        </div>
        <p className="fine">Figures are accelerated first-year bonus depreciation, not tax saved. Results vary by property and by the tax rules of the year.</p>
      </div>
    </section>
  );
}
