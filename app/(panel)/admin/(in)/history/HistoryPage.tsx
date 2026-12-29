/* eslint-disable @next/next/no-location-assign-relative-destination -- כניסה לעריכה ויציאה ממנה קובעות עוגייה, וצריכות טעינת עמוד מלאה */
"use client";
import { useEffect, useState, useTransition } from "react";
import ChangeLines from "@/panel/edit/ChangeLines";
import { groupHistory } from "@/panel/lib/changes";
import { rememberPlace } from "@/panel/lib/place";
import Backups from "./Backups";
import { pinVersion, previewVersion, versionList, type VersionItem } from "@/panel/live";

const SOURCE: Record<string, string> = { live: "בלייב", panel: "בפאנל", claude: "קלוד", restore: "שחזור", start: "" };

export default function HistoryPage({ first = "all" }: { first?: "all" | "backups" }) {
  const [tab, setTab] = useState<"all" | "backups" | "pinned">(first);
  const [items, setItems] = useState<VersionItem[] | null>(null);
  const [more, setMore] = useState(false);
  const [pending, start] = useTransition();

  useEffect(() => {
    if (tab === "backups") return;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setItems(null);
    versionList({ pinned: tab === "pinned" }).then((l) => {
      setItems(l);
      setMore(l.length === 40);
    });
  }, [tab]);

  const loadMore = async () => {
    const l = await versionList({ pinned: tab === "pinned", before: items?.at(-1)?.id });
    setItems((c) => [...(c ?? []), ...l]);
    setMore(l.length === 40);
  };

  const view = (id: number) =>
    start(async () => {
      await previewVersion(id);
      rememberPlace();
      location.href = "/";
    });

  const [naming, setNaming] = useState<number | null>(null);
  const set = (id: number, pinned: boolean, pinName: string) => {
    setItems((c) => c?.map((x) => (x.id === id ? { ...x, pinned, pinName } : x)) ?? null);
    return pinVersion(id, pinned, pinName);
  };
  const pin = (v: VersionItem) => {
    setNaming(v.pinned ? null : v.id);
    set(v.id, !v.pinned, "");
  };

  return (
    <>
      <div className="pn-tools">
        <div className="pn-cut" role="group" aria-label="סינון">
          <button type="button" aria-pressed={tab === "all"} onClick={() => setTab("all")}>
            כל השינויים
          </button>
          <button type="button" aria-pressed={tab === "backups"} onClick={() => setTab("backups")}>
            גיבויים
          </button>
          <button type="button" aria-pressed={tab === "pinned"} onClick={() => setTab("pinned")}>
            בסימניה
          </button>
        </div>
      </div>
      {tab === "backups" ? (
        <Backups />
      ) : !items ? (
        <div className="pn-card pn-empty">טוענים...</div>
      ) : items.length === 0 ? (
        <div className="pn-card pn-empty">{tab === "pinned" ? "עוד אין גרסאות בסימניה. לוחצים על הכוכב ליד גרסה כדי לשמור אותה." : "עוד אין שינויים."}</div>
      ) : (
        <ul className="pn-rows" aria-busy={pending}>
          {groupHistory(items).map(({ head: v, where, changes }) => (
            <li key={v.id} className="pn-row">
              <div className="pn-row__main">
                {naming === v.id && (
                  <input
                    className="pn-input pn-pinname"
                    autoFocus
                    maxLength={60}
                    placeholder="שם לגרסה, לא חובה"
                    aria-label="שם לגרסה"
                    onKeyDown={(e) => (e.key === "Enter" || e.key === "Escape") && e.currentTarget.blur()}
                    onBlur={(e) => {
                      setNaming(null);
                      if (e.target.value.trim()) set(v.id, true, e.target.value.trim());
                    }}
                  />
                )}
                {v.pinName && <span style={{ fontSize: 12, fontWeight: 700, color: "#b07800" }}>{v.pinName}</span>}
                <span className="pn-row__t">{where || v.label}</span>
                <span className="pn-row__s">{[v.who, SOURCE[v.source], v.ago].filter(Boolean).join(" · ")}</span>
                {changes.length > 0 && <ChangeLines changes={changes} max={4} />}
              </div>
              <div className="pn-row__do">
                <button type="button" className="pn-icon" aria-pressed={v.pinned} aria-label={v.pinned ? "הוצאה מהסימניה" : "שמירה בסימניה"} title={v.pinned ? "הוצאה מהסימניה" : "שמירה בסימניה"} onClick={() => pin(v)} style={{ color: v.pinned ? "#e0a800" : undefined, fontSize: 18 }}>
                  {v.pinned ? "★" : "☆"}
                </button>
                <button type="button" className="pn-btn pn-btn--ghost pn-btn--small" onClick={() => view(v.id)} disabled={pending}>
                  לראות ולשחזר
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
      {more && tab !== "backups" && (
        <button type="button" className="pn-btn pn-btn--ghost" style={{ marginTop: 12 }} onClick={loadMore}>
          גרסאות קודמות
        </button>
      )}
    </>
  );
}
