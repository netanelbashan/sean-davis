"use client";
/* חלקים קטנים שכל עמודי הפאנל משתמשים בהם: הודעה קופצת, מחיקה עם ביטול, שמירה לבד, התפריט */
import { createContext, useCallback, useContext, useEffect, useOptimistic, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { Icon } from "@/panel/ui/icons";
import { usePathname, useRouter } from "next/navigation";
import { rememberPlace, takeReturn, takeToast } from "@/panel/lib/place";
import { logout, setMode, undoDelete } from "@/panel/actions";

type Toast = { id: number; text: string; error?: boolean; action?: { label: string; href?: string; run?: () => void } };
const Ctx = createContext<(t: Omit<Toast, "id">) => void>(() => {});
export const useToast = () => useContext(Ctx);

export function Toaster({ children }: { children: React.ReactNode }) {
  const [list, setList] = useState<Toast[]>([]);
  const push = useCallback((t: Omit<Toast, "id">) => {
    const id = Date.now() + Math.random();
    setList((cur) => [...cur.filter((x) => !x.action?.run || !t.action?.run).slice(-2), { ...t, id }]);
    setTimeout(() => setList((cur) => cur.filter((x) => x.id !== id)), t.action ? 7000 : 3500);
  }, []);
  // הודעה שהגיעה מהעריכה באתר, למשל מאמר שנמחק משם
  useEffect(() => {
    const t = setTimeout(() => {
      const w = takeToast();
      if (w) push({ text: w.text, action: w.undo && { label: "ביטול", run: () => undo(w.undo!.kind, w.undo!.id, push) } });
    });
    return () => clearTimeout(t);
  }, [push]);
  return (
    <Ctx.Provider value={push}>
      {children}
      <div className="pn-toasts" aria-live="polite">
        {list.map((t) => (
          <div key={t.id} className={`pn-toast${t.error ? " is-error" : ""}`} role={t.error ? "alert" : undefined}>
            <span>{t.text}</span>
            {t.action?.href && <Link href={t.action.href}>{t.action.label}</Link>}
            {t.action?.run && (
              <button
                type="button"
                onClick={() => {
                  setList((cur) => cur.filter((x) => x.id !== t.id));
                  t.action!.run!();
                }}
              >
                {t.action.label}
              </button>
            )}
          </div>
        ))}
      </div>
    </Ctx.Provider>
  );
}

async function undo(kind: "item" | "page" | "type", id: number, toast: (t: Omit<Toast, "id">) => void) {
  const r = await undoDelete(kind, id);
  toast(r.ok ? { text: "הוחזר" } : { text: r.error, error: true });
}

/** מחיקה מיד, בלי "בטוח?", וכמה שניות לבטל */
export function useDelete() {
  const toast = useToast();
  const router = useRouter();
  return async (x: { kind: "item" | "page" | "type"; id: number; name: string; run: () => Promise<{ ok: boolean; error?: string }>; to?: string }) => {
    const r = await x.run();
    if (!r.ok) {
      toast({ text: r.error ?? "המחיקה נכשלה", error: true });
      return false;
    }
    if (x.to) router.push(x.to);
    toast({ text: `"${x.name}" נמחק`, action: { label: "ביטול", run: () => undo(x.kind, x.id, toast) } });
    return true;
  };
}

/** רק למה שאי אפשר לבטל (מנהל, חיבור, הערה): לחיצה ראשונה שואלת, שנייה מוחקת */
export function SureButton({ onSure, children = "מחיקה", sure = "בטוח? למחוק", small = true }: { onSure: () => void; children?: React.ReactNode; sure?: string; small?: boolean }) {
  const [armed, setArmed] = useState(false);
  const t = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(t.current), []);
  return (
    <button
      type="button"
      className={`pn-btn pn-btn--danger${small ? " pn-btn--small" : ""}${armed ? " is-sure" : ""}`}
      onClick={() => {
        if (armed) {
          setArmed(false);
          onSure();
          return;
        }
        setArmed(true);
        clearTimeout(t.current);
        t.current = setTimeout(() => setArmed(false), 4000);
      }}
    >
      {armed ? sure : children}
    </button>
  );
}

type NavItem = { href: string; label: string; count?: number; icon?: string; also?: string[]; };
export type NavGroup = { title?: string; items: NavItem[] };

