/* eslint-disable @next/next/no-html-link-for-pages -- כניסה לעריכה ויציאה ממנה קובעות עוגייה, וצריכות טעינת עמוד מלאה */
"use client";
/*
 * עריכה בלייב. האתר נשאר האתר, ומעליו שכבה דקה:
 *   - כל טקסט ותמונה שאפשר לשנות מסומן במסגרת כשעוברים עליו (data-k)
 *   - לחיצה על טקסט: כותבים במקום. Enter שומר (בטקסט ארוך יורד שורה, ו-Ctrl+Enter שומר), Esc מבטל, יציאה מהשדה שומרת
 *   - לחיצה על תמונה: חלון של העלאה או בחירה מהספרייה
 *   - שורה ברשימה (יתרון, שלב): סרגל קטן מזיז או מוחק אותה
 *   - כל שמירה מיידית, עם "ביטול", ונרשמת בהיסטוריה
 *   - "פרטים": מה שלא כתוב על העמוד - פרסום, כתובת, מחיקה
 */
import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter, usePathname } from "next/navigation";
import { pageInfo, pageLinks, publishHere, rowOp, saveField, type PageInfo, type PageLink } from "@/panel/live";
import { setMode as saveMode } from "@/panel/actions";
import { panelPlace } from "@/panel/lib/place";
import { frameStore } from "@/panel/lib/build-frame";
import { keySpec, parseKey } from "@/panel/lib/keys";
import { zonesOf } from "@/panel/lib/zones";
import ImagePicker from "./ImagePicker";
import History from "./History";
import PagePanel from "./PagePanel";
import { cleanHash, goToY, keepAt } from "./goto";
import "./edit.css";

type Mode = "edit" | "browse";
type Toast = { id: number; text: string; tone?: "error" | "ok"; undo?: () => void };

type Row = { key: string; index: number; total: number; top: number; left: number };

const labelOf = (el: HTMLElement) => el.dataset.label || keySpec(el.dataset.k ?? "")?.label || "שדה";

function caretAt(x: number, y: number) {
  const sel = window.getSelection();
  if (!sel) return;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const doc = document as any;
  let range: Range | null = null;
  if (doc.caretPositionFromPoint) {
    const p = doc.caretPositionFromPoint(x, y);
    if (p) {
      range = document.createRange();
      range.setStart(p.offsetNode, p.offset);
    }
  } else if (doc.caretRangeFromPoint) range = doc.caretRangeFromPoint(x, y);
  if (range) {
    range.collapse(true);
    sel.removeAllRanges();
    sel.addRange(range);
  }
}

