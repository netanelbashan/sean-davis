"use client";
/*
 * בחירת תמונה: מעלים חדשה או בוחרים מהספרייה. משותף לעריכה בלייב ולפאנל.
 * חלון אמיתי (dialog): הפוקוס נשאר בתוכו, Esc סוגר, והפוקוס חוזר למקום שממנו נפתח.
 */
import { useEffect, useRef, useState } from "react";
import { mediaList, uploadMedia } from "@/panel/live";
import { shrink } from "./resize";
import "./edit.css";
import type { Media } from "@/panel/lib/types";

type Props = { current?: string; title?: string; onPick: (url: string) => void | Promise<void>; onClose: () => void };

export default function ImagePicker({ current, title = "החלפת תמונה", onPick, onClose }: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  const [tab, setTab] = useState<"upload" | "library">("upload");
  const [items, setItems] = useState<Media[] | null>(null);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [drag, setDrag] = useState(false);
  const [q, setQ] = useState("");

  // בפיתוח React מפעיל את זה פעמיים, והסגירה הראשונה מגיעה באיחור. לכן onClose בודק שהחלון באמת סגור
  useEffect(() => {
    const d = ref.current!;
    d.showModal();
    return () => d.close();
  }, []);

  useEffect(() => {
    if (tab === "library" && !items) mediaList().then(setItems, () => setError("הספרייה לא נטענה"));
  }, [tab, items]);

  async function upload(file: File | undefined) {
    if (!file) return;
    if (!/^image\/(webp|jpeg|png)$/.test(file.type)) return setError("רק תמונות jpg, png או webp");
    setError("");
    setBusy("מקטינים את התמונה...");
    try {
      const s = await shrink(file);
      setBusy("מעלים...");
      const fd = new FormData();
      fd.set("file", s.file);
      fd.set("width", String(s.width));
      fd.set("height", String(s.height));
      const r = await uploadMedia(fd);
      if (!r.ok) throw new Error(r.error);
      setBusy("שומרים...");
      await onPick(r.value);
    } catch (e) {
      setError(e instanceof Error ? e.message : "ההעלאה נכשלה");
      setBusy("");
    }
  }

  async function pick(url: string) {
    setBusy("שומרים...");
    await onPick(url);
  }

  const shown = (items ?? []).filter((m) => !q || m.name.includes(q) || m.alt.includes(q));

  return (
    <dialog ref={ref} className="pnx-dialog pnx-picker" onClose={() => !ref.current?.open && onClose()} onCancel={onClose} aria-labelledby="pnx-picker-h">
      <div className="pnx-dialog__head">
        <h2 id="pnx-picker-h">{title}</h2>
        <button type="button" className="pnx-x" onClick={onClose} aria-label="סגירה">
          ×
        </button>
      </div>
      <div className="pnx-tabs" role="tablist">
        <button type="button" role="tab" aria-selected={tab === "upload"} onClick={() => setTab("upload")}>
          העלאה
        </button>
        <button type="button" role="tab" aria-selected={tab === "library"} onClick={() => setTab("library")}>
          מהספרייה
        </button>
      </div>

      {tab === "upload" ? (
        <label
          className={`pnx-drop${drag ? " is-over" : ""}`}
          onDragOver={(e) => {
            e.preventDefault();
            setDrag(true);
          }}
          onDragLeave={() => setDrag(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDrag(false);
            upload(e.dataTransfer.files[0]);
          }}
        >
          {current && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={current} alt="" className="pnx-drop__now" />
          )}
          <span className="pnx-drop__t">{busy || "גוררים לכאן תמונה, או לוחצים לבחירה"}</span>
          <span className="pnx-drop__s">jpg, png או webp. התמונה מוקטנת אוטומטית לפני ההעלאה</span>
          <input type="file" accept="image/webp,image/jpeg,image/png" className="sr-only" disabled={!!busy} onChange={(e) => upload(e.target.files?.[0])} />
        </label>
      ) : (
        <div className="pnx-lib">
          <input className="pnx-input" type="search" placeholder="חיפוש בספרייה" value={q} onChange={(e) => setQ(e.target.value)} aria-label="חיפוש בספרייה" />
          {!items ? (
            <p className="pnx-muted">טוענים...</p>
          ) : shown.length === 0 ? (
            <p className="pnx-muted">{q ? "לא נמצאו תמונות" : "עוד אין תמונות בספרייה"}</p>
          ) : (
            <ul className="pnx-lib__grid">
              {shown.map((m) => (
                <li key={m.url}>
                  <button type="button" className={m.url === current ? "is-on" : ""} onClick={() => pick(m.url)} disabled={!!busy} aria-label={m.name || "תמונה"}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={m.url} alt="" loading="lazy" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
      {error && (
        <p className="pnx-error" role="alert">
          {error}
        </p>
      )}
    </dialog>
  );
}
