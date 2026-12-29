"use client";
/*
 * רשימה שעורכים שורה-שורה (יתרונות, שלבים). Enter פותח שורה חדשה, Backspace בשורה ריקה מוחק אותה,
 * החצים מזיזים שורה למעלה ולמטה. הדבקה של כמה שורות מתפצלת לשורות נפרדות.
 */
import { useEffect, useRef } from "react";

type Props = { items: string[]; onChange: (v: string[]) => void; multi?: boolean; placeholder: string; addLabel: string; label: string };

export default function ListEditor({ items, onChange, multi, placeholder, addLabel, label }: Props) {
  const refs = useRef<(HTMLInputElement | HTMLTextAreaElement | null)[]>([]);
  const focusNext = useRef<number | null>(null);
  const rows = items.length ? items : [""];

  useEffect(() => {
    if (focusNext.current !== null) {
      refs.current[focusNext.current]?.focus();
      focusNext.current = null;
    }
  });

  const set = (next: string[], focus?: number) => {
    if (focus !== undefined) focusNext.current = focus;
    onChange(next);
  };
  const move = (i: number, d: -1 | 1) => {
    const j = i + d;
    if (j < 0 || j >= rows.length) return;
    const n = [...rows];
    [n[i], n[j]] = [n[j], n[i]];
    set(n, j);
  };

  return (
    <div>
      <ol className="pn-list" aria-label={label}>
        {rows.map((v, i) => {
          const common = {
            ref: (el: HTMLInputElement | HTMLTextAreaElement | null) => {
              refs.current[i] = el;
            },
            className: "pn-input",
            value: v,
            placeholder: i === 0 ? placeholder : "",
            "aria-label": `${label} ${i + 1}`,
            onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => set(rows.map((x, k) => (k === i ? e.target.value : x))),
            onKeyDown: (e: React.KeyboardEvent) => {
              if (e.key === "Enter" && (!multi || e.ctrlKey || e.metaKey)) {
                e.preventDefault();
                set([...rows.slice(0, i + 1), "", ...rows.slice(i + 1)], i + 1);
              } else if (e.key === "Backspace" && !v && rows.length > 1) {
                e.preventDefault();
                set(rows.filter((_, k) => k !== i), Math.max(0, i - 1));
              } else if (e.altKey && e.key === "ArrowUp") {
                e.preventDefault();
                move(i, -1);
              } else if (e.altKey && e.key === "ArrowDown") {
                e.preventDefault();
                move(i, 1);
              }
            },
            onPaste: (e: React.ClipboardEvent) => {
              const t = e.clipboardData.getData("text/plain");
              if (!t.includes("\n") || multi) return;
              e.preventDefault();
              const parts = t.split(/\r?\n/).map((s) => s.trim()).filter(Boolean);
              set([...rows.slice(0, i), ...(v ? [v] : []), ...parts, ...rows.slice(i + 1)], i + parts.length - (v ? 0 : 1));
            },
          };
          return (
            <li key={i}>
              <span className="pn-list__n" aria-hidden>
                {i + 1}
              </span>
              {multi ? <textarea {...common} rows={2} style={{ minHeight: 0 }} /> : <input {...common} />}
              <span className="pn-list__do">
                <button type="button" className="pn-icon" onClick={() => move(i, -1)} disabled={i === 0} aria-label="להזיז למעלה" title="למעלה (Alt+↑)">
                  ↑
                </button>
                <button type="button" className="pn-icon" onClick={() => move(i, 1)} disabled={i === rows.length - 1} aria-label="להזיז למטה" title="למטה (Alt+↓)">
                  ↓
                </button>
                <button type="button" className="pn-icon" onClick={() => set(rows.filter((_, k) => k !== i), Math.max(0, i - 1))} aria-label="מחיקת השורה" title="מחיקה">
                  ×
                </button>
              </span>
            </li>
          );
        })}
      </ol>
      <button type="button" className="pn-linkbtn" style={{ marginTop: 8, marginInlineStart: 22 }} onClick={() => set([...rows, ""], rows.length)}>
        + {addLabel}
      </button>
    </div>
  );
}
