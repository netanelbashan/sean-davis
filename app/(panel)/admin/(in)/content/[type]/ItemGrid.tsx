/* eslint-disable @next/next/no-location-assign-relative-destination -- כניסה לעריכה ויציאה ממנה קובעות עוגייה, וצריכות טעינת עמוד מלאה */
"use client";
/*
 * הפריטים כמו שהם באתר: תמונות. גוררים כדי לשנות את הסדר (הסדר כאן הוא הסדר באתר).
 * בעכבר גוררים את כל הכרטיס, בטלפון את הידית, ובמקלדת החצים על הידית.
 */
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { rememberPlace } from "@/panel/lib/place";
import { createItem, reorderItems } from "@/panel/actions";
import { useToast } from "@/panel/ui/shell";
import { Icon } from "@/panel/ui/icons";

type Row = { id: number; title: string; sub: string; image: string; path: string; published: boolean };
type T = { slug: string; name: string; singular: string };

export default function ItemGrid({ type, items, withImage }: { type: T; items: Row[]; withImage: boolean }) {
  const router = useRouter();
  const toast = useToast();
  const [q, setQ] = useState("");
  const [show, setShow] = useState<"all" | "live" | "draft">("all");
  const [seen, setSeen] = useState(items);
  const [order, setOrder] = useState(items);
  const [drag, setDrag] = useState<number | null>(null);
  const [said, setSaid] = useState("");
  const now = useRef(order);
  const stop = useRef<(() => void) | null>(null);

  // הרשימה מהשרת התחדשה (מחיקה, ביטול, עריכה)
  if (seen !== items && drag === null) {
    setSeen(items);
    setOrder(items);
  }
  useEffect(() => {
    now.current = order;
  });
  useEffect(() => () => stop.current?.(), []);

  const drafts = order.filter((r) => !r.published).length;
  const rows = order.filter((r) => (show === "all" || (show === "live") === r.published) && (!q || r.title.includes(q) || r.sub.includes(q)));
  const canSort = show === "all" && !q && order.length > 1;

  const place = (id: number, to: number) => {
    const list = [...now.current];
    const from = list.findIndex((r) => r.id === id);
    if (from < 0 || to < 0 || to >= list.length || from === to) return false;
    const [x] = list.splice(from, 1);
    list.splice(to, 0, x);
    now.current = list;
    setOrder(list);
    setSaid(`"${x.title}" במקום ${to + 1} מתוך ${list.length}`);
    return true;
  };
  const save = async (was: Row[]) => {
    const r = await reorderItems(
      type.slug,
      now.current.map((n) => n.id)
    );
    if (r.ok) return;
    setOrder(was);
    toast({ text: r.error, error: true });
    router.refresh();
  };

  const down = (e: React.PointerEvent, id: number, handle: boolean) => {
    if (!canSort || e.button !== 0 || (e.pointerType !== "mouse" && !handle)) return;
    if (handle) e.stopPropagation();
    const was = now.current;
    const x0 = e.clientX;
    const y0 = e.clientY;
    let y = y0;
    let on = false;
    let raf = 0;
    const roll = () => {
      // ליד הקצה של המסך העמוד נגלל לבד
      const by = y < 70 ? -10 : y > window.innerHeight - 70 ? 10 : 0;
      if (by) window.scrollBy({ top: by, behavior: "instant" });
      raf = requestAnimationFrame(roll);
    };
    const move = (m: PointerEvent) => {
      y = m.clientY;
      if (!on) {
        if (Math.hypot(m.clientX - x0, m.clientY - y0) < 7) return;
        on = true;
        setDrag(id);
        raf = requestAnimationFrame(roll);
      }
      const over = Number((document.elementFromPoint(m.clientX, m.clientY)?.closest("li[data-id]") as HTMLElement | null)?.dataset.id);
      if (over && over !== id) place(id, now.current.findIndex((r) => r.id === over));
    };
    const end = (ok: boolean) => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", cancel);
      cancelAnimationFrame(raf);
      stop.current = null;
      setDrag(null);
      if (!on) return;
      // הלחיצה שמגיעה אחרי הגרירה לא פותחת את הפריט
      const eat = (c: MouseEvent) => {
        c.preventDefault();
        c.stopPropagation();
      };
      window.addEventListener("click", eat, { capture: true, once: true });
      setTimeout(() => window.removeEventListener("click", eat, true), 50);
      if (!ok) return setOrder(was);
      if (was.some((r, i) => r.id !== now.current[i].id)) save(was);
    };
    const up = () => end(true);
    const cancel = () => end(false);
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", cancel);
    stop.current = cancel;
  };

  const key = (e: React.KeyboardEvent, id: number) => {
    const by = e.key === "ArrowRight" || e.key === "ArrowUp" ? -1 : e.key === "ArrowLeft" || e.key === "ArrowDown" ? 1 : 0;
    if (!by) return;
    e.preventDefault();
    const was = now.current;
    if (place(id, was.findIndex((r) => r.id === id) + by)) save(was);
  };

  return (
    <>
      {order.length > 8 && (
        <div className="pn-tools">
          {drafts > 0 && drafts < order.length && (
            <div className="pn-cut" role="group" aria-label="סינון">
              <button type="button" aria-pressed={show === "all"} onClick={() => setShow("all")}>
                הכל ({order.length})
              </button>
              <button type="button" aria-pressed={show === "live"} onClick={() => setShow("live")}>
                באתר ({order.length - drafts})
              </button>
              <button type="button" aria-pressed={show === "draft"} onClick={() => setShow("draft")}>
                טיוטות ({drafts})
              </button>
            </div>
          )}
          <label className="pn-search">
            <span className="sr-only">חיפוש ב{type.name}</span>
            <input className="pn-input" type="search" placeholder={`חיפוש ב${type.name}`} value={q} onChange={(e) => setQ(e.target.value)} />
            {q && (
              <button
                type="button"
                className="pn-search__x"
                aria-label="ניקוי החיפוש"
                onClick={(e) => {
                  e.preventDefault();
                  setQ("");
                  (e.currentTarget.previousElementSibling as HTMLInputElement)?.focus();
                }}
              >
                ×
              </button>
            )}
          </label>
        </div>
      )}
      {rows.length === 0 && (
        <div className="pn-card pn-empty">
          <b>{order.length ? "לא נמצא כלום" : `עוד אין כאן אף ${type.singular}`}</b>
          {order.length ? "נסו מילה אחרת." : null}
        </div>
      )}
      <ul className={`pn-tiles${withImage ? "" : " pn-tiles--plain"}${drag !== null ? " is-sorting" : ""}`}>
        {rows.map((r) => {
          const inside = (
            <>
              {withImage && (
                <span className="pn-tile__img">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  {r.image ? <img src={r.image} alt="" loading="lazy" draggable={false} /> : <span>בלי תמונה</span>}
                  {!r.published && <span className="pn-pill">טיוטה</span>}
                </span>
              )}
              <b>{r.title}</b>
              {r.sub && <span className="pn-tile__sub">{r.sub}</span>}
              {!withImage && !r.published && <span className="pn-tile__sub">טיוטה</span>}
            </>
          );
          return (
            <li key={r.id} data-id={r.id} className={`pn-tile${drag === r.id ? " is-drag" : ""}${r.published ? "" : " is-draft"}`} onPointerDown={(e) => down(e, r.id, false)}>
              {r.path ? (
                <a href={`/admin/edit?to=${encodeURIComponent(r.path)}`} draggable={false}>
                  {inside}
                </a>
              ) : (
                <Link href={`/admin/content/${type.slug}/${r.id}`} draggable={false}>
                  {inside}
                </Link>
              )}
              {canSort && (
                <button type="button" className="pn-tile__grip" aria-label={`להזיז את "${r.title}", בגרירה או בחצים`} title="גוררים כדי לשנות את הסדר" onPointerDown={(e) => down(e, r.id, true)} onKeyDown={(e) => key(e, r.id)}>
                  <Icon name="grip" size={18} />
                </button>
              )}
            </li>
          );
        })}
      </ul>
      <p className="sr-only" aria-live="polite">
        {said}
      </p>
    </>
  );
}