export function Nav({ groups }: { groups: NavGroup[] }) {
  const path = usePathname();
  const [open, setOpen] = useState(false); // רק בטלפון: שם התפריט מקופל מאחורי כפתור
  const waiting = groups.flatMap((g) => g.items).reduce((n, it) => n + (it.count ?? 0), 0);
  const on = (href: string) => (href === "/admin" ? path === "/admin" : path === href || path.startsWith(href + "/"));
  return (
    <>
      <button type="button" className="pn-menu" aria-label={open ? "סגירת התפריט" : waiting ? `תפריט, ${waiting} ממתינים` : "תפריט"} aria-expanded={open} aria-controls="pn-nav" onClick={() => setOpen(!open)}>
        <Icon name={open ? "close" : "menu"} size={22} />
        {!open && waiting > 0 && <span className="pn-count">{waiting}</span>}
      </button>
      <nav id="pn-nav" className={`pn-nav${open ? " is-open" : ""}`} aria-label="תפריט הפאנל" onClick={(e) => (e.target as HTMLElement).closest("a") && setOpen(false)}>
        {groups.map((g, i) => (
          <div key={g.title ?? i} className="pn-nav__g" role="group" aria-label={g.title}>
            {g.title && <p aria-hidden>{g.title}</p>}
            {g.items.map((it) => (
          <div key={it.href} className="pn-nav__i">
            <Link href={it.href} aria-current={on(it.href) || it.also?.some(on) ? "page" : undefined}>
              {it.icon && <Icon name={it.icon} />}
              <span className="pn-nav__t">{it.label}</span>
              {!!it.count && (
                <span className="pn-count" aria-label={`${it.count} חדשים`}>
                  {it.count}
                </span>
              )}
            </Link>
          </div>
            ))}
          </div>
        ))}
      </nav>
    </>
  );
}

/* ---------- שמירה לבד ---------- */

export type SaveStatus = { state: "saved" | "saving" | "error"; error: string };

/**
 * שומר כל שינוי רגע אחרי שמפסיקים להקליד. שמירה אחת בכל פעם, ומה שהוקלד בזמנה נשמר מיד אחריה.
 * מי שיוצא באמצע לא מאבד כלום: קישור בפאנל מחכה לשמירה, ורק אז ממשיך.
 */
export function useAutoSave<T>(value: T, save: (v: T) => Promise<{ ok: boolean; error?: string }>, delay = 800): SaveStatus {
  const router = useRouter();
  const json = JSON.stringify(value);
  const [status, setStatus] = useState<SaveStatus>({ state: "saved", error: "" });
  const now = useRef(value);
  const saver = useRef(save);
  const saved = useRef(json);
  const busy = useRef<Promise<boolean> | null>(null);

  const flush = useCallback((): Promise<boolean> => {
    if (busy.current) return busy.current;
    const go = async () => {
      while (JSON.stringify(now.current) !== saved.current) {
        const key = JSON.stringify(now.current);
        setStatus({ state: "saving", error: "" });
        const r = await saver.current(now.current).catch(() => ({ ok: false, error: "אין חיבור. ננסה שוב בשינוי הבא" }));
        if (!r.ok) {
          setStatus({ state: "error", error: r.error ?? "לא נשמר" });
          return false;
        }
        saved.current = key;
      }
      setStatus({ state: "saved", error: "" });
      return true;
    };
    busy.current = go().finally(() => {
      busy.current = null;
    });
    return busy.current;
  }, []);

  useEffect(() => {
    now.current = value;
    saver.current = save;
  });
  useEffect(() => {
    if (json === saved.current) return;
    const t = setTimeout(flush, delay);
    return () => clearTimeout(t);
  }, [json, delay, flush]);

  useEffect(() => {
    const waiting = () => !!busy.current || JSON.stringify(now.current) !== saved.current;
    const leave = (e: BeforeUnloadEvent) => {
      if (!waiting()) return;
      flush();
      e.preventDefault();
    };
    const click = async (e: MouseEvent) => {
      const a = (e.target as HTMLElement).closest?.("a[href]") as HTMLAnchorElement | null;
      if (!a || !waiting() || a.target === "_blank" || e.ctrlKey || e.metaKey || e.shiftKey || a.getAttribute("href")!.startsWith("#")) return;
      e.preventDefault();
      e.stopPropagation();
      const ok = await flush();
      if (!ok) {
        if (!confirm("השינוי האחרון לא נשמר. לצאת בכל זאת?")) return;
        saved.current = JSON.stringify(now.current);
      }
      if (a.pathname.startsWith("/admin") && !a.pathname.startsWith("/admin/edit")) router.push(a.pathname + a.search);
      else {
        rememberPlace();
        location.href = a.href;
      }
    };
    window.addEventListener("beforeunload", leave);
    document.addEventListener("click", click, true);
    return () => {
      window.removeEventListener("beforeunload", leave);
      document.removeEventListener("click", click, true);
      if (waiting()) flush();
    };
  }, [flush, router]);

  useSaveKey(flush);
  return status;
}

