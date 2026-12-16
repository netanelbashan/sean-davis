"use client";
// Writes --p (0 to 1) as the block travels up the screen. CSS decides what to do with it.
import { createElement, useEffect, useRef, type ReactNode } from "react";

type Props = { children: ReactNode; className?: string; as?: "div" | "section"; id?: string; labelledby?: string };

export default function Progress({ children, className, as = "div", id, labelledby }: Props) {
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    const e = ref.current!; let raf = 0, on = false;
    const set = () => { raf = 0; const r = e.getBoundingClientRect(), h = innerHeight; e.style.setProperty("--p", Math.min(1, Math.max(0, (h * 0.8 - r.top) / r.height)).toFixed(4)); };
    const go = () => { if (on) raf ||= requestAnimationFrame(set); };
    const io = new IntersectionObserver(([x]) => { on = x.isIntersecting; set(); }, { rootMargin: "20%" });
    io.observe(e); addEventListener("scroll", go, { passive: true }); addEventListener("resize", go);
    return () => { io.disconnect(); cancelAnimationFrame(raf); removeEventListener("scroll", go); removeEventListener("resize", go); };
  }, []);
  return createElement(as, { ref, className, id, "aria-labelledby": labelledby }, children);
}
