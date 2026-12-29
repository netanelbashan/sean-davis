"use client";
/* הצד הימני: מה אפשר להוסיף, וההגדרות של מה שנבחר. בלי בחירה - ההגדרות של העמוד */
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { deletePage, duplicatePage } from "@/panel/actions";
import { savePageMeta, type PageInfo, type PageLink } from "@/panel/live";
import { Icon } from "@/panel/ui/icons";
import PagePanel from "@/panel/edit/PagePanel";
import { COL_STYLE, ELEMENTS, EL_STYLE, HOME_ID, HOME_ZONES, PRESETS, SEC_STYLE, type FieldSpec, type StyleSpec } from "@/panel/lib/blocks";
import { SECTION, locate, patch, relayer, setWidth, setWidths, type Block, type Col, type El, type Spot } from "@/panel/lib/build";
import { leaveToast } from "@/panel/lib/place";
import { SCREEN, nameOf, nodeAt, useBuild, valueAt, type Build } from "./store";
import { Image, Images, Late, Look, Rows, Screens, Text, Toggle, linkList, type Lists } from "./Fields";
import { press, type Ctx } from "./drag";

export type PageMeta = { id: number; title: string; slug: string; description: string } | null;
type Props = { b: Build; ctx: Ctx; meta: PageMeta; onMeta: (part: Partial<NonNullable<PageMeta>>) => void; info: PageInfo | null; pages: PageLink[] | null; lists: Lists; onPublish: () => void; onInfo: () => void };

/** עוד מילים שמחפשים, מעבר לשם ולהסבר */
const WORDS: Record<string, string> = {
  heading: "טייטל",
  text: "פסקה תיאור",
  rich: "מאמר טקסט ארוך",
  button: "לינק קישור וואטסאפ",
  image: "צילום פוטו",
  gallery: "תמונות אלבום גלריית צילומים",
  video: "וידאו יוטיוב סרט",
  quote: "המלצה המלצות לקוחות עדות ביקורת",
  list: "רשימה יתרונות נקודות",
  steps: "תהליך איך זה עובד",
  faq: "שאלה תשובה אקורדיון",
  numbers: "נתונים סטטיסטיקה",
  divider: "הפרדה",
  space: "מרווח",
  textImage: "שני טורים",
  imageText: "שני טורים",
  cards: "שלושה טורים קוביות יתרונות",
  cta: "קריאה לפעולה צור קשר טופס",
};

export default function Panel(props: Props) {
  const { b } = props;
  const tab = useBuild(b, (s) => s.tab);
  const built = props.meta !== null;
  return (
    <aside className="bd-panel" aria-label="אלמנטים והגדרות">
      {built && (
        <div className="bd-tabs" role="tablist">
          {(
            [
              ["add", "להוסיף", "plus"],
              ["set", "הגדרות", "sliders"],
            ] as const
          ).map(([k, n, i]) => (
            <button key={k} type="button" role="tab" aria-selected={tab === k} onClick={() => b.set({ tab: k })}>
              <Icon name={i} size={15} /> {n}
            </button>
          ))}
        </div>
      )}
      {built && tab === "add" ? <Add {...props} /> : <Settings {...props} />}
    </aside>
  );
}

/* ---------- להוסיף ---------- */

const LAYOUTS = [[12], [6, 6], [7, 5], [5, 7], [4, 4, 4], [3, 6, 3], [3, 3, 3, 3], [8, 4]];

