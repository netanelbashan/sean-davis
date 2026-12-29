/*
 * מבחירה בעורך ("גדול", "48px") לעיצוב אמיתי, ובכל מסך בנפרד.
 * כל אזור, טור ואלמנט מקבל כלל אחד למחשב, ואם צריך עוד אחד לטאבלט ולנייד. ככה ערך של נייד לא נוגע במחשב.
 */
import { SECTION, type Block, type Col, type El, type Layers, type Style } from "@/panel/lib/build";

export const TAB = 900; // טאבלט: עד כאן
export const MOB = 600; // נייד: עד כאן

type Screen = "desk" | "tab" | "mob";
const vh = (n: number) => `calc(${n} * var(--pnx-vh, 1svh))`;
const num = (v: string) => {
  const m = v.match(/^(\d{1,3})(px|%)$/);
  return m ? { n: +m[1], unit: m[2] } : null;
};
/** מידה מדויקת שנקבעה במחשב מתכווצת עם המסך. מידה שנקבעה לטאבלט או לנייד נשארת כמו שהיא */
const px = (v: string, s: Screen, floor = 0.5) => {
  const x = num(v);
  if (!x) return null;
  if (x.unit === "%" || s !== "desk") return v;
  return `clamp(${Math.round(x.n * floor)}px, ${+(x.n / 14.4).toFixed(3)}vw, ${Math.round(x.n * 1.3)}px)`;
};
const pick = (map: Record<string, string>, v: string, s: Screen, floor?: number) => px(v, s, floor) ?? map[v] ?? map[""];

const INK: Record<string, string> = {
  "": "--p-c:inherit;--p-c2:inherit;color:inherit",
  dark: "--p-c:var(--p-dark);--p-c2:var(--p-dark);color:var(--p-dark)",
  brand: "--p-c:var(--p-brand);--p-c2:var(--p-brand);color:var(--p-brand)",
  light: "--p-c:var(--p-light);--p-c2:var(--p-light);--pb-accent:var(--p-light);color:var(--p-light)",
};
const ALIGN: Record<string, string> = {
  "": "text-align:start;--p-ms:0px;--p-me:auto;--p-jc:flex-start",
  c: "text-align:center;--p-ms:auto;--p-me:auto;--p-jc:center",
  e: "text-align:end;--p-ms:auto;--p-me:0px;--p-jc:flex-end",
};
const SHAPE: Record<string, string> = {
  "": "--p-ar:auto;--p-rad:var(--pb-r);--p-mh:none;--p-ih:auto",
  wide: "--p-ar:16/10;--p-rad:var(--pb-r);--p-mh:none;--p-ih:100%",
  square: "--p-ar:1;--p-rad:var(--pb-r);--p-mh:none;--p-ih:100%",
  tall: `--p-ar:4/5;--p-rad:var(--pb-r);--p-mh:${vh(78)};--p-ih:100%`,
  arch: `--p-ar:4/5;--p-rad:50vw 50vw var(--pb-r) var(--pb-r);--p-mh:${vh(78)};--p-ih:100%`,
  circle: "--p-ar:1;--p-rad:50%;--p-mh:none;--p-ih:100%",
};

const EL: Record<string, (v: string, s: Screen, type: string) => string> = {
  align: (v) => ALIGN[v] ?? "",
  color: (v) => INK[v] ?? "",
  gap: (v, s) => `--p-mt:${pick({ "0": "0px", s: "0.6em", "": "1.3em", l: "2.4em", xl: "4.5em" }, v, s, 0.4)}`,
  size: (v, s, type) => {
    if (type === "heading") {
      const lh = v === "xl" ? 1 : v === "s" ? 1.2 : 1.05;
      return `--p-fs:${pick({ s: "clamp(20px, 1.6vw, 30px)", m: "clamp(28px, 2.8vw, 52px)", "": "clamp(38px, 4.6vw, 86px)", xl: `clamp(44px, min(8vw, ${vh(15)}, 21cqi), 150px)` }, v, s, 0.42)};--p-lh:${num(v) ? (num(v)!.n > 60 ? 1 : 1.12) : lh}`;
    }
    if (type === "text") return `--p-fs:${pick({ s: "clamp(15px, 1vw, 17px)", "": "clamp(16px, 1.15vw, 20px)", l: "clamp(19px, 1.6vw, 28px)" }, v, s, 0.8)}`;
    if (type === "button") return v === "wide" ? "--p-bd:block;--p-bw:100%;--p-bz:1" : `--p-bd:inline-block;--p-bw:auto;--p-bz:${v === "s" ? 0.84 : 1}`;
    if (type === "image") return `--p-iw:${num(v) ? v : v === "s" ? "44%" : v === "m" ? "72%" : "100%"}`;
    if (type === "space") return `--p-sp:${pick({ s: "clamp(14px, 2vw, 32px)", "": "clamp(28px, 5vw, 80px)", l: "clamp(56px, 10vw, 170px)" }, v, s, 0.4)}`;
    return "";
  },
  line: (v) => (v ? "--p-br:block" : "--p-br:inline"),
  shape: (v, _, type) => (type === "gallery" ? `--p-gar:${v === "square" ? "1" : v === "wide" ? "16/10" : "4/5"}` : (SHAPE[v] ?? "")),
  look: (v, _, type) => (type !== "gallery" ? "" : v === "row" ? "--p-gd:flex;--p-go:auto" : "--p-gd:grid;--p-go:visible"),
  per: (v) => `--p-per:${v || 3}`,
};