/** השורה הקטנה שאומרת שהכל שמור */
export function SaveState({ status, idle = "הכל נשמר לבד" }: { status: SaveStatus; idle?: string }) {
  return (
    <span className={`pn-savestate is-${status.state}`} role={status.state === "error" ? "alert" : "status"}>
      {status.state === "error" ? `לא נשמר: ${status.error}` : status.state === "saving" ? "שומרים..." : idle}
    </span>
  );
}

/* ---------- לחזור לאותו מקום ---------- */

/** זוכר מאיפה יצאו לערוך באתר, וכשחוזרים גולל לשם */
export function Place() {
  const path = usePathname();
  useEffect(() => {
    const click = (e: MouseEvent) => {
      if ((e.target as HTMLElement).closest?.('a[href^="/admin/edit"]')) rememberPlace();
    };
    document.addEventListener("click", click, true);
    return () => document.removeEventListener("click", click, true);
  }, []);
  useEffect(() => {
    const y = takeReturn();
    if (y === null) return;
    // תמונות שנטענות מותחות את העמוד, אז חוזרים ליעד כמה פעמים. מי שכבר גלל לבד, לא מפריעים לו
    const ts = [0, 150, 500, 1200, 2400].map((t) => setTimeout(() => window.scrollTo({ top: y, behavior: "instant" }), t));
    const stop = () => ts.forEach(clearTimeout);
    window.addEventListener("wheel", stop, { once: true, passive: true });
    window.addEventListener("pointerdown", stop, { once: true });
    window.addEventListener("keydown", stop, { once: true });
    return stop;
  }, [path]);
  return null;
}

/* ---------- למטה: האתר עצמו, ומי מחובר ---------- */

/** עריכה בטוחה או מתקדמת. מי שלוחץ על משהו נעול מקבל כאן סימן קטן: המתג קופץ */
export const NUDGE = "pn:mode";

function ModeSwitch({ advanced }: { advanced: boolean }) {
  const toast = useToast();
  const [on, setOn] = useOptimistic(advanced);
  const [, start] = useTransition();
  const [nudge, setNudge] = useState(false);
  useEffect(() => {
    const f = () => setNudge(true);
    window.addEventListener(NUDGE, f);
    return () => window.removeEventListener(NUDGE, f);
  }, []);
  const set = (v: boolean) =>
    start(async () => {
      setOn(v);
      const r = await setMode(v).catch(() => ({ ok: false }));
      if (!r.ok) toast({ text: "המתג לא נשמר. נסו שוב", error: true });
    });
  return (
    <fieldset className={`pn-mode${on ? " is-advanced" : ""}${nudge ? " is-nudge" : ""}`} onAnimationEnd={() => setNudge(false)}>
      <legend className="sr-only">איך עורכים את האתר</legend>
      <div className="pn-mode__s">
        <label>
          <input type="radio" name="pn-mode" className="sr-only" checked={!on} onChange={() => set(false)} />
          <span>עריכה בטוחה</span>
        </label>
        <label>
          <input type="radio" name="pn-mode" className="sr-only" checked={on} onChange={() => set(true)} />
          <span>עריכה מתקדמת</span>
        </label>
      </div>
      <p key={String(on)}>{on ? "גם בונים עמודים, אזורים ואלמנטים" : "משנים טקסטים ותמונות ישר באתר"}</p>
    </fieldset>
  );
}

export function Account({ name, advanced }: { name: string; advanced: boolean }) {
  return (
    <div className="pn-side__foot">
      <a href="/" target="_blank" rel="noopener" className="pn-visit">
        לראות את האתר <Icon name="external" size={16} />
      </a>
      <ModeSwitch advanced={advanced} />
      <div className="pn-me">
        <span className="pn-me__a" aria-hidden>
          {name.trim().charAt(0)}
        </span>
        <b>{name}</b>
        <form action={logout}>
          <button type="submit" aria-label="יציאה מהפאנל" title="יציאה">
            <Icon name="logout" size={18} />
          </button>
        </form>
      </div>
    </div>
  );
}

/** Ctrl+S / Cmd+S */
export function useSaveKey(save: () => unknown) {
  const ref = useRef(save);
  useEffect(() => {
    ref.current = save;
  });
  useEffect(() => {
    const f = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") {
        e.preventDefault();
        ref.current();
      }
    };
    window.addEventListener("keydown", f);
    return () => window.removeEventListener("keydown", f);
  }, []);
}
