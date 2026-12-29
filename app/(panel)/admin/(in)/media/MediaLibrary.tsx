"use client";
import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { shrink } from "@/panel/edit/resize";
import type { Media } from "@/panel/lib/types";
import { uploadMedia } from "@/panel/live";
import { saveMediaAlt } from "@/panel/actions";
import { useToast } from "@/panel/ui/shell";

export default function MediaLibrary({ items }: { items: Media[] }) {
  const router = useRouter();
  const toast = useToast();
  const ref = useRef<HTMLDialogElement>(null);
  const [sel, setSel] = useState<Media | null>(null);
  const [alt, setAlt] = useState("");
  const [busy, setBusy] = useState("");
  const [drag, setDrag] = useState(false);
  const [pending, start] = useTransition();

  async function upload(files: FileList | null) {
    if (!files?.length) return;
    let ok = 0;
    for (const [i, file] of [...files].entries()) {
      if (!/^image\/(webp|jpeg|png)$/.test(file.type)) {
        toast({ text: `${file.name}: רק jpg, png או webp`, error: true });
        continue;
      }
      setBusy(`מעלה ${i + 1} מתוך ${files.length}...`);
      try {
        const s = await shrink(file);
        const fd = new FormData();
        fd.set("file", s.file);
        fd.set("width", String(s.width));
        fd.set("height", String(s.height));
        const r = await uploadMedia(fd);
        if (!r.ok) throw new Error(r.error);
        ok++;
      } catch (e) {
        toast({ text: `${file.name}: ${e instanceof Error && e.message ? e.message : "ההעלאה נכשלה"}`, error: true });
      }
    }
    setBusy("");
    if (ok) toast({ text: ok === 1 ? "התמונה הועלתה" : `${ok} תמונות הועלו` });
    router.refresh();
  }

  return (
    <>
      <div>
        <label
          className={`pn-add${drag ? " is-over" : ""}`}
          style={{ display: "block", cursor: "pointer", marginBottom: 16, background: drag ? "#f2f6ff" : undefined }}
          onDragOver={(e) => (e.preventDefault(), setDrag(true))}
          onDragLeave={() => setDrag(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDrag(false);
            upload(e.dataTransfer.files);
          }}
        >
          <b>{busy || "גוררים לכאן תמונות, או לוחצים לבחירה"}</b>
          <span className="pn-hint" style={{ display: "block" }}>
            אפשר כמה בבת אחת. jpg, png או webp
          </span>
          <input type="file" multiple accept="image/webp,image/jpeg,image/png" className="sr-only" disabled={!!busy} onChange={(e) => upload(e.target.files).finally(() => (e.target.value = ""))} />
        </label>
        {items.length === 0 ? (
          <div className="pn-card pn-empty">עוד אין תמונות.</div>
        ) : (
          <ul className="pn-media">
            {items.map((m) => (
              <li key={m.url}>
                <button
                  type="button"
                  aria-haspopup="dialog"
                  onClick={() => {
                    setSel(m);
                    setAlt(m.alt);
                    ref.current?.showModal();
                  }}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={m.url} alt="" loading="lazy" />
                  <span>{m.name || "תמונה"}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
      <dialog ref={ref} className="pn-dialog" aria-labelledby="md-h" onClose={() => setSel(null)} onClick={(e) => e.target === e.currentTarget && e.currentTarget.close()}>
        {sel && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              start(async () => {
                const r = await saveMediaAlt(sel.url, alt);
                if (!r.ok) return toast({ text: r.error, error: true });
                ref.current?.close();
                toast({ text: "נשמר" });
                router.refresh();
              });
            }}
          >
            <h2 id="md-h">{sel.name || "תמונה"}</h2>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img className="pn-media__big" src={sel.url} alt="" />
            <p className="pn-hint" style={{ margin: "0 0 14px" }}>
              {sel.width ? `${sel.width}×${sel.height} · ` : ""}
              <span dir="ltr">{sel.url}</span>
            </p>
            <label className="pn-field">
              <span className="pn-label">
                תיאור התמונה <small>לעיוורים ולגוגל</small>
              </span>
              <textarea className="pn-input" rows={2} maxLength={160} value={alt} onChange={(e) => setAlt(e.target.value)} placeholder="מה רואים בתמונה, במשפט אחד" />
            </label>
            <div className="pn-dialog__do">
              <button type="submit" className="pn-btn" disabled={pending || alt === sel.alt}>
                {pending ? "שומרים..." : "שמירה"}
              </button>
              <button type="button" className="pn-btn pn-btn--quiet" onClick={() => ref.current?.close()}>
                סגירה
              </button>
            </div>
          </form>
        )}
      </dialog>
    </>
  );
}