const COL: Record<string, (v: string, s: Screen) => string> = {
  w: (v) => `--p-w:${v}`,
  align: (v) => ALIGN[v] ?? "",
  valign: (v) => (v === "t" ? "--p-as:start;--p-cj:flex-start" : v === "m" ? "--p-as:center;--p-cj:center" : v === "b" ? "--p-as:end;--p-cj:flex-end" : "--p-as:auto;--p-cj:flex-start"),
  pad: (v, s) => `--p-cp:${pick({ "0": "0px", "": "clamp(20px, 2vw, 38px)", l: "clamp(28px, 3.6vw, 68px)" }, v, s, 0.4)}`,
};

const SEC: Record<string, (v: string, s: Screen) => string> = {
  height: (v) => `min-height:${v === "full" ? vh(100) : v === "half" ? vh(62) : "0"}`,
  pad: (v, s) => `--p-py:${pick(s === "desk" ? { "0": "0px", s: `clamp(32px, ${vh(6)}, 72px)`, "": `clamp(64px, ${vh(13)}, 150px)`, l: `clamp(90px, ${vh(20)}, 240px)` } : { "0": "0px", s: "34px", "": "64px", l: "96px" }, v, s, 0.5)}`,
  width: (v) => (v === "narrow" ? "--p-sw:46em;--p-sg:var(--p-side)" : v === "bleed" ? "--p-sw:none;--p-sg:0px" : "--p-sw:none;--p-sg:var(--p-side)"),
  valign: (v) => `--p-va:${v === "t" ? "start" : v === "b" ? "end" : "center"}`,
  gap: (v, s) => `--p-gx:${pick(s === "desk" ? { s: "clamp(10px, 1vw, 18px)", "": "clamp(20px, 2.4vw, 46px)", l: "clamp(28px, 6vw, 120px)" } : { s: "8px", "": "14px", l: "28px" }, v, s, 0.4)}`,
  flow: (v) => (v === "rev" ? "--p-fd:row-reverse;--p-fw:wrap-reverse" : "--p-fd:row;--p-fw:wrap"),
};

function rules(map: Record<string, (v: string, s: Screen, type: string) => string>, layer: Style | undefined, s: Screen, type = "") {
  return Object.entries(layer ?? {})
    .map(([k, v]) => (v || s !== "desk" ? map[k]?.(v, s, type) : ""))
    .filter(Boolean)
    .join(";");
}

/** מתי מסתירים: לכל מסך טווח משלו. בעורך מה שמוסתר במסך הזה רק מעומעם, כדי שאפשר יהיה להחזיר אותו */
const RANGE: Record<string, string> = { d: `(min-width:${TAB + 1}px)`, t: `(min-width:${MOB + 1}px) and (max-width:${TAB}px)`, m: `(max-width:${MOB}px)` };

const safe = (id: string) => id.replace(/[^a-z0-9]/g, "");

export function blocksCss(blocks: Block[], editing: boolean): string {
  const base: string[] = [];
  const tab: string[] = [];
  const mob: string[] = [];
  const gone: string[] = [];
  const add = (id: string, map: typeof EL, n: Layers, first: Style, type = "") => {
    // האלמנט הראשון בשורה מעביר את הרווח והיישור שלו לכל השורה
    const sel = map === EL ? `.pb-b-${safe(id)},.pb-l-${safe(id)}` : `.pb-b-${safe(id)}.pb-b-${safe(id)}`;
    const put = (to: string[], css: string) => css && to.push(`${sel}{${css}}`);
    put(base, rules(map, first, "desk", type));
    put(tab, rules(map, n.tab, "tab", type));
    put(mob, rules(map, n.mob, "mob", type));
    const on = n.style?.on;
    if (on !== undefined) for (const k of "dtm") if (!on.includes(k)) gone.push(`@media ${RANGE[k]}{.pb-b-${safe(id)}.pb-b-${safe(id)}{${editing ? "opacity:.25;outline:2px dashed currentColor;outline-offset:-2px" : "display:none"}}}`);
  };
  for (const b of blocks) {
    if (b.type !== SECTION) continue;
    add(b.id, SEC, b, b.style ?? {});
    // רווח ופתיח שנבחרו למחשב צריכים מידות של מסך קטן, גם בלי שמישהו נגע בנייד
    const small = rules(SEC, Object.fromEntries(["pad", "gap"].filter((k) => b.style?.[k] !== undefined && !num(b.style![k]) && b.tab?.[k] === undefined).map((k) => [k, b.style![k]])), "tab");
    if (small) tab.unshift(`.pb-b-${safe(b.id)}.pb-b-${safe(b.id)}{${small}}`);
    for (const c of b.cols as Col[]) {
      add(c.id, COL, c, { w: String(c.w), ...c.style });
      if (!c.tab?.w) tab.push(`.pb-b-${safe(c.id)}.pb-b-${safe(c.id)}{--p-w:12}`);
      for (const e of c.els as El[]) {
        const looks = Object.fromEntries(Object.entries(e.data).filter(([k, v]) => EL[k] && typeof v === "string")) as Style;
        add(e.id, EL, e, { ...looks, ...e.style }, e.type);
        // הרבה תמונות בשורה לא נקראות במסך קטן
        if (e.type === "gallery" && e.tab?.per === undefined && (Number(looks.per) || 3) > 2) tab.push(`.pb-b-${safe(e.id)}{--p-per:2}`);
      }
    }
  }
  const at = (w: number, list: string[]) => (list.length ? `@media (max-width:${w}px){${list.join("")}}` : "");
  return base.join("") + at(TAB, tab) + at(MOB, mob) + gone.join("");
}
