/* eslint-disable @next/next/no-location-assign-relative-destination -- התצוגה קובעת עוגייה, וצריכה טעינת עמוד מלאה */
"use client";
/* גיבוי לכל יום, 30 יום אחורה, והאתר כמו שעלה לאוויר. נבנה לבד מההיסטוריה, בלי שצריך להפעיל כלום */
import { useEffect, useState, useTransition } from "react";
import { backupList, previewVersion, restoreVersion, type Backup } from "@/panel/live";
import { rememberPlace } from "@/panel/lib/place";
import { useToast } from "@/panel/ui/shell";

export default function Backups() {
  const toast = useToast();
  const [list, setList] = useState<Backup[] | null>(null);
  const [sure, setSure] = useState("");
  const [pending, start] = useTransition();
  useEffect(() => {
    backupList().then(setList);
  }, []);

  const view = (id: number) =>
    start(async () => {
      await previewVersion(id);
      rememberPlace();
      location.href = "/";
    });
  const restore = (b: Backup) =>
    start(async () => {
      const r = await restoreVersion(b.id!);
      setSure("");
      if (!r.ok) return toast({ text: r.error, error: true });
      toast({ text: b.launch ? "האתר חזר ליום שבו עלה לאוויר" : `האתר חזר ל-${b.date}`, action: { label: "לראות את האתר", href: "/" } });
      setList(await backupList());
    });

  if (!list) return <div className="pn-card pn-empty">טוענים...</div>;
  const launch = list.at(-1)!;
  const row = (b: Backup) => (
    <li key={b.key} className={`pn-row pn-bk${b.launch ? " is-launch" : ""}`}>
      <div className="pn-row__main">
        <span className="pn-row__t">{b.name}</span>
        <span className="pn-row__s">
          {b.date}
          {!b.launch && ` · ${b.changes === 0 ? "בלי שינויים" : b.changes === 1 ? "שינוי אחד" : `${b.changes} שינויים`}`}
          {b.launch && " · נשמר לתמיד"}
        </span>
      </div>
      <div className="pn-row__do">
        {b.id === null ? (
          <span className="pn-hint">כמו האתר עכשיו</span>
        ) : sure === b.key ? (
          <>
            <span className="pn-hint">כל האתר יחזור לשם. אפשר יהיה לבטל.</span>
            <button type="button" className="pn-btn pn-btn--small" onClick={() => restore(b)} disabled={pending}>
              {pending ? "משחזרים..." : "כן, לשחזר"}
            </button>
            <button type="button" className="pn-btn pn-btn--quiet pn-btn--small" onClick={() => setSure("")} disabled={pending}>
              ביטול
            </button>
          </>
        ) : (
          <>
            <button type="button" className="pn-btn pn-btn--quiet pn-btn--small" onClick={() => view(b.id!)} disabled={pending}>
              לראות
            </button>
            <button type="button" className="pn-btn pn-btn--ghost pn-btn--small" onClick={() => setSure(b.key)} disabled={pending}>
              לשחזר
            </button>
          </>
        )}
      </div>
    </li>
  );
  return (
    <>
      <p className="pn-hint pn-bk__tip">לכל יום שמור האתר כולו, כמו שהיה בסוף היום: טקסטים, תמונות, עמודים, סוגי תוכן ועיצוב. פניות ומנהלים לא משתנים בשחזור.</p>
      <ul className="pn-rows">
        {row(launch)}
        {list.slice(0, -1).map(row)}
      </ul>
    </>
  );
}
