/* eslint-disable @next/next/no-location-assign-relative-destination -- כניסה לעריכה ויציאה ממנה קובעות עוגייה, וצריכות טעינת עמוד מלאה */
"use client";
import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { rememberPlace } from "@/panel/lib/place";
import { createPage, deletePage, duplicatePage, setPagePublished } from "@/panel/actions";
import { useDelete, useToast } from "@/panel/ui/shell";

/* עמוד חדש: רק שם, ואז עמוד ריק בעורך. הכתובת נקבעת לבד, ומשנים אותה בהגדרות העמוד */
export function NewPage({ open: initial }: { open: boolean }) {
  const router = useRouter();
  const [open, setOpen] = useState(initial);
  const [title, setTitle] = useState("");
  const [error, setError] = useState("");
  const [pending, start] = useTransition();
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    start(async () => {
      const r = await createPage(title);
      if (!r.ok) return setError(r.error);
      rememberPlace();
      location.href = `/admin/edit?build=1&to=${encodeURIComponent(`/${r.value}`)}`;
    });
  };

  return (
    <>
      <button type="button" className="pn-btn" onClick={() => setOpen(true)}>
        עמוד חדש
      </button>
      <dialog ref={ref} className="pn-dialog" onClose={() => {
          setOpen(false);
          // הכתובת חוזרת לרגיל, כדי ש"עמוד חדש" בתפריט יפתח שוב
          if (initial) router.replace("/admin/pages", { scroll: false });
        }} aria-labelledby="np-h">
        <form onSubmit={submit}>
          <h2 id="np-h">עמוד חדש</h2>
          <label className="pn-field">
            <span className="pn-label">שם העמוד</span>
            <input className="pn-input" value={title} maxLength={80} required autoFocus onChange={(e) => setTitle(e.target.value)} placeholder="סדנה חדשה" />
          </label>
          {error && (
            <p className="pn-error" role="alert">
              {error}
            </p>
          )}
          <div className="pn-dialog__do">
            <button type="submit" className="pn-btn" disabled={pending}>
              {pending ? "פותחים..." : "לפתוח עמוד ריק"}
            </button>
            <button type="button" className="pn-btn pn-btn--quiet" onClick={() => setOpen(false)}>
              ביטול
            </button>
          </div>
        </form>
      </dialog>
    </>
  );
}

export function PageMenu({ id, name, published }: { id: number; name: string; published: boolean }) {
  const router = useRouter();
  const toast = useToast();
  const del = useDelete();
  const [pending, start] = useTransition();
  const run = (fn: () => Promise<{ ok: boolean; error?: string }>, done: string) =>
    start(async () => {
      const r = await fn();
      if (!r.ok) return toast({ text: r.error ?? "משהו השתבש", error: true });
      toast({ text: done });
      router.refresh();
    });
  return (
    <>
      <button type="button" className="pn-btn pn-btn--quiet pn-btn--small" disabled={pending} onClick={() => run(() => setPagePublished(id, !published), published ? "העמוד הוסתר" : "העמוד באתר")}>
        {published ? "הסתרה" : "פרסום"}
      </button>
      <button type="button" className="pn-btn pn-btn--quiet pn-btn--small" disabled={pending} onClick={() => run(() => duplicatePage(id), "נוצר עותק")}>
        שכפול
      </button>
      <button type="button" className="pn-btn pn-btn--danger pn-btn--small" disabled={pending} onClick={() => start(async () => void (await del({ kind: "page", id, name, run: () => deletePage(id) })))}>
        מחיקה
      </button>
    </>
  );
}
