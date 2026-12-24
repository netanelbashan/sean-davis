"use client";
// The opening screen and the breakdown share one building. It opens once when the page loads,
// then scrolling moves it to the middle, takes it apart and colors it in by tax life.
import Link from "next/link";
import { useEffect, useRef } from "react";
import type { Anchor } from "@/lib/building";
import { file } from "@/lib/site";
import { Arrow } from "./icons";

//            hero  intro  39    15    5
const OPEN = [0.62, 0.8, 0.95, 1, 1];
const FIVE = [1, 1, 0, 0, 1];
const FIFTEEN = [1, 1, 0, 1, 1];
const YAW = [40, 40, 47, 31, 43];
const LABELS: { at: Anchor; title: string; text?: string; stage: number; className: string }[] = [
  { at: "shell", title: "39 years", text: "The structure", stage: 0, className: "l-39" },
  { at: "cabinets", title: "5 years", text: "Carpet, cabinets, decorative lighting", stage: 0, className: "l-5" },
  { at: "parking", title: "15 years", text: "Parking, landscaping", stage: 0, className: "l-15" },
  { at: "lighting", title: "Decorative lighting", stage: 4, className: "l-a" },
  { at: "cabinets", title: "Cabinets", stage: 4, className: "l-b" },
  { at: "carpet", title: "Carpet", stage: 4, className: "l-c" },
];

const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const at = (arr: number[], s: number) => { const i = Math.min(arr.length - 2, Math.floor(s)), f = s - i; return arr[i] + (arr[i + 1] - arr[i]) * f; };

