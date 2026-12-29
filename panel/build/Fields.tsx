"use client";
/* השדות של פאנל ההגדרות. כל שדה עיצוב מראה מאיפה הערך שלו מגיע: כללי, או רק מהמסך הזה */
import { PANEL } from "@/panel/site/config";
import { useEffect, useId, useRef, useState } from "react";
import { Icon } from "@/panel/ui/icons";
import type { FieldSpec, Num, Option, StyleSpec } from "@/panel/lib/blocks";
import { nodeAt, valueAt, SCREEN, useBuild, type Build, type Device } from "./store";
import type { PageLink } from "@/panel/live";
import type { Spot } from "@/panel/lib/build";

export type Lists = { slug: string; name: string }[];

/* ---------- שדה טקסט ששומר בזמן ההקלדה ---------- */

export function Text({ label, value, onChange, multi, max, hint, ltr, placeholder }: { label: string; value: string; onChange: (v: string) => void; multi?: boolean; max?: number; hint?: string; ltr?: boolean; placeholder?: string }) {
  const id = useId();
  const box = useRef<HTMLTextAreaElement>(null);
  useEffect(() => {
    const t = box.current;
    if (!t) return;
    t.style.height = "auto";
    t.style.height = `${Math.min(260, t.scrollHeight + 2)}px`;
  }, [value]);
  const p = { id, className: "bd-input", value, maxLength: max, placeholder, dir: ltr ? "ltr" : undefined, onChange: (e: { target: { value: string } }) => onChange(e.target.value) };
  return (
    <div className="bd-f">
      <label className="bd-f__l" htmlFor={id}>
        {label}
        {hint && <small>{hint}</small>}
      </label>
      {multi ? <textarea ref={box} rows={2} {...p} /> : <input type="text" {...p} />}
    </div>
  );
}