/** ציור קטן של אזור, מתוך העץ שלו. ככה כל אזור מוכן נראה כמו מה שהוא */
function Wire({ sec }: { sec: Block }) {
  const bg = sec.style?.photo ? "#5c5856" : ({ card: "var(--p-card)", soft: "var(--p-soft)", tint: "var(--p-tint)", brand: "var(--p-brand)", dark: "var(--p-dark)" }[sec.style?.bg ?? ""] ?? "var(--p-paper)");
  const dark = !!sec.style?.photo || ["dark", "brand"].includes(sec.style?.bg ?? "");
  const one = (e: El) => {
    const c = e.style?.align === "c" ? "center" : undefined;
    if (e.type === "heading") return <i key={e.id} className="w-h" style={{ width: e.data.size === "s" ? "60%" : "74%", height: e.data.size === "xl" ? 9 : e.data.size === "s" ? 4 : 6, alignSelf: c }} />;
    if (["image", "video"].includes(e.type)) return <i key={e.id} className="w-i" style={{ aspectRatio: sec.cols.length > 2 ? "1" : e.type === "video" ? "16/8" : "4/4", borderRadius: e.data.shape === "arch" ? "20px 20px 3px 3px" : 3 }} />;
    if (e.type === "button") return <i key={e.id} className="w-b" style={{ alignSelf: c }} />;
    if (["gallery", "items"].includes(e.type)) return <span key={e.id} className="w-g">{[0, 1, 2].map((i) => <i key={i} className="w-i" />)}</span>;
    if (e.type === "steps" || e.type === "numbers") return <span key={e.id} className="w-g">{[0, 1, 2].map((i) => <span key={i}><b>{e.type === "steps" ? i + 1 : "10"}</b><i className="w-t" /></span>)}</span>;
    if (e.type === "faq" || e.type === "list") return <span key={e.id} className="w-l">{[0, 1, 2].map((i) => <i key={i} className="w-t" />)}</span>;
    if (e.type === "quote") return <span key={e.id} className="w-q"><i className="w-h" /><i className="w-h" style={{ width: "50%" }} /></span>;
    if (e.type === "rich") return <span key={e.id} className="w-l">{[90, 100, 96, 100, 60].map((w, i) => <i key={i} className="w-t" style={{ width: `${w}%` }} />)}</span>;
    return <i key={e.id} className="w-t" style={{ width: e.type === "eyebrow" ? "26%" : "66%", alignSelf: c }} />;
  };
  return (
    <span className={`bd-wire${dark ? " is-dark" : ""}`} style={{ background: bg }} aria-hidden>
      {sec.cols.map((c) => (
        <span key={c.id} className={c.style?.card ? "is-card" : ""} style={{ width: `calc(${(c.w / 12) * 100}% - 6px)` }}>
          {c.els.map(one)}
        </span>
      ))}
    </span>
  );
}

function Add({ b, ctx }: Props) {
  const tab = useBuild(b, (s) => s.addTab);
  const at = useBuild(b, (s) => s.at);
  const [q, setQ] = useState("");
  const made = useMemo(() => Object.entries(PRESETS).map(([k, p]) => ({ k, ...p, sec: p.make() })), []);
  const find = q.trim();
  const els = Object.entries(ELEMENTS).filter(([k, e]) => !find || `${e.name} ${e.hint} ${WORDS[k] ?? ""}`.includes(find));
  const secs = made.filter((p) => !find || `${p.name} ${p.group} ${WORDS[p.k] ?? ""}`.includes(find));
  const groups = (list: { group: string }[]) => [...new Set(list.map((x) => x.group))];
  const elGrid = (list: typeof els) => (
    <div className="bd-els">
      {list.map(([k, e]) => (
        <button key={k} type="button" title={`${e.hint}. גוררים לעמוד, או לוחצים`} onPointerDown={(ev) => press(b, ctx, { t: "el", type: k }, ev, false, (d) => !d && b.add({ t: "el", type: k }))} onClick={(ev) => !ev.detail && b.add({ t: "el", type: k })}>
          <Icon name={e.icon} size={21} />
          {e.name}
        </button>
      ))}
    </div>
  );
  const secGrid = (list: typeof secs) => (
    <div className="bd-secs">
      {list.map((p) => (
        <button key={p.k} type="button" title="גוררים לעמוד, או לוחצים" onPointerDown={(ev) => press(b, ctx, { t: "sec", key: p.k }, ev, false, (d) => !d && b.add({ t: "sec", key: p.k }))} onClick={(ev) => !ev.detail && b.add({ t: "sec", key: p.k })}>
          <Wire sec={p.sec} />
          {p.name}
        </button>
      ))}
    </div>
  );
  return (
    <div className="bd-scroll">
      <div className="bd-search">
        <Icon name="search" size={15} />
        <input type="search" placeholder="חיפוש" aria-label="חיפוש אלמנט או אזור" value={q} onChange={(e) => setQ(e.target.value)} />
      </div>
      {at !== null && (
        <p className="bd-here">
          בוחרים מה ייכנס במקום שסימנתם
          <button type="button" onClick={() => b.set({ at: null })}>
            ביטול
          </button>
        </p>
      )}
      {find ? (
        <>
          {elGrid(els)}
          {secGrid(secs)}
          {!els.length && !secs.length && <p className="bd-muted">לא מצאנו. נסו &quot;תמונה&quot; או &quot;כפתור&quot;</p>}
        </>
      ) : (
        <>
          <div className="bd-seg bd-seg--big" role="radiogroup" aria-label="מה להוסיף">
            <button type="button" role="radio" aria-checked={tab === "els"} onClick={() => b.set({ addTab: "els" })}>
              אלמנטים
            </button>
            <button type="button" role="radio" aria-checked={tab === "secs"} onClick={() => b.set({ addTab: "secs" })}>
              אזורים מוכנים
            </button>
          </div>
          {tab === "els" ? (
            groups(els.map(([, e]) => e)).map((g) => (
              <section key={g}>
                <h3>{g}</h3>
                {elGrid(els.filter(([, e]) => e.group === g))}
              </section>
            ))
          ) : (
            <>
              <section>
                <h3>אזור ריק</h3>
                <div className="bd-lays">
                  {LAYOUTS.map((w) => (
                    <button key={w.join()} type="button" aria-label={`אזור ריק, ${w.length === 1 ? "טור אחד" : `${w.length} טורים`}`} onPointerDown={(ev) => press(b, ctx, { t: "blank", widths: w }, ev, false, (d) => !d && b.add({ t: "blank", widths: w }))} onClick={(ev) => !ev.detail && b.add({ t: "blank", widths: w })}>
                      {w.map((x, i) => (
                        <i key={i} style={{ flex: x }} />
                      ))}
                    </button>
                  ))}
                </div>
              </section>
              {groups(secs).map((g) => (
                <section key={g}>
                  <h3>{g}</h3>
                  {secGrid(secs.filter((p) => p.group === g))}
                </section>
              ))}
            </>
          )}
        </>
      )}
    </div>
  );
}

