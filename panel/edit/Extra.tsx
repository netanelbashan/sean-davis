"use client";
/* מה שקיים רק במצב עריכה: שורה חדשה ברשימה, ותוכן חופשי שכותבים על העמוד. נטען רק אצל מנהל */
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import RichEditor from "@/panel/ui/RichEditor";
import { saveRich } from "@/panel/live";
import { frameStore } from "@/panel/lib/build-frame";
import { parseKey } from "@/panel/lib/keys";
import type { RichDoc } from "@/panel/lib/types";
import { E, type Tag } from "./Content";

/** "+ שלב" בסוף הרשימה. Enter שומר ופותח עוד שורה, יציאה מהשורה סוגרת */
export function Add({ k, count, label, as, className, multi }: { k: string; count: number; label: string; as?: Tag; className?: string; multi?: boolean }) {
  const box = useRef<HTMLSpanElement>(null);
  const [open, setOpen] = useState(false);
  const [again, setAgain] = useState(false);
  const [last, setLast] = useState(count);
  if (last !== count) {
    setLast(count);
    if (!again) setOpen(false);
  }
  useEffect(() => {
    const b = box.current;
    if (!open || !b) return;
    const el = b.querySelector("[data-k]");
    if (el) document.dispatchEvent(new CustomEvent("pnx:start", { detail: el }));
    const end = (e: Event) => {
      const d = (e as CustomEvent<{ by: string; changed: boolean }>).detail;
      if (d.changed) setAgain(d.by === "enter");
      else setOpen(false);
    };
    b.addEventListener("pnx:end", end);
    return () => b.removeEventListener("pnx:end", end);
  }, [open, count]);
  return (
    <span ref={box} className="pnx-add" data-pnx-add>
      {open ? (
        <E key={count} k={`${k}.${count}`} v="" as={as} className={className} multi={multi} label={label} />
      ) : (
        <button type="button" className="pnx-addbtn" onClick={() => setOpen(true)}>
          + {label}
        </button>
      )}
    </span>
  );
}

/** מאמר חופשי: לוחצים עליו, והוא הופך לעורך באותו מקום. נשמר לבד */
export function Rich({ k, doc, label, children }: { k: string; doc: RichDoc | null; label: string; children: React.ReactNode }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [state, setState] = useState("");
  const [at, setAt] = useState({ x: 0, y: 0 });
  const box = useRef<HTMLDivElement>(null);
  const t = useRef<ReturnType<typeof setTimeout>>(undefined);
  const next = useRef<{ doc: RichDoc | null } | null>(null);

  const flush = async () => {
    clearTimeout(t.current);
    const n = next.current;
    if (!n) return true;
    next.current = null;
    setState("שומרים...");
    // בעורך, טקסט של אלמנט נשמר יחד עם כל העמוד
    const p = parseKey(k);
    const store = frameStore();
    if (store && p?.t === "page" && p.block) {
      store.setField(p.block, { field: p.field }, n.doc, k);
      setState("נשמר");
      return true;
    }
    const r = await saveRich(k, n.doc).catch(() => ({ ok: false as const, error: "אין חיבור" }));
    if (!r.ok) next.current ??= n;
    setState(r.ok ? "נשמר" : `לא נשמר: ${r.error}`);
    return r.ok;
  };

  const done = async () => {
    const wrote = !!next.current || !!state;
    if (!(await flush())) return;
    setState("");
    setOpen(false);
    if (wrote && !frameStore()) router.refresh();
  };

  // לוחצים מחוץ לטקסט: סיימנו
  const end = useRef(done);
  const write = useRef(flush);
  useEffect(() => {
    end.current = done;
    write.current = flush;
  });
  useEffect(() => {
    if (!open) return;
    const off = (e: PointerEvent) => !box.current?.contains(e.target as Node) && end.current();
    // לחצו על הפאנל שליד: שומרים מה שכבר נכתב, וממשיכים מאותה נקודה כשחוזרים
    const blur = () => void write.current();
    document.addEventListener("pointerdown", off);
    window.addEventListener("blur", blur);
    return () => {
      document.removeEventListener("pointerdown", off);
      window.removeEventListener("blur", blur);
    };
  }, [open]);

  useEffect(() => {
    const leave = (e: BeforeUnloadEvent) => {
      if (next.current) e.preventDefault();
    };
    window.addEventListener("beforeunload", leave);
    return () => window.removeEventListener("beforeunload", leave);
  }, []);

  if (!open)
    return (
      <div
        className="pnx-richview pnx-ui"
        role="button"
        tabIndex={0}
        aria-label={`עריכה: ${label}`}
        onClickCapture={(e) => {
          if (document.documentElement.classList.contains("pnx-mode-browse")) return;
          e.preventDefault();
          e.stopPropagation();
          setAt({ x: e.clientX, y: e.clientY - e.currentTarget.getBoundingClientRect().top });
          setOpen(true);
        }}
        onKeyDown={(e) => e.key === "Enter" && setOpen(true)}
      >
        {children ?? <span className="pnx-richview__none">+ {label}</span>}
      </div>
    );
  return (
    <div
      ref={box}
      className="pnx-rich pnx-ui"
      onKeyDown={(e) => {
        if (e.key !== "Escape" || (e.target as HTMLElement).closest("dialog, input")) return;
        e.stopPropagation();
        done();
      }}
    >
      <RichEditor
        value={doc}
        at={at}
        placeholder="כותבים כאן..."
        onChange={(d) => {
          next.current = { doc: d };
          clearTimeout(t.current);
          t.current = setTimeout(flush, 900);
        }}
      />
      <div className="pnx-rich__do">
        <button
          type="button"
          className="pnx-btn pnx-btn--small"
          onClick={done}
        >
          סיום
        </button>
        <span role="status">{state || "נשמר לבד"}</span>
      </div>
    </div>
  );
}