/** שדה שנבדק רק כשיוצאים ממנו: קישור, סרטון, כתובת של עמוד */
export function Late({ label, value, onSave, hint, placeholder, ltr, list, max }: { label: string; value: string; onSave: (v: string) => boolean | Promise<boolean>; hint?: string; placeholder?: string; ltr?: boolean; list?: { v: string; n: string }[]; max?: number }) {
  const id = useId();
  const [v, setV] = useState(value);
  const [was, setWas] = useState(value);
  const [open, setOpen] = useState(false);
  if (was !== value) {
    setWas(value);
    setV(value);
  }
  const save = async (x = v) => {
    if (x !== value && !(await onSave(x))) setV(value);
  };
  const shown = list?.filter((o) => !v || v === value || o.v.includes(v) || o.n.includes(v)).slice(0, 40);
  return (
    <div className="bd-f" onBlur={(e) => !e.currentTarget.contains(e.relatedTarget) && setOpen(false)}>
      <label className="bd-f__l" htmlFor={id}>
        {label}
        {hint && <small>{hint}</small>}
      </label>
      <input
        id={id}
        className="bd-input"
        value={v}
        dir={ltr ? "ltr" : undefined}
        maxLength={max}
        placeholder={placeholder}
        onFocus={() => setOpen(true)}
        onChange={(e) => setV(e.target.value)}
        onBlur={() => save()}
        onKeyDown={(e) => {
          if (e.key === "Enter") e.currentTarget.blur();
          if (e.key === "Escape") (setV(value), setOpen(false));
        }}
      />
      {open && !!shown?.length && (
        <div className="bd-sug">
          {shown.map((o) => (
            <button
              key={o.v}
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => {
                setV(o.v);
                setOpen(false);
                save(o.v);
              }}
            >
              {o.n}
              <span dir="ltr">{o.v}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

export const linkList = (pages: PageLink[] | null, anchors: string[]) => [
  ...anchors.map((a) => ({ v: `#${a}`, n: "אזור בעמוד הזה" })),
  { v: PANEL.contact, n: "יצירת קשר" },
  ...(pages ?? []).filter((p) => p.path !== PANEL.contact).map((p) => ({ v: p.path, n: p.name })),
];

/* ---------- תמונות ---------- */

export function Image({ b, label, value, onChange, hint }: { b: Build; label: string; value: string; onChange: (v: string) => void; hint?: string }) {
  const open = () => b.set({ pick: { current: value || undefined, title: label, onPick: onChange } });
  return (
    <div className="bd-f">
      <span className="bd-f__l">
        {label}
        {hint && <small>{hint}</small>}
      </span>
      <div className="bd-img">
        <button type="button" className="bd-img__pic" onClick={open} aria-label={value ? `להחליף: ${label}` : `לבחור: ${label}`}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {value ? <img src={value} alt="" /> : <Icon name="image" size={22} />}
        </button>
        <div>
          <button type="button" className="bd-btn" onClick={open}>
            {value ? "להחליף" : "לבחור תמונה"}
          </button>
          {value && (
            <button type="button" className="bd-btn bd-btn--ghost" onClick={() => onChange("")}>
              להסיר
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

/** רשימה שמסדרים בגרירה. משמשת גם לתמונות וגם לשורות */
function useSort<T>(list: T[], onChange: (next: T[]) => void) {
  const [from, setFrom] = useState<number | null>(null);
  const [to, setTo] = useState<number | null>(null);
  const props = (i: number) => ({
    onDragOver: (e: React.DragEvent) => {
      if (from === null) return;
      e.preventDefault();
      setTo(i);
    },
    onDrop: (e: React.DragEvent) => {
      e.preventDefault();
      if (from === null || from === i) return;
      const next = [...list];
      next.splice(i, 0, ...next.splice(from, 1));
      onChange(next);
    },
    "data-to": to === i && from !== i ? "" : undefined,
    "data-from": from === i ? "" : undefined,
  });
  const grip = (i: number) => ({
    draggable: true,
    onDragStart: (e: React.DragEvent) => {
      e.dataTransfer.effectAllowed = "move";
      setFrom(i);
    },
    onDragEnd: () => (setFrom(null), setTo(null)),
  });
  return { props, grip };
}

export function Images({ b, label, value, onChange }: { b: Build; label: string; value: string[]; onChange: (v: string[]) => void }) {
  const sort = useSort(value, onChange);
  return (
    <div className="bd-f">
      <span className="bd-f__l">{label}</span>
      <div className="bd-imgs">
        {value.map((src, i) => (
          <div key={`${src}${i}`} {...sort.props(i)} {...sort.grip(i)}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={src} alt="" draggable={false} />
            <button type="button" aria-label={`להסיר תמונה ${i + 1}`} onClick={() => onChange(value.filter((_, k) => k !== i))}>
              <Icon name="close" size={12} />
            </button>
          </div>
        ))}
        {value.length < 24 && (
          <button type="button" className="bd-imgs__add" aria-label="להוסיף תמונה" onClick={() => b.set({ pick: { title: "תמונה חדשה", onPick: (u) => onChange([...value, u]) } })}>
            <Icon name="plus" />
          </button>
        )}
      </div>
    </div>
  );
}

type Row = Record<string, string>;
export function Rows({ spec, value, onChange }: { spec: FieldSpec; value: Row[]; onChange: (v: Row[], merge?: string) => void }) {
  const [open, setOpen] = useState<number | null>(null);
  const sort = useSort(value, (v) => (setOpen(null), onChange(v)));
  const cols = Object.entries(spec.cols ?? {});
  const flat = cols.length === 1;
  return (
    <div className="bd-f">
      <span className="bd-f__l">{spec.label}</span>
      <ul className="bd-rows">
        {value.map((r, i) => (
          <li key={i} {...sort.props(i)}>
            <div className="bd-rows__h">
              <span className="bd-rows__g" title="גוררים כדי לסדר" {...sort.grip(i)}>
                <Icon name="grip" size={14} />
              </span>
              {flat ? (
                <input className="bd-input" aria-label={`${spec.item} ${i + 1}`} value={r[cols[0][0]] ?? ""} maxLength={cols[0][1].max} onChange={(e) => onChange(value.map((x, k) => (k === i ? { ...x, [cols[0][0]]: e.target.value } : x)), `r${i}`)} />
              ) : (
                <button type="button" className="bd-rows__t" aria-expanded={open === i} onClick={() => setOpen(open === i ? null : i)}>
                  {r[cols[0][0]] || `${spec.item} ${i + 1}`}
                </button>
              )}
              <button type="button" className="bd-ib" aria-label={`למחוק ${spec.item} ${i + 1}`} onClick={() => (setOpen(null), onChange(value.filter((_, k) => k !== i)))}>
                <Icon name="trash" size={14} />
              </button>
            </div>
            {!flat && open === i && (
              <div className="bd-rows__b">
                {cols.map(([k, c]) => (
                  <Text key={k} label={c.label} multi={c.kind === "multi"} max={c.max} value={r[k] ?? ""} onChange={(v) => onChange(value.map((x, n) => (n === i ? { ...x, [k]: v } : x)), `r${i}${k}`)} />
                ))}
              </div>
            )}
          </li>
        ))}
      </ul>
      {value.length < 40 && (
        <button
          type="button"
          className="bd-btn bd-btn--add"
          onClick={() => {
            onChange([...value, Object.fromEntries(cols.map(([k, c], i) => [k, i ? "" : `${c.label} חדש${/ה$/.test(c.label) ? "ה" : ""}`]))]);
            setOpen(value.length);
          }}
        >
          <Icon name="plus" size={14} /> {spec.item}
        </button>
      )}
    </div>
  );
}

/* ---------- בחירות עיצוב ---------- */

export function Seg({ label, options, value, onPick, dim }: { label: string; options: Option[]; value: string; onPick: (v: string) => void; dim?: boolean }) {
  return (
    <div className={`bd-seg${dim ? " is-from" : ""}`} role="radiogroup" aria-label={label}>
      {options.map(([v, n, icon]) => (
        <button key={v} type="button" role="radio" aria-checked={v === value} title={n} aria-label={n} onClick={() => onPick(v)}>
          {icon ? <Icon name={icon} size={17} /> : n}
        </button>
      ))}
    </div>
  );
}

function Swatches({ label, options, value, onPick }: { label: string; options: Option[]; value: string; onPick: (v: string) => void }) {
  return (
    <div className="bd-sw" role="radiogroup" aria-label={label}>
      {options.map(([v, n, color]) => (
        <button key={v} type="button" role="radio" aria-checked={v === value} title={n} aria-label={n} onClick={() => onPick(v)} style={color ? { background: `var(${color})` } : undefined} className={color ? "" : "is-none"} />
      ))}
    </div>
  );
}

/** מידה מדויקת, למי שהבחירות המוכנות לא מספיקות לו */
function Exact({ label, num, value, start, onChange }: { label: string; num: Num; value: string; start: number; onChange: (v: string) => void }) {
  const has = /^\d/.test(value) && value !== "0";
  const n = has ? parseInt(value, 10) : start;
  const [typed, setTyped] = useState<string | null>(null);
  return (
    <div className="bd-num">
      <input type="range" min={num.min} max={num.max} value={n} aria-label={`${label}, מידה מדויקת`} onChange={(e) => onChange(`${e.target.value}${num.unit}`)} />
      <input
        className="bd-input"
        inputMode="numeric"
        aria-label={`${label} ב-${num.unit === "px" ? "פיקסלים" : "אחוזים"}`}
        value={typed ?? n}
        onChange={(e) => setTyped(e.target.value.replace(/[^\d.-]/g, "").slice(0, 6))}
        onBlur={() => {
          const v = Math.round(parseFloat(typed ?? ""));
          if (Number.isFinite(v)) onChange(`${Math.max(num.min, Math.min(num.max, v))}${num.unit}`);
          setTyped(null);
        }}
        onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
      />
      <span>{num.unit}</span>
    </div>
  );
}

const DEVICE_ICON: Record<Device, string> = { desk: "desktop", tab: "tablet", mob: "mobile" };

/** שורה אחת של עיצוב: בחירות, מידה מדויקת, וסימון של המסך שהערך שייך לו */
export function Look({ b, p, k, spec }: { b: Build; p: Spot; k: string; spec: Pick<StyleSpec, "label" | "kind" | "options" | "hint" | "resp" | "num"> }) {
  const device = useBuild(b, (s) => s.device);
  const scope = useBuild(b, (s) => s.scope);
  const node = nodeAt(p);
  const id = node.id;
  const { value, from } = valueAt(node, k, spec.resp ? device : "desk");
  const custom = !!spec.num && /^\d+(px|%)$/.test(value);
  const [more, setMore] = useState(custom);
  const set = (v: string, merge?: string) => b.look(id, k, v, { merge, all: !spec.resp });
  const own = device !== "desk" && from === device;
  const others = device === "desk" && spec.resp ? (["tab", "mob"] as const).filter((d) => node[d]?.[k] !== undefined) : [];
  const start = spec.num ? guess(b, id, k, spec.num) : 0;
  return (
    <div className="bd-f">
      <span className="bd-f__l">
        {spec.label}
        <span className="bd-f__m">
          {own && (
            <button type="button" className="bd-own" title={`הערך הזה רק ב${SCREEN[device]}. לחיצה מחזירה אותו להיות כמו ב${device === "mob" && node.tab?.[k] !== undefined ? "טאבלט" : "מחשב"}`} onClick={() => b.look(id, k, null)}>
              <Icon name={DEVICE_ICON[device]} size={12} /> רק ב{SCREEN[device]} <Icon name="close" size={10} />
            </button>
          )}
          {!own && device !== "desk" && spec.resp && scope === "one" && <span className="bd-from">{from === "desk" ? "כמו במחשב" : "כמו בטאבלט"}</span>}
          {!spec.resp && device !== "desk" && <span className="bd-from">בכל המסכים</span>}
          {others.map((d) => (
            <button key={d} type="button" className="bd-other" title={`ב${SCREEN[d]} נקבע ערך אחר. לחיצה עוברת לשם`} aria-label={`ב${SCREEN[d]} נקבע ערך אחר`} onClick={() => b.setDevice(d)}>
              <Icon name={DEVICE_ICON[d]} size={13} />
            </button>
          ))}
          {spec.num && (
            <button type="button" className="bd-other" aria-pressed={more} title="מידה מדויקת" aria-label={`${spec.label}: מידה מדויקת`} onClick={() => setMore(!more)}>
              <Icon name="sliders" size={14} />
            </button>
          )}
        </span>
      </span>
      {spec.kind === "swatch" ? <Swatches label={spec.label} options={spec.options!} value={value} onPick={set} /> : <Seg label={spec.label} options={spec.options!} value={value} onPick={set} dim={device !== "desk" && !own && !!spec.resp} />}
      {more && spec.num && <Exact label={spec.label} num={spec.num} value={value} start={start} onChange={(v) => set(v, `num:${id}:${k}:${device}`)} />}
      {spec.hint && <small className="bd-hint">{spec.hint}</small>}
    </div>
  );
}

/** מאיפה הסרגל מתחיל: מהגודל שרואים עכשיו על המסך */
function guess(b: Build, id: string, k: string, num: Num): number {
  const f = typeof document === "undefined" ? null : document.querySelector<HTMLIFrameElement>(".bd-frame iframe");
  const n = f?.contentDocument?.querySelector<HTMLElement>(`[data-n="${id}"]`);
  const win = f?.contentWindow;
  let v = num.unit === "%" ? 100 : (num.min + num.max) / 4;
  if (n && win) {
    const cs = win.getComputedStyle(n);
    if (k === "size" && num.unit === "px") v = n.classList.contains("pb-el-space") ? n.offsetHeight : parseFloat(win.getComputedStyle(n.firstElementChild ?? n).fontSize);
    else if (k === "gap") v = n.classList.contains("pb-s") ? parseFloat(win.getComputedStyle(n.querySelector(".pb-s__in")!).columnGap) : parseFloat(cs.marginTop);
    else if (k === "pad") v = parseFloat(cs.paddingBottom);
    else if (k === "size" && n.firstElementChild) v = (n.querySelector<HTMLElement>(".pb-e-img")?.offsetWidth ?? n.offsetWidth) / (n.offsetWidth || 1) * 100;
  }
  return Math.round(Math.max(num.min, Math.min(num.max, v || num.min)));
}

/** באילו מסכים רואים את החלק הזה */
export function Screens({ b, p }: { b: Build; p: Spot }) {
  const node = nodeAt(p);
  const on = node.style?.on ?? "dtm";
  return (
    <div className="bd-f">
      <span className="bd-f__l">באילו מסכים רואים</span>
      <div className="bd-screens">
        {(["desk", "tab", "mob"] as const).map((d) => (
          <button key={d} type="button" aria-pressed={on.includes(d[0])} onClick={() => b.screens(node.id, [..."dtm"].filter((x) => (x === d[0] ? !on.includes(x) : on.includes(x))).join(""))}>
            <Icon name={DEVICE_ICON[d]} size={17} />
            {SCREEN[d]}
          </button>
        ))}
      </div>
    </div>
  );
}

export function Toggle({ label, hint, on, onChange }: { label: string; hint?: string; on: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="bd-toggle">
      <input type="checkbox" role="switch" checked={on} onChange={(e) => onChange(e.target.checked)} />
      <span>
        {label}
        {hint && <small>{hint}</small>}
      </span>
    </label>
  );
}