/* ---------- ההגדרות של מה שנבחר ---------- */

type Tab = "content" | "look" | "more";
const TABS: [Tab, string][] = [
  ["content", "תוכן"],
  ["look", "עיצוב"],
  ["more", "מתקדם"],
];

function Settings(props: Props) {
  const { b } = props;
  const sel = useBuild(b, (s) => s.sel);
  const blocks = useBuild(b, (s) => s.blocks);
  const device = useBuild(b, (s) => s.device);
  const scope = useBuild(b, (s) => s.scope);
  const [tab, setTab] = useState<Tab>("content");
  const p = locate(blocks, sel);
  if (!p) return <PageSettings {...props} />;
  const node = nodeAt(p);
  const fixed = p.k === "sec" && p.sec.type !== SECTION;
  // לטור, לקו ולרווח אין תוכן משלהם, רק עיצוב
  const bare = p.k === "col" || (p.k === "el" && !Object.values(ELEMENTS[p.el.type]?.fields ?? {}).some((f) => !f.look));
  const now: Tab = bare && tab === "content" ? "look" : tab;
  const { name, icon } = nameOf(p);
  const crumbs = [
    { id: null as string | null, n: "העמוד" },
    ...(p.k !== "sec" ? [{ id: p.sec.id, n: nameOf({ k: "sec", s: p.s, sec: p.sec }).name }] : []),
    ...(p.k === "el" && p.sec.cols.length > 1 ? [{ id: p.col.id, n: `טור ${p.c + 1}` }] : []),
  ];
  return (
    <div className="bd-scroll" key={sel}>
      <nav className="bd-crumbs" aria-label="איפה זה בעמוד">
        {crumbs.map((c) => (
          <button key={c.id ?? "page"} type="button" onClick={() => b.select(c.id)}>
            {c.n}
          </button>
        ))}
      </nav>
      <h2 className="bd-h">
        <Icon name={icon} size={19} />
        {name}
      </h2>
      {fixed ? (
        <FixedZone {...props} p={p} />
      ) : (
        <>
          <div className="bd-sub" role="tablist">
            {TABS.filter(([k]) => !bare || k !== "content").map(([k, n]) => (
              <button key={k} type="button" role="tab" aria-selected={now === k} onClick={() => setTab(k)}>
                {n}
              </button>
            ))}
          </div>
          {now === "look" && device !== "desk" && (
            <div className="bd-scope">
              <Icon name={device === "tab" ? "tablet" : "mobile"} size={16} />
              <span>שינויי עיצוב נשמרים</span>
              <div className="bd-seg" role="radiogroup" aria-label="לאן נשמרים שינויי העיצוב">
                <button type="button" role="radio" aria-checked={scope === "one"} onClick={() => b.set({ scope: "one" })}>
                  רק ב{SCREEN[device]}
                </button>
                <button type="button" role="radio" aria-checked={scope === "all"} onClick={() => b.set({ scope: "all" })}>
                  בכל המסכים
                </button>
              </div>
            </div>
          )}
          {now === "content" && device !== "desk" && <p className="bd-note">הטקסטים והתמונות זהים בכל המסכים. גודל, רווחים וסדר אפשר לשנות רק ב{SCREEN[device]}, בלשונית עיצוב.</p>}
          {p.k === "el" && <ElSettings key={now} {...props} p={p} tab={now} />}
          {p.k === "sec" && <SecSettings {...props} p={p} tab={now} />}
          {p.k === "col" && <ColSettings {...props} p={p} tab={now} />}
          {now === "more" && (
            <>
              <Screens b={b} p={p} />
              {(node.tab || node.mob) && (
                <button
                  type="button"
                  className="bd-btn bd-btn--ghost"
                  onClick={() => {
                    const clear = <T extends object>(n: T) => ({ ...n, tab: undefined, mob: undefined });
                    b.apply(patch(b.get().blocks, node.id, { sec: clear, col: clear, el: clear }));
                  }}
                >
                  לאפס את ההבדלים בטאבלט ובנייד
                </button>
              )}
            </>
          )}
        </>
      )}
    </div>
  );
}