export default function EditMode({ advanced }: { advanced: boolean }) {
  const router = useRouter();
  const path = usePathname();
  const [mode, setMode] = useState<Mode>("edit");
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [image, setImage] = useState<{ el: HTMLImageElement; key: string } | null>(null);
  const [history, setHistory] = useState(false);
  const [pages, setPages] = useState<PageLink[] | null>(null);
  const [pagesOpen, setPagesOpen] = useState(false);
  const [tip, setTip] = useState(false);
  const [row, setRow] = useState<Row | null>(null);
  const [info, setInfo] = useState<PageInfo | null>(null);
  const [infoOpen, setInfoOpen] = useState(false);
  const chip = useRef<HTMLDivElement>(null);
  const active = useRef<{ el: HTMLElement; key: string; before: string; multi: boolean } | null>(null);
  const modeRef = useRef(mode);
  // בתוך העורך הסרגל, ההודעות ובחירת התמונה הם שלו. כאן נשארת רק הכתיבה במקום
  const [host] = useState(frameStore);

  const toast = useCallback((t: Omit<Toast, "id">) => {
    if (host) return host.toast(t);
    const id = Date.now() + Math.random();
    setTip(false);
    // רק את השינוי האחרון מבטלים מכאן: ביטול של שינוי ישן יותר היה פוגע במה שבא אחריו. לשאר יש היסטוריה
    setToasts((cur) => [...cur.filter((x) => !x.undo || !t.undo).slice(-2), { ...t, id }]);
    setTimeout(() => setToasts((cur) => cur.filter((x) => x.id !== id)), t.undo ? 7000 : 4000);
  }, [host]);

  /** שמירה אחת, עם "ביטול" שמחזיר את הערך הקודם */
  const commit = useCallback(
    async (key: string, value: string, before: string, label: string) => {
      const at = host && parseKey(key);
      if (host && at?.t === "page" && at.block) {
        host.setField(at.block, at, value);
        return true;
      }
      const r = await saveField(key, value);
      if (!r.ok) {
        toast({ text: r.error, tone: "error" });
        router.refresh();
        return false;
      }
      router.refresh();
      if (host) {
        const back = (v: string) => async () => {
          const u = await saveField(key, v);
          if (!u.ok) host.toast({ text: u.error, tone: "error" });
          router.refresh();
        };
        host.saved(back(before), back(value));
        return true;
      }
      toast({
        text: `נשמר · ${r.label ?? label}`,
        tone: "ok",
        undo: async () => {
          const u = await saveField(key, before);
          toast(u.ok ? { text: "בוטל", tone: "ok" } : { text: u.error, tone: "error" });
          router.refresh();
        },
      });
      return true;
    },
    [router, toast, host]
  );

  const pickImage = useCallback(
    (el: HTMLImageElement) => {
      const key = el.dataset.k!;
      if (!host) return setImage({ el, key });
      const before = el.getAttribute("src") ?? "";
      const label = labelOf(el);
      host.pickImage({ current: before || undefined, title: label, onPick: async (url) => void (url !== before && (await commit(key, url, before, label))) });
    },
    [host, commit]
  );

  /* ---------- עריכת טקסט במקום ---------- */

  const finish = useCallback(
    async (save: boolean, by: "enter" | "blur" | "esc" = "blur") => {
      const a = active.current;
      if (!a) return;
      active.current = null;
      setRow(null);
      const { el, key, before, multi } = a;
      const end = (changed: boolean) => el.dispatchEvent(new CustomEvent("pnx:end", { bubbles: true, detail: { by, changed } }));
      const value = (multi ? el.innerText : (el.textContent ?? "")).replace(/\u00a0/g, " ");
      el.removeAttribute("contenteditable");
      el.classList.remove("pnx-on");
      window.getSelection()?.removeAllRanges();
      if (!save || value.trim() === before.trim()) {
        if (el.innerText !== before) el.textContent = before;
        end(false);
        return;
      }
      end(true);
      const ok = await commit(key, value, before, labelOf(el));
      if (!ok) el.textContent = before;
    },
    [commit]
  );

  const startText = useCallback(
    (el: HTMLElement, x?: number, y?: number) => {
      if (active.current?.el === el) return;
      if (active.current) finish(true);
      setTip(false);
      const key = el.dataset.k!;
      const multi = el.dataset.kind === "multi";
      active.current = { el, key, before: el.innerText, multi };
      el.setAttribute("contenteditable", "plaintext-only");
      if ((el as HTMLElement).contentEditable !== "plaintext-only") el.setAttribute("contenteditable", "true");
      el.classList.add("pnx-on");
      const line = key.match(/^(item:\d+:\w+)\.(\d+)$/);
      if (line && !el.closest("[data-pnx-add]")) {
        const total = [...document.querySelectorAll(`[data-k^="${line[1]}."]`)].filter((x) => !x.closest("[data-pnx-add]")).length;
        const r = el.getBoundingClientRect();
        const box = (el.closest("li") ?? el).getBoundingClientRect();
        // יש מקום בסוף השורה? שם. אין? מעליה
        const beside = r.left - box.left > 130;
        setRow({
          key: line[1],
          index: Number(line[2]),
          total,
          top: Math.max(8, window.scrollY + (beside ? r.top + r.height / 2 - 19 : r.top - 44)),
          left: Math.max(8, beside ? box.left : r.right - 116),
        });
      } else setRow(null);
      el.focus({ preventScroll: true });
      if (x !== undefined && y !== undefined) caretAt(x, y);
      else {
        const r = document.createRange();
        r.selectNodeContents(el);
        const s = window.getSelection();
        s?.removeAllRanges();
        s?.addRange(r);
      }
    },
    [finish]
  );

  /* ---------- הגיעו מהפאנל בלחיצה על אזור: מגיעים אליו ומסמנים אותו לרגע ---------- */

  useEffect(() => {
    const y = goToY();
    if (y) return y;
    const h = window.location.hash;
    const zone = h.match(/^#at-(\d+)$/)?.[1];
    const key = h.match(/^#k-([\w:.-]+)$/)?.[1];
    const el = zone ? zonesOf(document)[Number(zone)] : key ? document.querySelector<HTMLElement>(`[data-k="${key}"]`) : null;
    if (!el) return;
    const stop = keepAt(() => {
      const pin = zone ? (el.closest(".pin-spacer") ?? el) : el;
      if (zone && getComputedStyle(el).position === "fixed" && pin === el) return window.scrollY;
      const r = pin.getBoundingClientRect();
      return r.top + window.scrollY - (zone ? 0 : Math.max(80, (window.innerHeight - r.height) / 2));
    });
    el.classList.add("pnx-here");
    const off = setTimeout(() => {
      el.classList.remove("pnx-here");
      cleanHash();
    }, 2200);
    return () => {
      stop();
      clearTimeout(off);
    };
  }, []);

  /* ---------- שורה ברשימה, והפרטים של העמוד ---------- */

  const moveRow = async (to: number | "remove") => {
    const a = active.current;
    if (!a || !row) return;
    const { key, index } = row;
    active.current = null;
    setRow(null);
    a.el.removeAttribute("contenteditable");
    a.el.classList.remove("pnx-on");
    const text = a.el.innerText.replace(/\u00a0/g, " ").trim();
    // מה שהוקלד רגע לפני לא הולך לאיבוד
    if (to !== "remove" && text && text !== a.before.trim()) await saveField(a.key, text);
    const r = await rowOp(`${key}.${index}`, to === "remove" ? { remove: true } : { move: to });
    if (r.ok)
      toast({
        text: to === "remove" ? "השורה נמחקה" : "השורה זזה",
        undo: async () => {
          const u = await rowOp(`${key}.${to === "remove" ? index : to}`, to === "remove" ? { insert: r.value } : { move: index });
          toast(u.ok ? { text: "בוטל" } : { text: u.error, tone: "error" });
          router.refresh();
        },
      });
    else toast({ text: r.error, tone: "error" });
    router.refresh();
  };

  const loadInfo = useCallback(() => pageInfo(path).then(setInfo, () => setInfo(null)), [path]);
  useEffect(() => {
    if (!host) loadInfo();
  }, [loadInfo, host]);

  const publish = async () => {
    if (!info) return;
    const to = !info.published;
    setInfo({ ...info, published: to });
    const r = await publishHere(info.kind, info.id, to);
    if (!r.ok) {
      setInfo(info);
      return toast({ text: r.error, tone: "error" });
    }
    router.refresh();
    toast({
      text: to ? "פורסם באתר" : "ירד מהאתר, ונשאר כאן כטיוטה",
      undo: async () => {
        await publishHere(info.kind, info.id, !to);
        loadInfo();
        router.refresh();
      },
    });
  };

  /* ---------- מאזינים על כל הדף ---------- */

  useEffect(() => {
    document.documentElement.classList.add("pnx-editing");
    if (host) document.documentElement.classList.add("pnx-build");
    else if (!sessionStorage.getItem("pnx-tip")) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- פעם אחת בביקור, אחרי שיש sessionStorage
      setTip(true);
      sessionStorage.setItem("pnx-tip", "1");
    }
    return () => document.documentElement.classList.remove("pnx-editing", "pnx-mode-browse");
  }, [host]);

  useEffect(() => {
    modeRef.current = mode;
    const h = document.documentElement;
    h.classList.toggle("pnx-mode-browse", mode === "browse");
    if (mode !== "edit" && active.current) finish(true);
  }, [mode, finish]);

  useEffect(() => {
    const ui = (t: EventTarget | null) => t instanceof Element && !!t.closest(".pnx-ui, .pnx-dialog");
    const editable = (t: EventTarget | null) => (t instanceof Element ? (t.closest("[data-k]") as HTMLElement | null) : null);

    // שכבת קישוט שקופה מכסה את הטקסט או את תמונת הרקע? מחפשים מה יש מתחתיה באותה נקודה
    const under = (e: MouseEvent) => editable(e.target) ?? (document.elementsFromPoint(e.clientX, e.clientY).map(editable).find(Boolean) as HTMLElement | undefined) ?? null;

    const over = (e: PointerEvent) => {
      const c = chip.current;
      if (!c || host) return;
      if (modeRef.current === "browse" || ui(e.target)) return void (c.hidden = true);
      const el = under(e);
      if (!el || el === document.body || el === document.documentElement) return void (c.hidden = true);
      const r = el.getBoundingClientRect();
      c.textContent = labelOf(el) + (el.dataset.kind === "image" ? " · להחלפה" : "");
      c.hidden = false;
      c.style.top = `${Math.max(4, r.top - 26)}px`;
      c.style.insetInlineStart = `${Math.max(4, window.innerWidth - r.right)}px`;
    };
    const click = (e: MouseEvent) => {
      if (ui(e.target) || modeRef.current === "browse") return;
      const t = e.target as HTMLElement;
      if (active.current && active.current.el.contains(t)) {
        // לחיצה בתוך הטקסט שעורכים: רק להזיז את הסמן, לא לנווט ולא ללחוץ על כפתור שמסביב
        e.preventDefault();
        e.stopPropagation();
        return;
      }
      const el = under(e);
      if (!el) {
        if (active.current) finish(true);
        return;
      }
      e.preventDefault();
      e.stopPropagation();
      if (el.dataset.kind === "image") pickImage(el as HTMLImageElement);
      else startText(el, e.clientX, e.clientY);
    };

    const key = (e: KeyboardEvent) => {
      const a = active.current;
      if (a && a.el.contains(e.target as Node)) {
        e.stopPropagation();
        if (e.key === "Escape") {
          e.preventDefault();
          finish(false, "esc");
        } else if (e.key === "Enter" && !e.shiftKey && (!a.multi || a.key.includes(".") || e.ctrlKey || e.metaKey)) {
          e.preventDefault();
          finish(true, "enter");
        } else if (e.key === " " && a.el.closest("button")) {
          // בתוך כפתור הדפדפן בולע את הרווח
          e.preventDefault();
          document.execCommand("insertText", false, " ");
        }
        return;
      }
      if (ui(e.target)) return;
      const el = editable(e.target);
      if (el && e.key === "Enter" && modeRef.current === "edit") {
        e.preventDefault();
        if (el.dataset.kind === "image") pickImage(el as HTMLImageElement);
        else startText(el);
      }
      if (e.key === "Escape") {
        setPagesOpen(false);
        setInfoOpen(false);
      }
    };

    const begin = (e: Event) => startText((e as CustomEvent<HTMLElement>).detail);
    const blur = (e: FocusEvent) => {
      if (active.current && e.target === active.current.el) finish(true);
    };
    const paste = (e: ClipboardEvent) => {
      if (!active.current || !active.current.el.contains(e.target as Node)) return;
      e.preventDefault();
      document.execCommand("insertText", false, e.clipboardData?.getData("text/plain") ?? "");
    };
    const leave = (e: BeforeUnloadEvent) => {
      if (active.current) e.preventDefault();
    };

    document.addEventListener("pointerover", over, true);
    document.addEventListener("click", click, true);
    document.addEventListener("keydown", key, true);
    document.addEventListener("focusout", blur, true);
    document.addEventListener("pnx:start", begin);
    document.addEventListener("paste", paste, true);
    window.addEventListener("beforeunload", leave);
    return () => {
      document.removeEventListener("pointerover", over, true);
      document.removeEventListener("click", click, true);
      document.removeEventListener("keydown", key, true);
      document.removeEventListener("focusout", blur, true);
      document.removeEventListener("pnx:start", begin);
      document.removeEventListener("paste", paste, true);
      window.removeEventListener("beforeunload", leave);
    };
  }, [finish, startText, pickImage, host]);

  useEffect(() => {
    if (pagesOpen && !pages) pageLinks().then(setPages, () => setPages([]));
  }, [pagesOpen, pages]);

  const groups = pages ? [...new Set(pages.map((p) => p.group))] : [];

  /** לעורך, באזור שרואים עכשיו. המתג על "עריכה בטוחה"? הלחיצה מדליקה אותו */
  const toBuild = async (e: React.MouseEvent<HTMLAnchorElement>) => {
    const a = e.currentTarget;
    const mid = window.innerHeight / 2;
    const at = zonesOf(document).findIndex((z) => z.tagName !== "HEADER" && z.getBoundingClientRect().top <= mid && z.getBoundingClientRect().bottom > mid);
    a.href = `/admin/edit?build=1&to=${encodeURIComponent(path)}${at >= 0 ? `&at=${at}` : ""}`;
    if (advanced) return;
    e.preventDefault();
    const r = await saveMode(true).catch(() => null);
    if (!r?.ok) return toast({ text: "לא הצלחנו לעבור. מנסים שוב", tone: "error" });
    window.location.assign(a.href);
  };

  return (
    <>
      <div ref={chip} className="pnx-chip pnx-ui" hidden aria-hidden />

      {tip && (
        <div className="pnx-tip pnx-ui" role="status">
          <p>
            <b>מצב עריכה.</b> לוחצים על כל טקסט או תמונה כדי לשנות. כל שינוי נשמר מיד, ואפשר לחזור אחורה מההיסטוריה.
          </p>
          <button type="button" className="pnx-btn pnx-btn--small" onClick={() => setTip(false)}>
            הבנתי
          </button>
        </div>
      )}

      {row && (
        <div className="pnx-row pnx-ui" role="toolbar" aria-label="השורה הזאת" style={{ top: row.top, left: row.left }} onMouseDown={(e) => e.preventDefault()}>
          <button type="button" aria-label="להזיז למעלה" title="למעלה" disabled={row.index === 0} onClick={() => moveRow(row.index - 1)}>
            ↑
          </button>
          <button type="button" aria-label="להזיז למטה" title="למטה" disabled={row.index >= row.total - 1} onClick={() => moveRow(row.index + 1)}>
            ↓
          </button>
          <button type="button" aria-label="מחיקת השורה" title="מחיקה" onClick={() => moveRow("remove")}>
            ×
          </button>
        </div>
      )}

      {!host && <nav className="pnx-bar pnx-ui" aria-label="כלי עריכה">
        <div className="pnx-seg" role="radiogroup" aria-label="מה הלחיצה עושה">
          {(
            [
              ["edit", "עריכה"],
              ["browse", "גלישה"],
            ] as const
          ).map(([m, label]) => (
            <button key={m} type="button" role="radio" aria-checked={mode === m} onClick={() => setMode(m)}>
              {label}
            </button>
          ))}
        </div>
        <span className="pnx-bar__sep" aria-hidden />
        {info && (
          <div className="pnx-pages">
            {!info.published && (
              <button type="button" className="pnx-bar__btn pnx-bar__pub" onClick={publish}>
                לפרסם
              </button>
            )}
            <button
              type="button"
              className="pnx-bar__btn"
              aria-expanded={infoOpen}
              aria-haspopup="true"
              onClick={() => {
                setTip(false);
                setPagesOpen(false);
                setInfoOpen(!infoOpen);
              }}
            >
              פרטים
            </button>
            {infoOpen && (
              <div className="pnx-pages__menu">
                <PagePanel
                  key={`${info.kind}${info.id}`}
                  info={info}
                  onPublish={publish}
                  onError={(text) => toast({ text, tone: "error" })}
                  onChange={() => {
                    loadInfo();
                    router.refresh();
                  }}
                />
              </div>
            )}
          </div>
        )}
        <button type="button" className="pnx-bar__btn" onClick={() => setHistory((x) => !x)} aria-expanded={history}>
          היסטוריה
        </button>
        <div className="pnx-pages">
          <button type="button" className="pnx-bar__btn" onClick={() => (setTip(false), setInfoOpen(false), setPagesOpen((x) => !x))} aria-expanded={pagesOpen} aria-haspopup="true">
            עמודים
          </button>
          {pagesOpen && (
            <div className="pnx-pages__menu">
              {!pages ? (
                <p className="pnx-muted">טוענים...</p>
              ) : (
                groups.map((g) => (
                  <div key={g}>
                    <p className="pnx-pages__g">{g}</p>
                    {pages
                      .filter((p) => p.group === g)
                      .map((p) => (
                        <a key={p.path} href={p.path} aria-current={p.path === path ? "page" : undefined}>
                          {p.name}
                        </a>
                      ))}
                  </div>
                ))
              )}
            </div>
          )}
        </div>
        <a className="pnx-bar__btn pnx-bar__adv" href={`/admin/edit?build=1&to=${encodeURIComponent(path)}`} title="לבנות ולסדר אזורים ואלמנטים" onClick={toBuild}>
          עריכה מתקדמת
        </a>
        <a className="pnx-bar__btn pnx-bar__panel" href="/admin" onClick={(e) => (e.currentTarget.href = panelPlace())}>
          לפאנל
        </a>
        <a className="pnx-bar__btn pnx-bar__exit" href={`/admin/edit/exit?to=${encodeURIComponent(path)}`} onClick={(e) => (e.currentTarget.href = `/admin/edit/exit?to=${encodeURIComponent(path)}#y-${Math.round(window.scrollY)}`)}>
          יציאה
        </a>
      </nav>}

      <div className="pnx-toasts pnx-ui" aria-live="polite">
        {toasts.map((t) => (
          <div key={t.id} className={`pnx-toast${t.tone === "error" ? " is-error" : ""}`} role={t.tone === "error" ? "alert" : undefined}>
            <span>{t.text}</span>
            {t.undo && (
              <button
                type="button"
                onClick={() => {
                  t.undo!();
                  setToasts((cur) => cur.filter((x) => x.id !== t.id));
                }}
              >
                ביטול
              </button>
            )}
          </div>
        ))}
      </div>

      {image && (
        <ImagePicker
          current={image.el.getAttribute("src") ?? undefined}
          title={labelOf(image.el)}
          onClose={() => setImage(null)}
          onPick={async (url) => {
            const before = image.el.getAttribute("src") ?? "";
            const label = labelOf(image.el);
            setImage(null);
            if (url !== before) await commit(image.key, url, before, label);
          }}
        />
      )}

      <div className="pnx-ui">
        <History open={history} onClose={() => setHistory(false)} />
      </div>
    </>
  );
}
