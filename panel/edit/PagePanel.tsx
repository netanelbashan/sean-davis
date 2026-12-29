/* eslint-disable @next/next/no-location-assign-relative-destination -- כניסה לעריכה ויציאה ממנה קובעות עוגייה, וצריכות טעינת עמוד מלאה */
"use client";
/* "פרטים" בסרגל העריכה: מה שלא כתוב על העמוד - פרסום, סוג, כתובת, שכפול ומחיקה */
import { useState, useTransition } from "react";
import { deleteItem, deletePage, duplicateItem } from "@/panel/actions";
import { saveField, setItemSlug, type PageInfo } from "@/panel/live";
import { leaveToast } from "@/panel/lib/place";

export default function PagePanel({ info, onPublish, onChange, onError }: { info: PageInfo; onPublish: () => void; onChange: () => void; onError: (e: string) => void }) {
  const [slug, setSlug] = useState(info.slug);
  const [pending, start] = useTransition();
  const list = info.kind === "item" ? `/admin/content${info.base.slice(0, -1)}` : "/admin/pages";

  const saveSlug = () =>
    slug !== info.slug &&
    start(async () => {
      const r = await setItemSlug(info.id, slug.replace(/^-|-$/g, ""));
      if (!r.ok) {
        setSlug(info.slug);
        return onError(r.error);
      }
      window.location.replace(r.value);
    });

  return (
    <div className="pnx-info" aria-busy={pending}>
      <label className="pnx-switch">
        <input type="checkbox" role="switch" checked={info.published} onChange={onPublish} />
        <span>{info.published ? "מופיע באתר" : "טיוטה, רק אתם רואים"}</span>
      </label>

      {info.picks.map((p) => (
        <div key={p.key} role="group" aria-label={p.label}>
          <p className="pnx-pages__g">{p.label}</p>
          <div className="pnx-chips">
            {p.options.map((o) => (
              <button
                key={o}
                type="button"
                aria-pressed={o === p.value}
                disabled={pending}
                onClick={() =>
                  start(async () => {
                    const r = await saveField(`item:${info.id}:${p.key}`, o);
                    if (r.ok) onChange();
                    else onError(r.error);
                  })
                }
              >
                {o}
              </button>
            ))}
          </div>
        </div>
      ))}

      {info.kind === "item" ? (
        <label>
          <span className="pnx-pages__g">הכתובת, באנגלית</span>
          <input
            className="pnx-input"
            dir="ltr"
            value={slug}
            maxLength={60}
            onChange={(e) => setSlug(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, "-").replace(/-+/g, "-"))}
            onBlur={saveSlug}
            onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
          />
        </label>
      ) : (
        <a className="pnx-btn pnx-btn--ghost pnx-btn--small" href={`/admin/edit?build=1&to=/${info.slug}`}>
          להוסיף ולסדר אזורים
        </a>
      )}

      <div className="pnx-info__do">
        {info.kind === "item" && (
          <button
            type="button"
            disabled={pending}
            onClick={() =>
              start(async () => {
                const r = await duplicateItem(info.id);
                if (!r.ok) return onError(r.error);
                window.location.href = `${list}/${r.value}`;
              })
            }
          >
            שכפול
          </button>
        )}
        <button
          type="button"
          className="is-del"
          disabled={pending}
          onClick={() =>
            start(async () => {
              const r = await (info.kind === "item" ? deleteItem : deletePage)(info.id);
              if (!r.ok) return onError(r.error);
              leaveToast({ text: `"${info.name}" נמחק`, undo: { kind: info.kind, id: info.id } });
              window.location.href = list;
            })
          }
        >
          מחיקה
        </button>
      </div>
    </div>
  );
}