const when = (s: StyleSpec, style: Record<string, string> | undefined) => !s.when || (s.when[1] === "*" ? !!style?.[s.when[0]] : style?.[s.when[0]] === s.when[1]);

function Styles({ b, p, specs, tab }: { b: Build; p: Spot; specs: Record<string, StyleSpec>; tab: Tab }) {
  const node = nodeAt(p);
  return Object.entries(specs)
    .filter(([, s]) => s.tab === tab && s.kind !== "screens" && when(s, node.style))
    .map(([k, s]) => {
      if (s.kind === "toggle") return <Toggle key={k} label={s.label} hint={s.hint} on={node.style?.[k] === "1"} onChange={(v) => b.look(node.id, k, v ? "1" : "", { all: true })} />;
      if (s.kind === "image") return <Image key={k} b={b} label={s.label} value={node.style?.[k] ?? ""} onChange={(v) => b.look(node.id, k, v, { all: true })} />;
      if (s.kind === "anchor")
        return (
          <Late
            key={k}
            label={s.label}
            hint={s.hint}
            ltr
            max={30}
            placeholder="gallery"
            value={node.style?.[k] ?? ""}
            onSave={(v) => {
              const a = v.trim().toLowerCase().replace(/^#/, "").replace(/[^a-z0-9-]+/g, "-");
              if (a && !/^[a-z]/.test(a)) return b.toast({ text: "השם באנגלית, ומתחיל באות", tone: "error" }), false;
              b.look(node.id, k, a, { all: true });
              return true;
            }}
          />
        );
      return <Look key={k} b={b} p={p} k={k} spec={s} />;
    });
}

function ElSettings({ b, p, tab, pages, lists }: Props & { p: Extract<Spot, { k: "el" }>; tab: Tab }) {
  const spec = ELEMENTS[p.el.type];
  const blocks = useBuild(b, (s) => s.blocks);
  const id = p.el.id;
  const set = (k: string, v: unknown, merge?: string) => b.setField(id, { field: k }, v, merge);
  const field = (k: string, f: FieldSpec) => {
    const v = p.el.data[k];
    const str = typeof v === "string" ? v : "";
    switch (f.kind) {
      case "text":
      case "multi":
        return <Text key={k} label={f.label} hint={f.hint} multi={f.kind === "multi"} max={f.max} value={str} onChange={(x) => set(k, x, `${id}:${k}`)} />;
      case "image":
        return <Image key={k} b={b} label={f.label} value={str} onChange={(x) => void set(k, x)} />;
      case "images":
        return <Images key={k} b={b} label={f.label} value={Array.isArray(v) ? (v as string[]) : []} onChange={(x) => void set(k, x)} />;
      case "rows":
        return <Rows key={k} spec={f} value={Array.isArray(v) ? (v as Record<string, string>[]) : []} onChange={(x, m) => void set(k, x, m && `${id}:${k}:${m}`)} />;
      case "link":
        return <Late key={k} label={f.label} value={str} ltr placeholder="לבחור מהרשימה או להדביק" list={linkList(pages, blocks.flatMap((x) => (x.style?.anchor ? [x.style.anchor] : [])))} onSave={(x) => set(k, x)} />;
      case "video":
        return <Late key={k} label={f.label} hint={f.hint} value={str} ltr placeholder="https://youtu.be/..." onSave={(x) => set(k, x)} />;
      case "toggle":
        return <Toggle key={k} label={f.label} on={v === true} onChange={(x) => void set(k, x)} />;
      case "type":
        return (
          <div key={k} className="bd-f">
            <span className="bd-f__l">{f.label}</span>
            <div className="bd-chips" role="radiogroup" aria-label={f.label}>
              {lists.map((l) => (
                <button key={l.slug} type="button" role="radio" aria-checked={l.slug === str} onClick={() => set(k, l.slug)}>
                  {l.name}
                </button>
              ))}
            </div>
          </div>
        );
      case "rich":
        return (
          <p key={k} className="bd-note">
            לוחצים על הטקסט בעמוד וכותבים. נפתח סרגל עם כותרות, רשימות, קישורים ותמונות.
          </p>
        );
      case "choice":
        return <Look key={k} b={b} p={p} k={k} spec={{ ...f, kind: "choice" }} />;
    }
  };
  if (tab === "content") {
    const list = Object.entries(spec.fields).filter(([, f]) => !f.look);
    return <>{list.map(([k, f]) => field(k, f))}</>;
  }
  const allowed = Object.fromEntries(Object.entries(EL_STYLE).filter(([k]) => k === "join" || spec.style.includes(k)));
  return (
    <>
      {tab === "look" && Object.entries(spec.fields).filter(([, f]) => f.look).map(([k, f]) => field(k, f))}
      <Styles b={b} p={p} specs={allowed} tab={tab} />
    </>
  );
}

function SecSettings({ b, p, tab }: Props & { p: Extract<Spot, { k: "sec" }>; tab: Tab }) {
  const device = useBuild(b, (s) => s.device);
  const scope = useBuild(b, (s) => s.scope);
  const { sec } = p;
  const now = sec.cols.map((c) => Number(valueAt(c, "w", device).value)).join();
  const layouts = LAYOUTS.some((w) => w.join() === now) || device !== "desk" ? LAYOUTS : [...LAYOUTS, sec.cols.map((c) => c.w)];
  // במסך קטן לא מוסיפים טורים, רק קובעים איך אלה שיש יושבים
  const small = device !== "desk" && scope === "one" && sec.cols.length > 1;
  const setAll = (fn: (c: Col) => string | null) => b.apply(sec.cols.reduce((m, c) => patch(m, c.id, { col: (x) => relayer(x, device as "tab" | "mob", "w", fn(x)) }), b.get().blocks));
  const base = sec.cols.map((c) => c.w).join();
  if (tab === "content")
    return (
      <>
        <Text label="שם האזור" hint="רק בעורך" max={40} value={sec.name ?? ""} placeholder="אזור" onChange={(v) => b.apply(patch(b.get().blocks, sec.id, { sec: (x) => ({ ...x, name: v }) }), { merge: `name:${sec.id}` })} />
        <div className="bd-f">
          <span className="bd-f__l">מבנה הטורים</span>
          <div className="bd-lays">
            {(device === "desk" ? layouts : LAYOUTS).map((w) => (
              <button key={w.join()} type="button" aria-pressed={base === w.join()} aria-label={w.map((x) => `${Math.round((x / 12) * 100)}%`).join(", ")} onClick={() => b.apply(setWidths(b.get().blocks, sec.id, w))}>
                {w.map((x, i) => (
                  <i key={i} style={{ flex: x }} />
                ))}
              </button>
            ))}
          </div>
          <small className="bd-hint">{device === "desk" ? "אפשר גם לגרור את הקו שבין הטורים, ישר על העמוד." : `המבנה משותף לכל המסכים. איך הטורים יושבים רק ב${SCREEN[device]}? בלשונית "עיצוב".`}</small>
        </div>
        <button type="button" className="bd-btn bd-btn--add" onClick={() => b.set({ tab: "add", addTab: "els" })}>
          <Icon name="plus" size={14} /> להוסיף אלמנט לאזור
        </button>
      </>
    );
  return (
    <>
      {tab === "look" && small && (
        <div className="bd-f">
          <span className="bd-f__l">
            איך הטורים יושבים ב{SCREEN[device]}
            {sec.cols.some((c) => c[device as "tab" | "mob"]?.w) && (
              <span className="bd-f__m">
                <button type="button" className="bd-own" onClick={() => setAll(() => null)}>
                  רק ב{SCREEN[device]} <Icon name="close" size={10} />
                </button>
              </span>
            )}
          </span>
          <div className="bd-seg" role="radiogroup" aria-label="סידור הטורים">
            {(
              [
                ["12", "אחד מתחת לשני", () => "12"],
                ["6", "שניים בשורה", () => "6"],
                ["=", "כמו במחשב", (c: Col) => String(c.w)],
              ] as const
            ).map(([k, n, fn]) => (
              <button key={k} type="button" role="radio" aria-checked={k === "=" ? now === base && !/^(12|6)(,\1)*$/.test(now) : now.split(",").every((x) => x === k)} onClick={() => setAll(fn)}>
                {n}
              </button>
            ))}
          </div>
        </div>
      )}
      <Styles b={b} p={p} specs={SEC_STYLE} tab={tab} />
    </>
  );
}

function ColSettings({ b, p, tab }: Props & { p: Extract<Spot, { k: "col" }>; tab: Tab }) {
  const device = useBuild(b, (s) => s.device);
  const w = Number(valueAt(p.col, "w", device).value);
  return (
    <>
      {tab === "look" && p.sec.cols.length > 1 && (
        <div className="bd-f">
          <span className="bd-f__l">
            רוחב
            {device !== "desk" && p.col[device]?.w && (
              <span className="bd-f__m">
                <button type="button" className="bd-own" onClick={() => b.look(p.col.id, "w", null)}>
                  רק ב{SCREEN[device]} <Icon name="close" size={10} />
                </button>
              </span>
            )}
          </span>
          <div className="bd-num">
            <input type="range" min={2} max={12} value={w} aria-label="רוחב הטור" onChange={(e) => {
                const v = e.target.value;
                const o = { merge: `w:${p.col.id}` };
                if (device === "desk") b.apply(patch(b.get().blocks, p.sec.id, { sec: (x) => ({ ...x, cols: setWidth(x.cols, p.col.id, Number(v)) }) }), o);
                else b.look(p.col.id, "w", v, o);
              }} />
            <b>{Math.round((w / 12) * 100)}%</b>
          </div>
        </div>
      )}
      <Styles b={b} p={p} specs={COL_STYLE} tab={tab} />
    </>
  );
}

/* ---------- אזור שעוצב במיוחד לאתר: הטקסטים והתמונות שלו נערכים על העמוד ---------- */

type Found = { k: string; label: string; text: string; img?: string };

function FixedZone({ b, ctx, p }: Props & { p: Extract<Spot, { k: "sec" }> }) {
  const [list, setList] = useState<Found[]>([]);
  const id = p.sec.id;
  const ready = useBuild(b, (s) => s.ready);
  useEffect(() => {
    const read = () => {
      const root = ctx.frame.current?.contentDocument?.querySelector(`[data-n="${id}"]`);
      const seen = new Set<string>();
      setList(
        [...(root?.querySelectorAll<HTMLElement>("[data-k]") ?? [])].flatMap((n) => {
          const k = n.dataset.k!;
          if (seen.has(k)) return [];
          seen.add(k);
          const img = n.tagName === "IMG" ? (n.getAttribute("src") ?? "") : undefined;
          return [{ k, label: n.dataset.label ?? "", text: (n.textContent ?? "").trim().slice(0, 60), img }];
        })
      );
    };
    read();
    const t = setInterval(read, 1500);
    return () => clearInterval(t);
  }, [ctx, id, ready]);
  const go = (k: string) => {
    const doc = ctx.frame.current?.contentDocument;
    const n = doc?.querySelector<HTMLElement>(`[data-n="${id}"] [data-k="${k}"]`);
    if (!doc || !n) return;
    n.scrollIntoView({ block: "center", behavior: "smooth" });
    setTimeout(() => n.click(), 350);
  };
  const lists = list.filter((x) => /^item:/.test(x.k)).length > 0;
  return (
    <>
      <p className="bd-note">האזור הזה עוצב במיוחד לאתר. אפשר להזיז אותו, להסתיר אותו, ולשנות בו כל טקסט ותמונה.</p>
      <Toggle label="מופיע באתר" on={!p.sec.hidden} onChange={() => b.hide(id)} />
      <h3 className="bd-h3">מה כתוב כאן</h3>
      <ul className="bd-found">
        {list.slice(0, 60).map((x) => (
          <li key={x.k}>
            <button type="button" onClick={() => go(x.k)}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              {x.img ? <img src={x.img} alt="" /> : <Icon name={x.img === undefined ? "text" : "image"} size={15} />}
              <span>{x.text || x.label || "תמונה"}</span>
            </button>
          </li>
        ))}
        {!list.length && <li className="bd-muted">אין כאן טקסטים לעריכה</li>}
      </ul>
      {lists && <p className="bd-muted">{HOME_ZONES[p.sec.type]} מגיעים מרשימה בפאנל. שם מוסיפים, מוחקים ומסדרים.</p>}
    </>
  );
}

/* ---------- העמוד עצמו ---------- */

function PageSettings({ b, meta: m, onMeta, info, onPublish, onInfo }: Props) {
  const published = useBuild(b, (s) => s.published);
  const [busy, setBusy] = useState(false);
  if (!m)
    return (
      <div className="bd-scroll">
        <h2 className="bd-h">
          <Icon name="doc" size={19} />
          {info?.name ?? "העמוד הזה"}
        </h2>
        <p className="bd-note">{info ? "לוחצים על כל טקסט או תמונה בעמוד ומשנים." : "לעמוד הזה יש מבנה קבוע. לוחצים על כל טקסט או תמונה ומשנים."}</p>
        {info && <PagePanel key={`${info.kind}${info.id}`} info={info} onPublish={onPublish} onChange={onInfo} onError={(text) => b.toast({ text, tone: "error" })} />}
      </div>
    );
  if (m.id === HOME_ID)
    return (
      <div className="bd-scroll">
        <h2 className="bd-h">
          <Icon name="home" size={19} />
          דף הבית
        </h2>
        <p className="bd-note">לוחצים על כל דבר בעמוד כדי לשנות אותו. בין האזורים אפשר להוסיף אזורים חדשים, ומימין בלשונית &quot;להוסיף&quot; יש אלמנטים לגרירה.</p>
        <Link className="bd-btn" href="/admin/texts/home">
          מה גוגל מציג
        </Link>
      </div>
    );
  const save = async (part: Partial<{ title: string; slug: string; description: string }>) => {
    const r = await savePageMeta(m.id, part).catch(() => ({ ok: false as const, error: "אין חיבור" }));
    if (!r.ok) return b.toast({ text: r.error, tone: "error" }), false;
    if (part.slug !== undefined) {
      await b.flush();
      window.location.replace(`/admin/build?to=${encodeURIComponent(r.value)}`);
    }
    onMeta(part);
    return true;
  };
  return (
    <div className="bd-scroll" aria-busy={busy}>
      <h2 className="bd-h">
        <Icon name="doc" size={19} />
        העמוד
      </h2>
      <Toggle label={published ? "מופיע באתר" : "טיוטה, רק אתם רואים"} on={published} onChange={onPublish} />
      <Late label="שם העמוד" max={80} value={m.title} onSave={(title) => save({ title })} />
      <Late label="הכתובת" hint="באנגלית" ltr max={60} value={m.slug} onSave={(v) => save({ slug: v.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") })} />
      <Late label="משפט לגוגל" hint="מופיע מתחת לשם העמוד בחיפוש" max={300} value={m.description} onSave={(description) => save({ description })} />
      <div className="bd-do">
        <button
          type="button"
          className="bd-btn"
          disabled={busy}
          onClick={async () => {
            setBusy(true);
            await b.flush();
            const r = await duplicatePage(m.id);
            setBusy(false);
            b.toast(r.ok ? { text: "נוצר עותק. הוא מחכה ברשימת העמודים כטיוטה" } : { text: r.error, tone: "error" });
          }}
        >
          <Icon name="copy" size={15} /> לשכפל את העמוד
        </button>
        <button
          type="button"
          className="bd-btn bd-btn--del"
          disabled={busy}
          onClick={async () => {
            setBusy(true);
            await b.flush();
            const r = await deletePage(m.id);
            if (!r.ok) return setBusy(false), b.toast({ text: r.error, tone: "error" });
            leaveToast({ text: `"${m.title}" נמחק`, undo: { kind: "page", id: m.id } });
            window.location.href = "/admin/pages";
          }}
        >
          <Icon name="trash" size={15} /> למחוק
        </button>
      </div>
    </div>
  );
}
