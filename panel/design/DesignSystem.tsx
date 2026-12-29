/* eslint-disable @next/next/no-html-link-for-pages -- יציאה מהעמוד חוזרת מהאתר לפאנל, וצריכה טעינת עמוד מלאה */
"use client";
/*
 * מערכת העיצוב, במסך מלא: שער ו-9 שכבות, בשפה של המותג עצמו. התוכן ב-panel/site/design-page.ts, הצבעים והכללים ב-design.ts, והלוגו ב-Brand.tsx.
 * מה שלא מולא פשוט לא מופיע, והסמל עומד במקום תמונה שחסרה.
 * זו לא תמונה של המערכת אלא היא עצמה: משנים כאן צבע, וכל האתר משתנה. קלוד קורא את אותם נתונים לפני שהוא בונה עמוד.
 */
import { useEffect, useMemo, useRef, useState } from "react";
import { saveDesign } from "@/panel/actions";
import { contrast } from "@/panel/lib/design";
import { PANEL } from "@/panel/site/config";
import { COLORS as SITE_COLORS, type DesignColor } from "@/panel/site/design";
import { DS, EDGE, FONT, HANDLE, HEADS, ICONS, ORDER, PHOTOS, ROLE, SCALE, SERIES, SHAPES, THEMES, VOICE, WORDS } from "@/panel/site/design-page";
import { GRID, Lockup, Sign } from "@/panel/site/Brand";
import "./ds.css";

/** באתרים שהותקנו לפני גרסה 1.2 אין ב-design.ts את share ו-image */
const COLORS = SITE_COLORS as Record<string, DesignColor & { share?: 60 | 30 | 10; image?: string }>;

type Color = { id: string; value: string; d: string };
type Rule = { id: string; label: string; hint: string; value: string };
type Vars = React.CSSProperties & Record<`--${string}`, string | number>;

const PROMPT = "תבנה עמוד חדש על ______, לפי מערכת העיצוב של האתר. תראה לי אותו לפני שמפרסמים.";
const shekel = (n: number) => `${n.toLocaleString("he-IL")} ₪`;
const light = (hex: string) => contrast(hex, "#ffffff") < contrast(hex, "#161616");

/** onMove תוך כדי הגרירה בבורר, onDone כשסוגרים אותו. React מאחד את שני האירועים, ולכן מאזינים לסגירה ישירות */
function Picker({ label, value, onMove, onDone }: { label: string; value: string; onMove: (v: string) => void; onDone: (v: string) => void }) {
  const ref = useRef<HTMLInputElement>(null);
  const done = useRef(onDone);
  useEffect(() => {
    done.current = onDone;
  });
  useEffect(() => {
    const el = ref.current!;
    const end = () => done.current(el.value.toLowerCase());
    el.addEventListener("change", end);
    return () => el.removeEventListener("change", end);
  }, []);
  return <input ref={ref} type="color" value={value} aria-label={`${label}: לשנות את הצבע בכל האתר`} onChange={(e) => onMove(e.target.value.toLowerCase())} />;
}

function Stamp({ id }: { id: string }) {
  return (
    <div className="ds-stamp" aria-hidden>
      <svg viewBox="0 0 200 200">
        <defs>
          <path id="ds-ring" d="M100 100m-80 0a80 80 0 1 1 160 0a80 80 0 1 1-160 0" />
        </defs>
        <circle cx="100" cy="100" r="97" />
        <circle cx="100" cy="100" r="62" />
        <text>
          <textPath href="#ds-ring" textLength="490">
            {DS.stamp}
          </textPath>
        </text>
      </svg>
      <Sign id={id} />
    </div>
  );
}

/** תמונת המוצר של הוריאציה. אין תמונה? הסמל עומד במקומה */
function Pic({ t, className = "", alt = "" }: { t: (typeof THEMES)[number]; className?: string; alt?: string }) {
  // eslint-disable-next-line @next/next/no-img-element
  return t.image ? <img src={t.image} alt={alt} className={className} /> : <span className={`ds-nopic ${className}`}><Sign id={t.sign} /></span>;
}

function Head({ n, children }: { n: number; children?: React.ReactNode }) {
  const h = HEADS[n - 1];
  return (
    <header className="ds-head">
      <div>
        <p>
          {DS.layer} {n}
        </p>
        <h2>{h.title}</h2>
        <p className="ds-head__r">{h.rule}</p>
        {children}
      </div>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {h.image && <img src={h.image} alt="" loading="lazy" />}
    </header>
  );
}

