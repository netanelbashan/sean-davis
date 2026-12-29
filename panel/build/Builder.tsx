"use client";
/* eslint-disable react-hooks/refs -- ctx מחזיק הפניות לחלון ולשכבות. הן עוברות לילדים, ונקראות רק בלחיצה או בגרירה */
/*
 * העורך: האתר באמצע, מימין מה מוסיפים וההגדרות, משמאל השכבות, ולמעלה המסכים, ביטול ופרסום.
 * כל שינוי נשמר לבד ונכנס להיסטוריה.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import { pageInfo, pageLinks, publishHere, type PageInfo, type PageLink } from "@/panel/live";
import { Icon } from "@/panel/ui/icons";
import History from "@/panel/edit/History";
import ImagePicker from "@/panel/edit/ImagePicker";
import { zonesOf } from "@/panel/lib/zones";
import { HOME_ZONES } from "@/panel/lib/blocks";
import { locate, type Block } from "@/panel/lib/build";
import { panelPlace } from "@/panel/lib/place";
import { isHidden, createBuild, SCREEN, useBuild, type Build, type Device } from "./store";
import type { Ctx } from "./drag";
import type { Lists } from "./Fields";
import { boxOf, nodeOf } from "./frame";
import Canvas from "./Canvas";
import Layers from "./Layers";
import Panel, { type PageMeta } from "./Panel";
import "./build.css";

type Props = { path: string; hash: string; viewing: boolean; name: string; page: { id: number; blocks: Block[]; rev: string; published: boolean; title: string; slug: string; description: string } | null; info: PageInfo | null; lists: Lists };

export default function Builder(props: Props) {
  const [b] = useState(() => createBuild({ pageId: props.page?.id ?? null, blocks: props.page?.blocks ?? [], rev: props.page?.rev ?? "", published: props.page?.published ?? props.info?.published ?? false }));
  const [on, setOn] = useState(false);
  const start = useRef(props.viewing);
  useEffect(() => {
    // החלון של האתר קורא מכאן, ולכן קודם המצב ורק אחר כך החלון
    window.__panelBuild = b.frame;
    if (start.current) b.set({ viewing: true });
    else b.resume();
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setOn(true);
    return () => void delete window.__panelBuild;
  }, [b]);
  return on ? <Shell b={b} {...props} /> : <div className="bd" />;
}

function Shell({ b, path, hash, name, page, info: info0, lists }: Props & { b: Build }) {
  const frame = useRef<HTMLIFrameElement | null>(null);
  const layers = useRef<HTMLElement | null>(null);
  const [ctx] = useState<Ctx>({ frame, layers });
  const viewing = useBuild(b, (s) => s.viewing);
  const pick = useBuild(b, (s) => s.pick);
  const ready = useBuild(b, (s) => s.ready);
  const [pages, setPages] = useState<PageLink[] | null>(null);
  const [info, setInfo] = useState(info0);
  const [meta, setMeta] = useState<PageMeta>(page);
  const [history, setHistory] = useState(false);
  const [side, setSide] = useState(true);
  const [help, setHelp] = useState(false);

  useEffect(() => {
    pageLinks().then(setPages, () => setPages([]));
  }, []);

  /** בוחר חלק וגולל אליו, אם הוא לא על המסך */
  const go = useCallback(
    (id: string) => {
      b.select(id);
      const win = frame.current?.contentWindow;
      const n = nodeOf(win?.document, id);
      if (!win || !n) return;
      const r = boxOf(n);
      if (r.top < 60 || r.top + Math.min(r.height, 300) > win.innerHeight) win.scrollBy({ top: r.top - Math.max(90, (win.innerHeight - r.height) / 2), behavior: "smooth" });
    },
    [b]
  );

  // מחליפים מסך ונשארים באותו מקום בעמוד: על מה שנבחר, או על האזור שהיה מול העיניים
  const swap = useCallback(
    (d: Device) => {
      const win = frame.current?.contentWindow;
      if (!win || d === b.get().device) return;
      const eye = win.innerHeight * 0.4;
      const over = (n: HTMLElement | null) => {
        const r = n && boxOf(n);
        return !!r && r.top < win.innerHeight - 40 && r.top + r.height > 80;
      };
      const mine = nodeOf(win.document, b.get().sel);
      const n = over(mine) ? mine : ([...win.document.querySelectorAll<HTMLElement>('[data-nk="sec"], main > *')].find((x) => boxOf(x).top + boxOf(x).height > eye) ?? null);
      const r = n && boxOf(n);
      const part = r && r.height ? Math.min(1, Math.max(0, (eye - r.top) / r.height)) : 0;
      b.setDevice(d);
      const back = () => {
        const now = n?.isConnected ? boxOf(n) : null;
        if (now) win.scrollBy({ top: now.top + now.height * part - win.innerHeight * 0.4, behavior: "instant" });
      };
      for (const t of [60, 420]) setTimeout(back, t);
    },
    [b]
  );

  // מה שזה עתה נוסף נכנס למסך
  const last = useRef<string | null>(null);
  const sel = useBuild(b, (s) => s.sel);
  useEffect(() => {
    if (sel && sel !== last.current) {
      const t = setTimeout(() => {
        const win = frame.current?.contentWindow;
        const n = nodeOf(win?.document, sel);
        const r = n && boxOf(n);
        // לחצו עליו על העמוד עצמו? הוא כבר מול העיניים
        const under = locate(b.get().blocks, b.get().hov);
        if (!win || !r || (under && [under.sec.id, under.k !== "sec" && under.col.id, under.k === "el" && under.el.id].includes(sel))) return;
        const seen = Math.min(r.top + r.height, win.innerHeight) - Math.max(r.top, 70);
        if (seen < Math.min(r.height, win.innerHeight * 0.45)) win.scrollBy({ top: r.top - Math.max(100, (win.innerHeight - r.height) / 2), behavior: "smooth" });
      }, 80);
      last.current = sel;
      return () => clearTimeout(t);
    }
    last.current = sel;
  }, [sel, b]);

  const keys = useCallback(
    (e: KeyboardEvent) => {
      if (b.get().viewing || b.get().pick) return;
      const cmd = e.ctrlKey || e.metaKey;
      const c = e.code;
      const hit = (fn: () => void) => (e.preventDefault(), fn());
      if (cmd && c === "KeyZ") return hit(e.shiftKey ? b.redo : b.undo);
      if (cmd && c === "KeyY") return hit(b.redo);
      if (cmd && c === "KeyS") return hit(() => void b.flush());
      if (cmd && c === "KeyV") return hit(e.shiftKey ? () => b.pasteStyle() : b.paste);
      if (e.key === "Escape") return hit(() => (b.get().menu ? b.set({ menu: null }) : b.select(parentOf(b))));
      if (!b.get().sel) return;
      if (cmd && c === "KeyC" && !window.getSelection()?.toString()) return hit(() => b.copy());
      if (cmd && c === "KeyD") return hit(() => b.dup());
      if (e.key === "Delete" || e.key === "Backspace") return hit(() => b.del());
      if (e.altKey && e.key === "ArrowUp") return hit(() => b.nudge(-1));
      if (e.altKey && e.key === "ArrowDown") return hit(() => b.nudge(1));
    },
    [b]
  );

  useEffect(() => {
    // מחיקה במקלדת רק מהעמוד ומהשכבות. ליד שדה או כפתור בהגדרות היא כמעט תמיד בטעות
    const near = (e: KeyboardEvent) => (e.key === "Delete" || e.key === "Backspace") && (e.target as HTMLElement).closest?.(".bd-panel, .bd-top");
    const k = (e: KeyboardEvent) => !near(e) && !(e.target as HTMLElement).closest?.("input:not([type=range]):not([type=checkbox]), textarea, dialog, .pnx-history") && keys(e);
    const leave = (e: BeforeUnloadEvent) => {
      if (!b.isDirty()) return;
      b.park();
      b.flush();
      e.preventDefault();
    };
    const back = () => document.visibilityState === "visible" && b.peek();
    window.addEventListener("keydown", k);
    window.addEventListener("beforeunload", leave);
    document.addEventListener("visibilitychange", back);
    window.addEventListener("focus", back);
    return () => {
      window.removeEventListener("keydown", k);
      window.removeEventListener("beforeunload", leave);
      document.removeEventListener("visibilitychange", back);
      window.removeEventListener("focus", back);
    };
  }, [b, keys]);

  // הגיעו מהפאנל בלחיצה על אזור או על שורה בהיסטוריה: מגיעים אליו ובוחרים אותו
  useEffect(() => {
    if (ready !== 1 || !hash) return;
    const t = setTimeout(() => {
      const doc = frame.current?.contentDocument;
      if (!doc) return;
      const zone = hash.match(/^at-(\d+)$/)?.[1];
      const key = hash.match(/^k-(.+)$/)?.[1];
      let n: HTMLElement | null | undefined = zone ? zonesOf(doc)[Number(zone)] : key ? doc.querySelector<HTMLElement>(`[data-k="${key}"]`) : null;
      const el = key?.match(/^page:\d+:([a-z0-9]+)/)?.[1];
      if (!n && el) n = nodeOf(doc, el);
      const id = n?.closest<HTMLElement>("[data-nk]")?.dataset.n;
      if (id) go(id);
      else n?.scrollIntoView({ block: "center" });
    }, 350);
    return () => clearTimeout(t);
  }, [ready, hash, go]);

  /** מה שעוד כותבים על העמוד נכנס לפני שיוצאים */
  const calm = async () => {
    (frame.current?.contentDocument?.activeElement as HTMLElement | null)?.blur?.();
    await new Promise((r) => setTimeout(r, 60));
    return b.flush();
  };

  const publish = async () => {
    const to = !b.get().published;
    const kind = page ? "page" : info?.kind;
    const id = page?.id ?? info?.id;
    if (!kind || id === undefined) return;
    if (!(await calm())) return;
    b.set({ published: to });
    const r = await publishHere(kind, id, to).catch(() => ({ ok: false as const, error: "אין חיבור" }));
    if (!r.ok) {
      b.set({ published: !to });
      return b.toast({ text: r.error, tone: "error" });
    }
    if (info) setInfo({ ...info, published: to });
    b.toast({ text: to ? "העמוד באתר" : "העמוד ירד מהאתר, ונשאר כאן כטיוטה" });
  };

  const leave = async (to: string) => {
    if (await calm()) window.location.href = to;
  };

  const reload = () => frame.current?.contentWindow?.location.reload();

  return (
    <div className={`bd${side ? "" : " is-wide"}${viewing ? " is-viewing" : ""}`}>
      <Top b={b} name={(page?.id && meta?.title) || name} path={path} pages={pages} built={!!page} home={page?.id === 0} canPublish={!!page || !!info} side={side} onSide={() => setSide(!side)} onLeave={leave} onPublish={publish} history={history} onHistory={() => setHistory(!history)} onHelp={() => setHelp(true)} onDevice={swap} />
      {!viewing && <Panel b={b} ctx={ctx} meta={meta} onMeta={(part) => setMeta((m) => m && { ...m, ...part })} info={info} pages={pages} lists={lists} onPublish={publish} onInfo={() => pageInfo(path).then(setInfo, () => {})} />}
      <Canvas b={b} ctx={ctx} path={path} keys={keys} />
      {!viewing && side && (page ? <Layers b={b} ctx={ctx} onPick={go} /> : <Zones ctx={ctx} ready={ready} />)}
      <Ghost b={b} />
      <Menu b={b} />
      <Toasts b={b} />
      <Trouble b={b} />
      <div className="pnx-ui">
        <History
          open={history}
          onClose={() => setHistory(false)}
          onView={async () => {
            await b.flush();
            b.set({ viewing: true, sel: null, hov: null });
            setHistory(false);
            reload();
          }}
        />
      </div>
      {pick && (
        <ImagePicker
          current={pick.current}
          title={pick.title}
          onClose={() => b.set({ pick: null })}
          onPick={async (u) => {
            await pick.onPick(u);
            b.set({ pick: null });
          }}
        />
      )}
      {help && <Help onClose={() => setHelp(false)} />}
    </div>
  );
}