/** פריט חדש לסוג עם עמודים: שם, ומיד כותבים אותו על העמוד שלו */
export function NewItem({ type, open: initial }: { type: T; open: boolean }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [title, setTitle] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (initial && !ref.current?.open) ref.current?.showModal();
  }, [initial]);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    const r = await createItem(type.slug, title);
    if (!r.ok) {
      setBusy(false);
      return setError(r.error);
    }
    rememberPlace();
    location.href = `/admin/edit?to=${encodeURIComponent(r.value.path)}`;
  };
  return (
    <>
      <button type="button" className="pn-btn" onClick={() => ref.current?.showModal()}>
        <Icon name="plus" size={16} /> הוספת {type.singular}
      </button>
      <dialog ref={ref} className="pn-dialog" aria-labelledby="ni-h">
        <form onSubmit={submit}>
          <h2 id="ni-h">הוספת {type.singular}</h2>
          <label className="pn-field">
            <span className="pn-label">שם</span>
            <input className="pn-input" value={title} maxLength={120} required autoFocus onChange={(e) => setTitle(e.target.value)} />
            <span className="pn-hint">את כל השאר כותבים על העמוד עצמו. עד שמפרסמים, רק אתם רואים אותו.</span>
          </label>
          {error && (
            <p className="pn-error" role="alert">
              {error}
            </p>
          )}
          <div className="pn-dialog__do">
            <button type="submit" className="pn-btn" disabled={busy || !title.trim()}>
              {busy ? "פותחים..." : "להתחיל לכתוב"}
            </button>
            <button type="button" className="pn-btn pn-btn--quiet" onClick={() => ref.current?.close()}>
              ביטול
            </button>
          </div>
        </form>
      </dialog>
    </>
  );
}