export default function DesignSystem({ colors, rules, prices }: { colors: Color[]; rules: Rule[]; prices: Record<string, number> }) {
  const root = useRef<HTMLDivElement>(null);
  const [now, setNow] = useState<Record<string, string>>(() => Object.fromEntries(colors.map((c) => [c.id, c.value])));
  const saved = useRef(now);
  const [on, setOn] = useState(0);
  const [was, setWas] = useState(0);
  const [at, setAt] = useState(0);
  const [size, setSize] = useState(1);
  const [extras, setExtras] = useState<string[]>(() => ORDER.extras.slice(0, 1));
  const [who, setWho] = useState(ORDER.sample);
  const [split, setSplit] = useState(true);
  const [run, setRun] = useState(0);
  const [toast, setToast] = useState<{ text: string; undo?: () => void } | null>(null);
  const theme = THEMES[on];
  const many = THEMES.length > 1;
  /** צבע לפי שם. גם #rrggbb עובר, למי שעוד אין לו צבע כזה ברשימה */
  const c = (k: string) => (k === "theme" ? theme.ground : k.startsWith("#") ? k : (now[k] ?? PANEL.accent));

  const say = (text: string, undo?: () => void) => setToast({ text, undo });
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 6000);
    return () => clearTimeout(t);
  }, [toast]);

  // כל שכבה נכנסת פעם אחת, והמגדל בצד מסמן איפה אנחנו
  useEffect(() => {
    const el = root.current!;
    const layers = [...el.querySelectorAll<HTMLElement>("[data-layer]")];
    const show = new IntersectionObserver((es) => es.forEach((e) => e.isIntersecting && (e.target.classList.add("is-in"), show.unobserve(e.target))), { root: el, threshold: 0.12 });
    el.querySelectorAll(".ds-rise").forEach((x) => show.observe(x));
    const spot = new IntersectionObserver((es) => es.forEach((e) => e.isIntersecting && setAt(Number((e.target as HTMLElement).dataset.layer))), { root: el, rootMargin: "-45% 0px -50% 0px" });
    layers.forEach((x) => spot.observe(x));
    document.documentElement.classList.add("ds-open");
    return () => {
      show.disconnect();
      spot.disconnect();
      document.documentElement.classList.remove("ds-open");
    };
  }, []);

  const pick = (i: number) => {
    if (i === on) return;
    setWas(on);
    setOn(i);
  };

  const paint = (id: string, v: string) => {
    setNow((x) => ({ ...x, [id]: v }));
    const html = document.documentElement;
    COLORS[id].vars.forEach((x) => html.style.setProperty(x, v));
  };
  const save = async (id: string, v: string) => {
    const old = saved.current[id];
    if (v === old || !/^#[0-9a-f]{6}$/.test(v)) return;
    const r = await saveDesign("color", id, v);
    if (!r.ok) {
      paint(id, old);
      return say(r.error);
    }
    saved.current = { ...saved.current, [id]: v };
    say(`${COLORS[id].label} השתנה בכל האתר`, () => {
      paint(id, old);
      save(id, old);
    });
  };
  const saveRule = async (r: Rule, v: string) => {
    if (v.trim() === r.value.trim()) return;
    const out = await saveDesign("rule", r.id, v);
    if (out.ok) r.value = v;
    say(out.ok ? `${r.label}: נשמר. קלוד יעבוד לפי זה` : out.error);
  };
  const copy = (text: string, done: string) => navigator.clipboard.writeText(text).then(() => say(done));

  const code = useMemo(
    () =>
      [
        `/* ${DS.gate} - מערכת עיצוב */`,
        ":root {",
        ...Object.entries(COLORS).flatMap(([k, x]) => x.vars.map((v) => `  ${v}: ${now[k]}; /* ${x.label}: ${x.use} */`)),
        "",
        `  --font-title: ${FONT.names[0]}; /* כותרות, שמות ומספרים */`,
        `  --font-text: ${FONT.names[1]}; /* כל השאר */`,
        "",
        ...SCALE.map((s) => `  /* ${s.name} */ font-size: ${s.size};`),
        "",
        ...SHAPES.corners.map((s) => `  /* ${s.name} */ border-radius: ${s.radius};`),
        "}",
      ].join("\n"),
    [now]
  );

  const style: Vars = {
    "--g": theme.ground,
    "--was": THEMES[was].ground,
    "--c-paper": c(ROLE.paper),
    "--c-ink": c(ROLE.ink),
    "--c-accent": c(ROLE.accent),
    "--c-card": c(ROLE.card),
    "--c-soft": c(ROLE.soft),
    "--t-title": FONT.title,
    "--t-text": FONT.text,
    "--edge": EDGE || "none",
  };
  const total = ORDER.sizes[size].price;
  const shared = colors.some((x) => COLORS[x.id].share);
  const big = shared ? colors.filter((x) => COLORS[x.id].share) : colors.slice(0, 3);
  const rest = colors.filter((x) => !big.includes(x));
  const pairs = [
    [ROLE.ink, ROLE.paper],
    [ROLE.ink, "theme"],
    [ROLE.card, ROLE.accent],
    [ROLE.accent, ROLE.paper],
    [ROLE.card, ROLE.ink],
    [ROLE.accent, ROLE.ink],
    [ROLE.card, ROLE.soft],
  ];

  // פונקציה ולא רכיב: רכיב שמוגדר כאן היה נבנה מחדש בכל תזוזה, והבורר היה נסגר באמצע הגרירה
  const swatch = (x: Color, main = false) => {
    const k = COLORS[x.id];
    const v = now[x.id];
    return (
      <div key={x.id} className={`ds-sw ds-rise${main ? " is-main" : ""}${light(v) ? "" : " is-dark"}`} style={{ background: v, ...(main ? { flexGrow: { 60: 3, 30: 2, 10: 1.35 }[k.share ?? 30] } : {}) }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {k.image && <img src={k.image} alt="" loading="lazy" />}
        <h3>{k.label}</h3>
        <p>
          <code dir="ltr">{v}</code>
          {k.share && <span>{k.share}%</span>}
        </p>
        <p>{k.use}</p>
        <span className="ds-sw__do" aria-hidden>
          לשנות
        </span>
        <Picker label={k.label} value={v} onMove={(y) => paint(x.id, y)} onDone={(y) => save(x.id, y)} />
        {v !== x.d && (
          <button type="button" className="ds-sw__back" onClick={() => (paint(x.id, x.d), save(x.id, x.d))}>
            לצבע המקורי
          </button>
        )}
      </div>
    );
  };

  return (
    <div ref={root} className="ds" style={style} data-lenis-prevent dir="rtl">
      <nav className={`ds-top${at > 0 ? " is-small" : ""}`} aria-label="מערכת העיצוב">
        <a href="/admin" aria-label="חזרה לפאנל">
          <span dir="ltr">→</span> <b>חזרה לפאנל</b>
        </a>
      </nav>

      <nav className="ds-rail" aria-label={DS.layers}>
        {HEADS.map((h, i) => (
          <a key={h.id} href={`#ds-${h.id}`} aria-current={at === i + 1 ? "true" : undefined} style={{ "--i": i } as Vars}>
            <span>{h.title}</span>
          </a>
        ))}
      </nav>

      {many && (
      <div className="ds-pick" role="group" aria-label="וריאציה">
        {THEMES.map((t, i) => (
          <button key={t.id} type="button" aria-pressed={i === on} onClick={() => pick(i)}>
            <Pic t={t} />
            <span>{t.name}</span>
          </button>
        ))}
      </div>
      )}

      {/* ---------- השער ---------- */}
      <section className="ds-gate" data-layer={0}>
        <div key={theme.id} className="ds-pour" aria-hidden />
        <p className="ds-gate__k">מערכת עיצוב</p>
        <h1 aria-label={DS.gate}>
          {[...DS.gate].map((ch, i) => (
            <span key={i} aria-hidden style={{ "--i": i } as Vars}>
              {ch === " " ? "\u00a0" : ch}
            </span>
          ))}
        </h1>
        <Pic key={`c-${theme.id}`} t={theme} className="ds-gate__p" alt={`${theme.product}, ${theme.name}`} />
        <div className="ds-gate__n">
          <b>{DS.layers}</b>
          <span>{HEADS.map((h) => h.title.replace(/^ה/, "")).join(", ")}.</span>
        </div>
        <div className="ds-gate__h">
          {DS.stamp && <Stamp id={theme.sign} />}
          {many && <p>
            {DS.note}
            <svg viewBox="0 0 60 50" aria-hidden>
              <path d="M56 4C30 2 12 16 12 42M4 32l8 11 9-9" />
            </svg>
          </p>}
        </div>
      </section>

      {/* ---------- 1. הסמל ---------- */}
      <section id="ds-sign" className="ds-l is-paper" data-layer={1}>
        <Head n={1} />
        <div className="ds-sign">
          <div className="ds-sign__grid ds-rise">
            <svg viewBox="-12 -16 134 128" aria-hidden>
              {GRID.lines.map((l, i) => (
                <line key={i} x1={l[0]} y1={l[1]} x2={l[2]} y2={l[3]} />
              ))}
              {GRID.marks.map((m, i) => (
                <text key={i} x={m.x} y={m.y}>
                  {m.t}
                </text>
              ))}
            </svg>
            <Sign id={THEMES[0].sign} />
            <p>{GRID.note}</p>
          </div>
          {[ROLE.ink, ROLE.accent, "theme", ROLE.card].map((k, i) => (
            <div key={k} className={`ds-sign__t ds-rise${light(c(k)) ? "" : " is-dark"}${k === ROLE.accent ? " is-accent" : ""}`} style={{ background: c(k) }}>
              {i % 2 ? <Lockup id={theme.sign} /> : <Sign id={theme.sign} />}
            </div>
          ))}
          <div className="ds-sign__no ds-rise">
            {[
              ["לא מותחים", "scaleX(1.7)", ""],
              ["לא מחליפים צבע", "", "hue-rotate(150deg)"],
              ["לא מסובבים", "rotate(-24deg)", ""],
            ].map(([t, tr, f]) => (
              <figure key={t}>
                <div>
                  <span style={{ transform: tr || undefined, filter: f || undefined }}>
                    <Sign id={THEMES[0].sign} />
                  </span>
                </div>
                <figcaption>{t}</figcaption>
              </figure>
            ))}
          </div>
        </div>
      </section>

      {/* ---------- 2. הצבעים ---------- */}
      <section id="ds-colors" className="ds-l is-card" data-layer={2}>
        <Head n={2} />
        <div className="ds-colors">
          {big.map((x) => swatch(x, true))}
        </div>
        <div className="ds-colors is-rest">
          {rest.map((x) => swatch(x))}
        </div>
        <h3 className="ds-h3">מה קריא על מה</h3>
        <ul className="ds-pairs ds-rise">
          {pairs.map(([a, b]) => {
            const n = contrast(c(a), c(b));
            const ok = n >= 4.5;
            return (
              <li key={a + b} style={{ background: c(b), color: c(a) }} className={ok ? "" : "is-no"}>
                <b>{THEMES[on].name}</b>
                <span style={{ color: light(c(b)) ? "#161616" : "#fff" }}>{ok ? "✓ קריא" : "✗ לא קריא"}</span>
              </li>
            );
          })}
        </ul>
      </section>

      {/* ---------- 3. הפונטים ---------- */}
      <section id="ds-type" className="ds-l is-theme" data-layer={3}>
        <Head n={3} />
        <div className="ds-word ds-rise">
          <p>
            {FONT.names[0]} <span>{WORDS.typeNote}</span>
          </p>
          <div contentEditable suppressContentEditableWarning spellCheck={false} role="textbox" aria-label="לנסות את פונט הכותרות" onPaste={(e) => (e.preventDefault(), document.execCommand("insertText", false, e.clipboardData.getData("text/plain").slice(0, 30)))}>
            {WORDS.type}
          </div>
        </div>
        <div className="ds-fonts">
          {[0, 1].map((i) => (
            <div key={i} className="ds-rise" style={{ fontFamily: i ? FONT.text : FONT.title }}>
              <h3>{FONT.names[i]}</h3>
              <p className="ds-fonts__a">אבגדהוזחטיכלמנסעפצקרשת</p>
              <p className="ds-fonts__n">0123456789 ₪ ?!</p>
              <p>{i ? "כל הטקסטים, הכפתורים והתוויות." : "כותרות, שמות ומספרים גדולים."}</p>
            </div>
          ))}
        </div>
        <ul className="ds-scale">
          {SCALE.map((s) => (
            <li key={s.name} className="ds-rise">
              <span>
                <b>{s.name}</b>
                {s.use}
              </span>
              <p style={{ fontSize: s.size, fontFamily: s.title ? FONT.title : FONT.text, fontWeight: s.bold ? 700 : 400 }}>{s.sample}</p>
              <code dir="ltr">{s.spec}</code>
            </li>
          ))}
        </ul>
      </section>

      {/* ---------- 4. האייקונים ---------- */}
      <section id="ds-icons" className="ds-l is-ink" data-layer={4}>
        <Head n={4} />
        {many && <ul className="ds-means">
          {THEMES.map((t, i) => (
            <li key={t.id} className={`ds-rise${i === on ? " is-on" : ""}`}>
              <button type="button" onClick={() => pick(i)}>
                <Sign id={t.sign} />
                <b>{t.name}</b>
              </button>
            </li>
          ))}
        </ul>}
        <ul className="ds-icons ds-rise">
          {ICONS.map((x) => (
            <li key={x.name}>
              <svg viewBox="0 0 24 24" aria-hidden>
                <path d={x.d} />
              </svg>
              <span>{x.name}</span>
            </li>
          ))}
        </ul>
      </section>

      {/* ---------- 5. התמונות ---------- */}
      <section id="ds-photos" className="ds-l is-paper" data-layer={5}>
        <Head n={5} />
        <div className="ds-photos">
          {PHOTOS.parts.length > 0 && <button type="button" className={`ds-boom ds-rise${split ? " is-split" : ""}`} onClick={() => setSplit(!split)} aria-pressed={split} aria-label={split ? "להרכיב" : "לפרק"}>
            {PHOTOS.parts.map((x, i) => (
              // eslint-disable-next-line @next/next/no-img-element
              <img key={x.src} src={x.src} alt="" loading="lazy" style={{ width: `${x.w}%`, "--i": i } as Vars} />
            ))}
            <span>{PHOTOS.partsNote}</span>
          </button>}
          {!PHOTOS.parts.length && !PHOTOS.shots.length && !PHOTOS.all.length && <p className="ds-wait">כאן נכנסות התמונות של האתר.</p>}
          {PHOTOS.shots.map((x) => (
            <figure key={x.src} className={`ds-rise${"wide" in x && x.wide ? " is-wide" : ""}`}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={x.src} alt="" loading="lazy" />
              <figcaption>{x.note}</figcaption>
            </figure>
          ))}
        </div>
        {PHOTOS.all.length > 0 && <div className="ds-all ds-rise">
          <p>{PHOTOS.allNote}</p>
          <div>
            {PHOTOS.all.map((x) => (
              // eslint-disable-next-line @next/next/no-img-element
              <img key={x} src={x} alt="" loading="lazy" />
            ))}
          </div>
        </div>}
      </section>

      {/* ---------- 6. הרכיבים ---------- */}
      <section id="ds-parts" className="ds-l is-theme" data-layer={6}>
        <Head n={6} />
        <div className="ds-parts">
          <article className="ds-prod ds-rise">
            <Pic key={theme.id} t={theme} />
            <h3>{theme.product}</h3>
            <p>{theme.line}</p>
            <div>
              {prices[theme.name] ? <b>החל מ-{shekel(prices[theme.name])}</b> : <b>{theme.name}</b>}
              <button type="button" className="ds-btn" onClick={() => say(`${theme.product} בדרך להזמנה`)}>
                להזמין
              </button>
            </div>
          </article>
          <div className="ds-form ds-rise">
            <p className="ds-cap">כפתורים</p>
            <div className="ds-row">
              <button type="button" className="ds-btn">
                {ORDER.button}
              </button>
              <button type="button" className="ds-btn is-line">
                {ORDER.second}
              </button>
            </div>
            <p className="ds-cap">{ORDER.sizesLabel}</p>
            <div className="ds-row" role="radiogroup" aria-label={ORDER.sizesLabel}>
              {ORDER.sizes.map((s, i) => (
                <button key={s.name} type="button" role="radio" aria-checked={i === size} className="ds-chip" onClick={() => setSize(i)}>
                  {s.name}
                </button>
              ))}
            </div>
            {ORDER.extras.length > 0 && <p className="ds-cap">{ORDER.extrasLabel}</p>}
            <div className="ds-row">
              {ORDER.extras.map((x) => (
                <button key={x} type="button" aria-pressed={extras.includes(x)} className="ds-chip" onClick={() => setExtras(extras.includes(x) ? extras.filter((y) => y !== x) : [...extras, x])}>
                  {x}
                </button>
              ))}
            </div>
            <label className="ds-cap">
              {ORDER.field}
              <input className="ds-input" value={who} maxLength={20} onChange={(e) => setWho(e.target.value)} />
            </label>
          </div>
          <div className="ds-bill ds-rise" aria-live="polite">
            <Lockup id={theme.sign} />
            <p>
              הזמנה לדוגמה{who && ` · ${who}`}
            </p>
            <dl>
              <div>
                <dt>{theme.product}</dt>
                <dd>{theme.name}</dd>
              </div>
              <div>
                <dt>{ORDER.sizes[size].add}</dt>
                <dd>{ORDER.sizes[size].name}</dd>
              </div>
              {extras.map((x) => (
                <div key={x}>
                  <dt>{x}</dt>
                  <dd>+</dd>
                </div>
              ))}
            </dl>
            {total > 0 && <p className="ds-bill__t">
              <span>החל מ-</span>
              <b key={total}>{shekel(total)}</b>
            </p>}
            <em>{ORDER.thanks}</em>
          </div>
        </div>
      </section>

      {/* ---------- 7. החוקים ---------- */}
      <section id="ds-rules" className="ds-l is-card" data-layer={7}>
        <Head n={7} />
        <div className="ds-rules">
          <div className="ds-box is-accent ds-rise">
            <h3>פינות</h3>
            <ul className="ds-corners">
              {SHAPES.corners.map((x) => (
                <li key={x.name}>
                  <i style={{ borderRadius: x.radius }} />
                  <b>{x.name}</b>
                  <span>{x.use}</span>
                </li>
              ))}
            </ul>
            <p>{SHAPES.cornersNote}</p>
          </div>
          <div className="ds-box is-paper ds-rise">
            <h3>רווחים</h3>
            <ul className="ds-spaces">
              {SHAPES.spaces.map((x) => (
                <li key={x.name}>
                  <span>{x.name}</span>
                  <i style={{ width: `${(x.px / SHAPES.spaces.at(-1)!.px) * 100}%` }} />
                  <code>{x.px}</code>
                </li>
              ))}
            </ul>
          </div>
          <div className="ds-box is-paper is-wide ds-rise">
            <h3>מצבים</h3>
            <div className="ds-states">
              {["רגיל", "ריחוף", "לחיצה", "פוקוס", "לא זמין"].map((s, i) => (
                <div key={s}>
                  <span className={`ds-btn is-s${i}`}>{ORDER.button}</span>
                  <small>{s}</small>
                </div>
              ))}
            </div>
            <div className="ds-states">
              {["רגיל", "בהקלדה", "שגיאה", "לא זמין"].map((s, i) => (
                <div key={s}>
                  <span className={`ds-input is-s${i}`}>{i === 1 ? ORDER.sample : ORDER.field}</span>
                  <small>{i === 2 ? ORDER.error : s}</small>
                </div>
              ))}
            </div>
          </div>
          <div className="ds-box is-theme ds-rise">
            <h3>תנועה</h3>
            <ul className="ds-motion" key={run}>
              {SHAPES.motion.map((x) => (
                <li key={x.name}>
                  <button type="button" onClick={() => setRun(run + 1)} aria-label={`להפעיל: ${x.name}`}>
                    <i className={run ? "is-run" : ""} style={{ animationTimingFunction: x.ease, animationDuration: `${x.ms}ms` }} />
                  </button>
                  <b>{x.name}</b>
                  <span>{x.use}</span>
                  <code dir="ltr">{x.spec}</code>
                </li>
              ))}
            </ul>
            <p>{SHAPES.motionNote}</p>
          </div>
          <div className="ds-box is-ink ds-rise">
            <h3>בטלפון</h3>
            <ol className="ds-phone">
              {SHAPES.phone.map((x) => (
                <li key={x}>{x}</li>
              ))}
            </ol>
          </div>
          <div className="ds-box is-ink is-wide ds-rise">
            <div className="ds-code__h">
              <h3>הכל בקוד אחד</h3>
              <button type="button" className="ds-btn" onClick={() => copy(code, "הועתק. מדביקים לקלוד, והוא בונה לפי זה")}>
                להעתיק לקלוד
              </button>
            </div>
            <pre dir="ltr" tabIndex={0}>
              {code}
            </pre>
          </div>
        </div>
      </section>

      {/* ---------- 8. הקול ---------- */}
      <section id="ds-voice" className="ds-l is-accent" data-layer={8}>
        <Head n={8} />
        <ul className="ds-voice">
          {VOICE.map((v) => (
            <li key={v.yes} className="ds-rise">
              <b>{v.yes}</b>
              <s>{v.no}</s>
            </li>
          ))}
        </ul>
        <div className="ds-laws">
          <h3 className="ds-h3">הכללים שקלוד קורא</h3>
          <p>לפני כל עמוד שהוא בונה. לוחצים ומשנים.</p>
          <div>
            {rules.map((r) => (
              <label key={r.id} className="ds-rise">
                <b>{r.label}</b>
                <small>{r.hint}</small>
                <textarea rows={6} maxLength={1500} defaultValue={r.value} onBlur={(e) => saveRule(r, e.target.value)} />
              </label>
            ))}
          </div>
        </div>
      </section>

      {/* ---------- 9. הסדרה ---------- */}
      <section id="ds-series" className="ds-l is-ink" data-layer={9}>
        <Head n={9}>
          <span className="ds-fake">הדמיה</span>
        </Head>
        <div className="ds-ig ds-rise">
          <header>
            <span style={{ background: theme.ground }}>
              <Sign id={theme.sign} />
            </span>
            <p>
              <b dir="ltr">{HANDLE.name}</b>
              {HANDLE.line}
            </p>
          </header>
          <div className="ds-posts">
            {SERIES.map((p, i) => {
              const bg = p.bg ? c(p.bg) : undefined;
              return (
                <article key={i} className={`is-${p.kind}${bg && !light(bg) ? " is-dark" : ""}`} style={{ background: bg }}>
                  {p.kind === "product" && (
                    <>
                      <b>{theme.name}</b>
                      <Pic t={theme} />
                      {prices[theme.name] && <span className="ds-tag">החל מ-{shekel(prices[theme.name])}</span>}
                    </>
                  )}
                  {(p.kind === "photo" || p.kind === "cut") && (
                    <>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={p.image} alt="" loading="lazy" />
                      {p.big && <b>{p.big}</b>}
                      {p.small && <span>{p.small}</span>}
                    </>
                  )}
                  {p.kind === "word" && (
                    <>
                      <b>{p.big}</b>
                      <Sign id={theme.sign} />
                    </>
                  )}
                  {p.kind === "list" && (
                    <>
                      <b>{p.big}</b>
                      <ul>
                        {THEMES.map((t) => (
                          <li key={t.id}>
                            {t.name} {prices[t.name] && <span>{prices[t.name].toLocaleString("he-IL")}</span>}
                          </li>
                        ))}
                      </ul>
                    </>
                  )}
                </article>
              );
            })}
          </div>
        </div>
        <div className={`ds-print${DS.stamp ? "" : " is-two"}`}>
          <div className="ds-story ds-rise" style={{ background: theme.ground }}>
            <b>{theme.product}.</b>
            <Pic key={theme.id} t={theme} />
            <Lockup id={theme.sign} />
          </div>
          <div className="ds-cards ds-rise">
            <div className="ds-bc is-front">
              <Sign id={THEMES[0].sign} />
            </div>
            <div className="ds-bc is-back">
              <Lockup id={THEMES[0].sign} />
              <p>{HANDLE.line}</p>
            </div>
          </div>
          {DS.stamp && <div className="ds-seal ds-rise">
            <Stamp id={theme.sign} />
            <p>{DS.seal}</p>
          </div>}
        </div>
      </section>

      {/* ---------- סוף ---------- */}
      <section className="ds-bye" data-layer={10}>
        <h2>{DS.bye}</h2>
        <Pic key={theme.id} t={theme} />
        <div className="ds-ask">
          <b>לבקש מקלוד עמוד חדש</b>
          <p>{PROMPT}</p>
          <button type="button" className="ds-btn" onClick={() => copy(PROMPT, "הועתק. מדביקים בשיחה עם קלוד")}>
            להעתיק
          </button>
        </div>
        <small>{DS.footer}</small>
      </section>

      <div className="ds-toast" aria-live="polite">
        {toast && (
          <p>
            {toast.text}
            {toast.undo && (
              <button
                type="button"
                onClick={() => {
                  setToast(null);
                  toast.undo!();
                }}
              >
                ביטול
              </button>
            )}
          </p>
        )}
      </div>
    </div>
  );
}