export default function Story() {
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = root.current!;
    let stop = () => {}, dead = false;
    // the text and the still drawing come first; the live building starts when the browser has a free moment
    const idle = new Promise<void>((r) => { if ("requestIdleCallback" in window) requestIdleCallback(() => r(), { timeout: 1500 }); else setTimeout(r, 300); });
    idle.then(() => Promise.all([import("three"), import("@/lib/building"), document.fonts.ready])).then(([THREE, { createBuilding }]) => {
      if (dead) return;
      const $ = <T extends Element>(s: string) => el.querySelector<T>(s)!;
      const canvas = $<HTMLCanvasElement>("canvas"), stage = $<HTMLElement>(".stage"), poster = $<HTMLImageElement>(".poster");
      const slots = [$<HTMLElement>(".slot-hero"), $<HTMLElement>(".slot-mid")], beats = [...el.querySelectorAll<HTMLElement>("[data-beat]")], cards = beats.map((e) => e.querySelector<HTMLElement>(".say")!);
      const nums = [...el.querySelectorAll<HTMLElement>("[data-num]")];
      const labels = [...el.querySelectorAll<HTMLElement>("[data-label]")].map((e, i) => ({ e, ...LABELS[i], line: el.querySelectorAll("polyline")[i], dot: el.querySelectorAll("circle")[i] }));

      let gl: InstanceType<typeof THREE.WebGLRenderer>;
      try { gl = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: "high-performance" }); }
      catch { // no WebGL: a still drawing, which moves to the middle once the opening screen is behind
        poster.removeAttribute("srcset"); poster.src = file("/drawings/open.webp");
        const move = () => { el.toggleAttribute("data-mid", -el.getBoundingClientRect().top > innerHeight * 0.3); };
        move(); addEventListener("scroll", move, { passive: true }); stop = () => removeEventListener("scroll", move); return;
      }
      const b = createBuilding(), scene = new THREE.Scene(), cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 200), v = new THREE.Vector3();
      scene.add(b.root);
      const aim = (yaw: number, pitch: number) => {
        const a = (yaw * Math.PI) / 180, p = (pitch * Math.PI) / 180;
        cam.position.set(Math.sin(a) * Math.cos(p) * 60, Math.sin(p) * 60, Math.cos(a) * Math.cos(p) * 60); cam.lookAt(0, 0, 0); cam.updateMatrixWorld();
      };
      // the drawing's true outline in each of the two framings, measured once
      const bounds = [0.62, 1].map((t) => {
        aim(40, 28); b.open(t); b.root.updateMatrixWorld(true);
        const o = { x0: 1e9, x1: -1e9, y0: 1e9, y1: -1e9 };
        b.root.traverse((m) => {
          if (!(m instanceof THREE.LineSegments)) return; // the outlines reach every corner with far fewer points
          const p = m.geometry.attributes.position;
          for (let i = 0; i < p.count; i += 2) { v.fromBufferAttribute(p, i).applyMatrix4(m.matrixWorld).applyMatrix4(cam.matrixWorldInverse); o.x0 = Math.min(o.x0, v.x); o.x1 = Math.max(o.x1, v.x); o.y0 = Math.min(o.y0, v.y); o.y1 = Math.max(o.y1, v.y); }
        });
        return o;
      });

      const reduce = matchMedia("(prefers-reduced-motion: reduce)"), hover = matchMedia("(hover: hover) and (pointer: fine)");
      let size = { w: 0, h: 0 }, frames: { k: number; cx: number; cy: number; mx: number; my: number }[] = [], centers: number[] = [];
      let target = 0, s = -1, tilt = 0, tiltTo = 0, opening = reduce.matches ? 1 : 0, t0 = 0, last = 0, raf = 0, visible = true, phone = false;

      const measure = () => {
        const c = stage.getBoundingClientRect();
        if (c.width < 2 || c.height < 2) return;
        size = { w: c.width, h: c.height };
        gl.setPixelRatio(Math.min(devicePixelRatio, c.width < 820 ? 1.75 : 2)); gl.setSize(c.width, c.height, false);
        frames = slots.map((e, i) => {
          const r = e.getBoundingClientRect(), o = bounds[i];
          return { k: Math.min(r.width / (o.x1 - o.x0), r.height / (o.y1 - o.y0)), cx: (r.left + r.right) / 2 - c.left, cy: (r.top + r.bottom) / 2 - c.top, mx: (o.x0 + o.x1) / 2, my: (o.y0 + o.y1) / 2 };
        });
        const top = el.getBoundingClientRect().top;
        phone = size.w < 821;
        if (phone) { // the cards lock at the bottom of the screen, each one sliding over the last: a step is reached when its card locks
          let y = $<HTMLElement>(".hero").offsetHeight;
          centers = [size.h / 2, ...cards.map((e) => { const c = getComputedStyle(e); y += parseFloat(c.marginTop); const lock = y - parseFloat(c.top); y += e.offsetHeight; return lock + size.h / 2; })];
        } else centers = [size.h / 2, ...beats.map((e) => { const r = e.getBoundingClientRect(); return r.top - top + r.height / 2; })];
        read(); kick();
      };
      const read = () => {
        const y = -el.getBoundingClientRect().top + size.h / 2;
        let i = 0; while (i < centers.length - 2 && y > centers[i + 1]) i++;
        let f = clamp((y - centers[i]) / (centers[i + 1] - centers[i] || 1));
        if (phone && i) f = clamp((f - 0.45) / 0.55); // hold still while a card is being read, move while the next one arrives
        target = reduce.matches ? i + Math.round(f) : i + f * f * (3 - 2 * f); // eased, so every step gets a moment to rest
      };
      const draw = () => {
        if (!frames.length) return;
        const m = clamp(s), e = m * m * (3 - 2 * m), [A, B] = frames, mix = (a: number, z: number) => a + (z - a) * e;
        const k = mix(A.k, B.k), cx = mix(A.cx, B.cx), cy = mix(A.cy, B.cy), mx = mix(A.mx, B.mx), my = mix(A.my, B.my);
        cam.left = mx - cx / k; cam.right = mx + (size.w - cx) / k; cam.top = my + cy / k; cam.bottom = my - (size.h - cy) / k; cam.updateProjectionMatrix();
        aim(at(YAW, s) + tilt * 5, 28);
        b.open(at(OPEN, s) * opening); b.paint(at(FIVE, s), at(FIFTEEN, s)); b.root.updateMatrixWorld(true);
        gl.render(scene, cam);
        nums.forEach((n, i) => { const d = i + 2 - s; n.style.transform = `translate3d(0,${d * 100}%,0)`; n.style.visibility = Math.abs(d) < 1 ? "visible" : "hidden"; });
        const box = stage.getBoundingClientRect();
        for (const l of labels) {
          const o = clamp(1 - Math.abs(s - l.stage) * 2.6) * clamp((opening - 0.8) * 5);
          l.e.style.opacity = l.line.style.opacity = l.dot.style.opacity = String(o);
          if (!o) continue;
          const r = l.e.getBoundingClientRect(); if (!r.width) { l.line.style.opacity = l.dot.style.opacity = "0"; continue; }
          b.anchors[l.at].getWorldPosition(v); v.project(cam);
          const x = ((v.x + 1) / 2) * size.w, y = ((1 - v.y) / 2) * size.h, ex = r.left - box.left - 10, ey = r.top - box.top + 12;
          l.line.setAttribute("points", `${x},${y} ${ex - 26},${ey} ${ex},${ey}`); l.dot.setAttribute("cx", String(x)); l.dot.setAttribute("cy", String(y));
        }
      };
      const tick = (now: number) => {
        raf = 0; if (!t0) { t0 = now; last = now; s = target; }
        const dt = Math.min(0.1, Math.max(0, now - last) / 1000); last = now;
        const p = clamp((now - t0 - 300) / 1900); opening = reduce.matches ? 1 : 1 - Math.pow(1 - p, 4);
        s = reduce.matches ? target : s + (target - s) * (1 - Math.exp(-dt * 9)); tilt += (tiltTo - tilt) * (1 - Math.exp(-dt * 4));
        if (Math.abs(target - s) < 0.0005) s = target;
        draw(); poster.style.visibility = "hidden";
        if (opening < 1 || s !== target || Math.abs(tiltTo - tilt) > 0.002) kick();
      };
      const kick = () => { if (!raf && visible) raf = requestAnimationFrame(tick); };

      const onScroll = () => { if (!visible) return; read(); kick(); };
      const onMove = (e: PointerEvent) => { if (reduce.matches || !hover.matches || !visible) return; tiltTo = (e.clientX / innerWidth) * 2 - 1; kick(); };
      const ro = new ResizeObserver(measure); ro.observe(stage); ro.observe(el);
      const io = new IntersectionObserver(([x]) => { visible = x.isIntersecting; if (visible) { last = performance.now(); onScroll(); } }); io.observe(el);
      addEventListener("scroll", onScroll, { passive: true }); addEventListener("pointermove", onMove, { passive: true });
      stop = () => { cancelAnimationFrame(raf); ro.disconnect(); io.disconnect(); removeEventListener("scroll", onScroll); removeEventListener("pointermove", onMove); b.dispose(); gl.dispose(); };
    });
    return () => { dead = true; stop(); };
  }, []);

  return (
    <div className="story paper" id="story" ref={root}>
      <div className="stage" aria-hidden="true">
        <div className="nums"><span className="d" data-num>39</span><span className="d" data-num>15</span><span className="d" data-num>5</span></div>
        <div className="slot-hero">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img className="poster" src={file("/drawings/poster.webp")} srcSet={`${file("/drawings/poster-s.webp")} 760w, ${file("/drawings/poster.webp")} 1200w`} sizes="(max-width: 820px) 62vw, 49vw" alt="" width={1200} height={1076} fetchPriority="high" />
        </div>
        <div className="slot-mid" />
        <canvas />
        <svg className="leads">{LABELS.map((l, i) => <g key={i}><polyline style={{ opacity: 0 }} /><circle r="4" style={{ opacity: 0 }} /></g>)}</svg>
        {LABELS.map((l, i) => <p key={i} data-label className={`tag ${l.className}`} style={{ opacity: 0 }}><b className="d">{l.title}</b>{l.text}</p>)}
      </div>

      <section className="hero" id="top">
        <div className="copy">
          <h1><span className="giant">We break down your building.</span> <span className="second">You bring down your tax bill.</span></h1>
          <p className="lead">Engineer-led cost segregation studies for real estate investors.</p>
          <Link className="btn" href="#analysis">Get my free analysis<Arrow /></Link>
        </div>
        <ul className="facts"><li>All 50 states</li><li>Site visit by an engineer</li><li>Full audit support</li></ul>
      </section>

      <section id="how" aria-labelledby="how-title">
        <div className="beat" data-beat><div className="say">
          <h2 id="how-title">Why wait 39 years to write off a carpet?</h2>
          <p>The IRS lets you depreciate parts of your building over 5 or 15 years, instead of 27.5 or 39. A cost segregation study finds those parts.</p>
        </div></div>
        <div className="beat" data-beat><div className="say">
          <p className="key"><i className="k-39" />39 years</p><h3>The structure</h3>
          <p>Walls, floors and roof take the longest: 39 years for commercial buildings, 27.5 for residential. Without a study, everything gets treated this way.</p>
        </div></div>
        <div className="beat" data-beat><div className="say">
          <p className="key"><i className="k-15" />15 years</p><h3>The land around it</h3>
          <p>Parking lots, landscaping, outdoor lighting and sidewalks are land improvements.</p>
        </div></div>
        <div className="beat" data-beat><div className="say">
          <p className="key"><i className="k-5" />5 years</p><h3>What&apos;s inside</h3>
          <p>Carpet, cabinets and decorative lighting wear out fast, and the tax rules agree. Moving them here puts bigger deductions in your first years.</p>
          <Link className="btn" href="#analysis">See what my building has<Arrow /></Link>
        </div></div>
      </section>
    </div>
  );
}