const parentOf = (b: Build) => {
  const p = b.spot();
  return p?.k === "el" ? (p.sec.cols.length > 1 ? p.col.id : p.sec.id) : p?.k === "col" ? p.sec.id : null;
};

/* ---------- הסרגל העליון ---------- */

function Top({ b, name, path, pages, built, home, canPublish, side, onSide, onLeave, onPublish, history, onHistory, onHelp, onDevice }: { onDevice: (d: Device) => void; b: Build; name: string; path: string; pages: PageLink[] | null; built: boolean; home: boolean; canPublish: boolean; side: boolean; onSide: () => void; onLeave: (to: string) => void; onPublish: () => void; history: boolean; onHistory: () => void; onHelp: () => void }) {
  const device = useBuild(b, (s) => s.device);
  const save = useBuild(b, (s) => s.save);
  const published = useBuild(b, (s) => s.published);
  const canUndo = useBuild(b, (s) => s.canUndo);
  const canRedo = useBuild(b, (s) => s.canRedo);
  const viewing = useBuild(b, (s) => s.viewing);
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const off = (e: PointerEvent) => !box.current?.contains(e.target as Node) && setOpen(false);
    const blur = () => setOpen(false);
    window.addEventListener("pointerdown", off);
    window.addEventListener("blur", blur);
    return () => {
      window.removeEventListener("pointerdown", off);
      window.removeEventListener("blur", blur);
    };
  }, [open]);
  const groups = [...new Set((pages ?? []).map((p) => p.group))];
  return (
    <header className="bd-top">
      <div className="bd-top__s">
        <button type="button" className="bd-ib bd-back" onClick={() => onLeave(panelPlace())}>
          <Icon name="back" size={17} /> לפאנל
        </button>
        <div className="bd-pages" ref={box}>
          <button type="button" className="bd-page" aria-expanded={open} aria-haspopup="true" onClick={() => setOpen(!open)}>
            {name}
            {canPublish && !home && !published && <span className="bd-pill">טיוטה</span>}
            <Icon name="down" size={14} />
          </button>
          {open && (
            <div className="bd-menu bd-pages__l">
              {!pages && <p className="bd-muted">טוענים...</p>}
              {groups.map((g) => (
                <div key={g}>
                  <p>{g}</p>
                  {pages!
                    .filter((x) => x.group === g)
                    .map((x) => (
                      <button key={x.path} type="button" aria-current={x.path === path ? "page" : undefined} onClick={() => onLeave(`/admin/edit?build=1&to=${encodeURIComponent(x.path)}`)}>
                        {x.name}
                      </button>
                    ))}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
      {!viewing && (
        <div className="bd-top__m">
          <div className="bd-dev" role="radiogroup" aria-label="באיזה מסך רואים את העמוד">
            {(["desk", "tab", "mob"] as Device[]).map((d) => (
              <button key={d} type="button" role="radio" aria-checked={device === d} title={d === "desk" ? "מחשב. מה שמשנים כאן חל על כל המסכים" : `${SCREEN[d]}. שינויי עיצוב כאן נשמרים רק ל${SCREEN[d]}`} onClick={() => onDevice(d)}>
                <Icon name={d === "desk" ? "desktop" : d === "tab" ? "tablet" : "mobile"} size={18} />
                <span>{SCREEN[d]}</span>
              </button>
            ))}
          </div>
        </div>
      )}
      <div className="bd-top__e">
        {!viewing && (
          <>
            <span className={`bd-save is-${save}`} role="status">
              {save === "saved" ? (
                <>
                  <Icon name="check" size={15} /> <span>נשמר</span>
                </>
              ) : save === "error" ? (
                "לא נשמר"
              ) : save === "conflict" ? (
                "מחכה לכם"
              ) : (
                "שומרים..."
              )}
            </span>
            <button type="button" className="bd-ib" disabled={!canUndo} title="ביטול (Ctrl+Z)" aria-label="ביטול" onClick={b.undo}>
              <Icon name="redo" size={18} />
            </button>
            <button type="button" className="bd-ib" disabled={!canRedo} title="חזרה (Ctrl+Shift+Z)" aria-label="חזרה" onClick={b.redo}>
              <Icon name="undo" size={18} />
            </button>
            <button type="button" className="bd-ib" aria-pressed={history} title="היסטוריה" aria-label="היסטוריה" onClick={onHistory}>
              <Icon name="history" size={18} />
            </button>
            <button type="button" className="bd-ib" title="קיצורי מקלדת" aria-label="קיצורי מקלדת" onClick={onHelp}>
              <Icon name="faq" size={18} />
            </button>
            <button type="button" className="bd-ib" aria-pressed={side} title={side ? "להסתיר את השכבות" : "להציג את השכבות"} aria-label="שכבות" onClick={onSide}>
              <Icon name="layers" size={18} />
            </button>
          </>
        )}
        <button type="button" className={`bd-btn${built && !published ? " bd-btn--ghost" : ""}`} onClick={() => onLeave(`/admin/edit/exit?to=${encodeURIComponent(path)}`)}>
          לראות באתר
        </button>
        {canPublish && !home && !published && !viewing && (
          <button type="button" className="bd-btn bd-btn--main" onClick={onPublish}>
            לפרסם
          </button>
        )}
      </div>
    </header>
  );
}

const zoneTitle = (n: HTMLElement) => {
  const text = [...n.querySelectorAll<HTMLElement>("h1, h2, h3"), n].map((x) => x.innerText?.trim().split("\n")[0].trim()).find(Boolean);
  return text ? (text.length > 34 ? `${text.slice(0, 32)}...` : text) : n.querySelector("img") ? "תמונה" : "אזור";
};

/* ---------- עמוד עם מבנה קבוע (דף הבית, צור קשר, מאמר): רשימת האזורים, לחיצה מגיעה אליהם ---------- */

function Zones({ ctx, ready }: { ctx: Ctx; ready: number }) {
  const [list, setList] = useState<string[]>([]);
  useEffect(() => {
    if (!ready) return;
    const t = setTimeout(() => {
      const doc = ctx.frame.current?.contentDocument;
      if (doc) setList(zonesOf(doc).map((n) => (n.tagName === "HEADER" ? "תפריט" : n.tagName === "FOOTER" ? "תחתית האתר" : zoneTitle(n))));
    }, 400);
    return () => clearTimeout(t);
  }, [ctx, ready]);
  return (
    <aside className="bd-layers" aria-label="אזורי העמוד">
      <h2>
        <Icon name="layers" size={16} /> אזורים
      </h2>
      <ul className="bd-layers__list">
        {list.map((n, i) => (
          <li key={i} className="bd-row">
            <button type="button" className="bd-row__n" onClick={() => zonesOf(ctx.frame.current!.contentDocument!)[i]?.scrollIntoView({ behavior: "smooth" })}>
              <Icon name="section" size={15} />
              <span>{n}</span>
            </button>
          </li>
        ))}
      </ul>
    </aside>
  );
}

/* ---------- מה שצף מעל הכל ---------- */

function Ghost({ b }: { b: Build }) {
  const d = useBuild(b, (s) => s.drag);
  if (!d) return null;
  return (
    <div className="bd-ghost" style={{ transform: `translate(${d.x + 14}px, ${d.y + 12}px)` }}>
      <Icon name={d.icon} size={16} />
      {d.label}
    </div>
  );
}

function Menu({ b }: { b: Build }) {
  const m = useBuild(b, (s) => s.menu);
  const blocks = useBuild(b, (s) => s.blocks);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!m) return;
    const off = (e: PointerEvent) => !box.current?.contains(e.target as Node) && b.set({ menu: null });
    window.addEventListener("pointerdown", off, true);
    box.current?.querySelector("button")?.focus();
    return () => window.removeEventListener("pointerdown", off, true);
  }, [m, b]);
  const p = m && locate(blocks, m.id);
  if (!m || !p) return null;
  const fixed = p.k === "sec" && !!HOME_ZONES[p.sec.type];
  const device = b.get().device;
  const off = isHidden(p, device);
  const clip = b.clip();
  const items: ([string, string, string, () => void] | null)[] = [
    ...(fixed ? [] : ([["copy", "לשכפל", "Ctrl+D", () => b.dup()], null, ["doc", "להעתיק", "Ctrl+C", () => b.copy()]] as [string, string, string, () => void][])),
    ...(clip ? [["paste", "להדביק", "Ctrl+V", b.paste] as [string, string, string, () => void]] : []),
    ...(clip && clip.piece.k === p.k && !fixed ? [["brush", "להדביק רק עיצוב", "Ctrl+Shift+V", () => b.pasteStyle()] as [string, string, string, () => void]] : []),
    null,
    ["up", p.k === "col" ? "להזיז ימינה" : "להזיז למעלה", "Alt+↑", () => b.nudge(-1)],
    ["down", p.k === "col" ? "להזיז שמאלה" : "להזיז למטה", "Alt+↓", () => b.nudge(1)],
    ...(p.k === "col" && device === "desk" && !off ? [] : [[off ? "eye" : "eyeoff", off ? "להציג" : device === "desk" || fixed ? "להסתיר" : `להסתיר ב${SCREEN[device]}`, "", () => b.hide()] as [string, string, string, () => void]]),
    ...(fixed ? [] : [null, ["trash", "למחוק", "Delete", () => b.del()] as [string, string, string, () => void]]),
  ];
  return (
    <div ref={box} className="bd-menu bd-ctx" role="menu" style={{ left: Math.min(m.x, window.innerWidth - 230), top: Math.min(m.y, window.innerHeight - 330) }} onKeyDown={(e) => {
      if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
      e.preventDefault();
      const all = [...box.current!.querySelectorAll("button")];
      all[(all.indexOf(document.activeElement as HTMLButtonElement) + (e.key === "ArrowDown" ? 1 : -1) + all.length) % all.length]?.focus();
    }}>
      {items.map((x, i) =>
        x ? (
          <button
            key={i}
            type="button"
            role="menuitem"
            onClick={() => {
              b.set({ menu: null });
              x[3]();
            }}
          >
            <Icon name={x[0]} size={15} />
            {x[1]}
            <kbd dir="ltr">{x[2]}</kbd>
          </button>
        ) : (
          <hr key={i} />
        )
      )}
    </div>
  );
}

function Toasts({ b }: { b: Build }) {
  const list = useBuild(b, (s) => s.toasts);
  return (
    <div className="pnx-toasts pnx-ui" aria-live="polite">
      {list.map((t) => (
        <div key={t.id} className={`pnx-toast${t.tone === "error" ? " is-error" : ""}`} role={t.tone === "error" ? "alert" : undefined}>
          <span>{t.text}</span>
          {t.undo && (
            <button type="button" onClick={() => t.undo!()}>
              ביטול
            </button>
          )}
        </div>
      ))}
    </div>
  );
}

/** השמירה נתקעה: אומרים למה, ומה אפשר לעשות */
function Trouble({ b }: { b: Build }) {
  const save = useBuild(b, (s) => s.save);
  const error = useBuild(b, (s) => s.error);
  if (save === "conflict")
    return (
      <div className="bd-trouble" role="alert">
        <p>
          <b>העמוד השתנה בינתיים במקום אחר</b>
          אולי בלשונית אחרת, או דרך קלוד. מה לשמור?
        </p>
        <button type="button" className="bd-btn bd-btn--main" onClick={() => b.settle(false)}>
          את הגרסה החדשה
        </button>
        <button type="button" className="bd-btn" onClick={() => b.settle(true)}>
          את מה שאני עשיתי
        </button>
      </div>
    );
  if (save !== "error") return null;
  return (
    <div className="bd-trouble" role="alert">
      <p>
        <b>השינוי האחרון לא נשמר</b>
        {error}
      </p>
      <button type="button" className="bd-btn" onClick={() => b.flush()}>
        לנסות שוב
      </button>
    </div>
  );
}

const KEYS: [string, string][] = [
  ["Ctrl + Z", "ביטול"],
  ["Ctrl + Shift + Z", "חזרה"],
  ["Ctrl + D", "לשכפל"],
  ["Ctrl + C, Ctrl + V", "להעתיק ולהדביק, גם לעמוד אחר"],
  ["Ctrl + Shift + V", "להדביק רק את העיצוב"],
  ["Alt + ↑ ↓", "להזיז"],
  ["Delete", "למחוק"],
  ["Esc", "לבחור את מה שמסביב"],
];

function Help({ onClose }: { onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current!;
    d.showModal();
    return () => d.close();
  }, []);
  return (
    <dialog ref={ref} className="bd-help" onCancel={onClose} onClick={(e) => e.target === ref.current && onClose()} aria-labelledby="bd-help-h">
      <h2 id="bd-help-h">קיצורי מקלדת</h2>
      <dl>
        {KEYS.map(([k, n]) => (
          <div key={k}>
            <dt dir="ltr">{k}</dt>
            <dd>{n}</dd>
          </div>
        ))}
      </dl>
      <button type="button" className="bd-btn" onClick={onClose}>
        סגירה
      </button>
    </dialog>
  );
}
