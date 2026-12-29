/* eslint-disable @next/next/no-location-assign-relative-destination -- יציאה מהתצוגה צריכה טעינת עמוד מלאה, אחרת הסרגל נשאר */
"use client";
/* כשצופים בגרסה ישנה: פס למעלה שאומר מה רואים, ושני כפתורים - לשחזר אותה, או לחזור להווה */
import { useState, useTransition } from "react";
import { previewVersion, restoreVersion } from "@/panel/live";
import { BUILD } from "@/panel/lib/build-frame";
import { when } from "@/panel/lib/types";
import History from "./History";
import "./edit.css";

type V = { id: number; label: string; created_at: string; user_name: string };

export default function PreviewBar({ version }: { version: V }) {
  const [pending, start] = useTransition();
  const [confirm, setConfirm] = useState(false);
  const [error, setError] = useState("");
  // בתוך העורך: החלון הוא רק התצוגה, ויוצאים ממנו עם כל המסך
  const [inside] = useState(() => window.name === BUILD);
  const [list, setList] = useState(!inside);
  const go = () => ((inside ? window.top! : window).location.href = (inside ? "/admin/edit?build=1&to=" : "/admin/edit?to=") + encodeURIComponent(location.pathname));

  const back = () =>
    start(async () => {
      await previewVersion(null);
      go();
    });

  const restore = () =>
    start(async () => {
      const r = await restoreVersion(version.id);
      if (!r.ok) return setError(r.error);
      go();
    });

  return (
    <>
      <div className="pnx-preview" role="region" aria-label="תצוגה של גרסה קודמת">
        <p className="pnx-preview__what">
          <b>צופים בגרסה מ-{when(version.created_at)}</b>
          <span>
            {version.label}
            {version.user_name ? ` · ${version.user_name}` : ""}
          </span>
        </p>
        <div className="pnx-preview__do">
          {confirm ? (
            <>
              <span className="pnx-preview__ask">האתר יחזור להיראות ככה. גם את השחזור אפשר לבטל מההיסטוריה.</span>
              <button type="button" className="pnx-btn" onClick={restore} disabled={pending}>
                {pending ? "משחזרים..." : "כן, לשחזר"}
              </button>
              <button type="button" className="pnx-btn pnx-btn--ghost" onClick={() => setConfirm(false)} disabled={pending}>
                ביטול
              </button>
            </>
          ) : (
            <>
              <button type="button" className="pnx-btn" onClick={() => setConfirm(true)}>
                לשחזר את הגרסה הזו
              </button>
              <button type="button" className="pnx-btn pnx-btn--ghost" onClick={back} disabled={pending}>
                חזרה לגרסה הנוכחית
              </button>
              <button type="button" className="pnx-btn pnx-btn--ghost" onClick={() => setList((x) => !x)} aria-expanded={list}>
                {list ? "הסתרת הרשימה" : "כל הגרסאות"}
              </button>
            </>
          )}
        </div>
        {error && (
          <p className="pnx-error" role="alert">
            {error}
          </p>
        )}
      </div>
      <History open={list} onClose={() => setList(false)} activeId={version.id} />
    </>
  );
}
