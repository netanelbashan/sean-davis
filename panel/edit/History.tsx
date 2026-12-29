"use client";
/*
 * ההיסטוריה, כמו בלאבאבל: כל שינוי הוא שורה. לוחצים על שורה והאתר מוצג כפי שהיה אז,
 * ומשם אפשר לשחזר. כוכב שומר גרסה בסימניה, וגרסה מסומנת לא נמחקת אף פעם.
 */
import { useCallback, useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { pinVersion, previewVersion, versionList, type VersionItem } from "@/panel/live";
import { groupHistory } from "@/panel/lib/changes";
import ChangeLines from "./ChangeLines";

const SOURCE: Record<string, string> = { live: "בלייב", panel: "בפאנל", claude: "קלוד", restore: "שחזור", start: "" };

export default function History({ open, onClose, activeId, onView }: { open: boolean; onClose: () => void; activeId?: number; onView?: () => void }) {
  const router = useRouter();
  const [tab, setTab] = useState<"all" | "pinned">("all");
  const [items, setItems] = useState<VersionItem[] | null>(null);
  const [more, setMore] = useState(true);
  const [naming, setNaming] = useState<number | null>(null);
  const [name, setName] = useState("");
  const [pending, start] = useTransition();

  const load = useCallback(
    async (reset: boolean) => {
      const before = reset ? undefined : items?.at(-1)?.id;
      const list = await versionList({ pinned: tab === "pinned", before });
      setItems((cur) => (reset ? list : [...(cur ?? []), ...list]));
      setMore(list.length === 40);
    },
    [tab, items]
  );

  useEffect(() => {
    // טוען כשהמגירה נפתחת. הרשימה נכתבת אחרי שהבקשה חוזרת
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (open) load(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, tab]);

  useEffect(() => {
    if (!open) return;
    const k = (e: KeyboardEvent) => e.key === "Escape" && naming === null && onClose();
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [open, onClose, naming]);

  const view = (id: number) =>
    start(async () => {
      await previewVersion(id);
      if (onView) onView();
      else router.refresh();
    });

  const pin = async (v: VersionItem, on: boolean, pinName = "") => {
    setItems((cur) => cur?.map((x) => (x.id === v.id ? { ...x, pinned: on, pinName } : x)) ?? null);
    await pinVersion(v.id, on, pinName);
    if (tab === "pinned" && !on) setItems((cur) => cur?.filter((x) => x.id !== v.id) ?? null);
  };

  if (!open) return null;
  return (
    <aside className="pnx-history" aria-label="היסטוריית גרסאות" aria-busy={pending}>
      <div className="pnx-history__head">
        <h2>היסטוריה</h2>
        <button type="button" className="pnx-x" onClick={onClose} aria-label="סגירת ההיסטוריה">
          ×
        </button>
      </div>
      <div className="pnx-tabs" role="tablist">
        <button type="button" role="tab" aria-selected={tab === "all"} onClick={() => setTab("all")}>
          כל השינויים
        </button>
        <button type="button" role="tab" aria-selected={tab === "pinned"} onClick={() => setTab("pinned")}>
          בסימניה
        </button>
      </div>
      <p className="pnx-history__tip">לוחצים על שינוי כדי לראות את האתר כמו שהיה אז. משם אפשר לשחזר.</p>

      {!items ? (
        <p className="pnx-muted">טוענים...</p>
      ) : items.length === 0 ? (
        <p className="pnx-muted">{tab === "pinned" ? "עוד לא שמרתם גרסה בסימניה. לוחצים על הכוכב ליד גרסה." : "עוד אין שינויים. כל עריכה תופיע כאן."}</p>
      ) : (
        <ol className="pnx-history__list">
          {groupHistory(items).map(({ head: v, rows, where, changes }) => (
            <li key={v.id} className={`${rows.some((x) => x.id === activeId) ? "is-active" : ""}${v.pinned ? " is-pinned" : ""}`}>
              <button type="button" className="pnx-ver" onClick={() => view(v.id)} aria-current={rows.some((x) => x.id === activeId) ? "true" : undefined}>
                {v.pinName && <span className="pnx-ver__pin">{v.pinName}</span>}
                <span className="pnx-ver__label">{where || v.label}</span>
                {changes.length > 0 && <ChangeLines changes={changes} />}
                <span className="pnx-ver__meta">
                  {[v.who, SOURCE[v.source], v.ago].filter(Boolean).join(" · ")}
                  <time className="pnx-ver__at"> {v.at}</time>
                </span>
              </button>
              {naming === v.id ? (
                <form
                  className="pnx-ver__name"
                  onSubmit={(e) => {
                    e.preventDefault();
                    pin(v, true, name);
                    setNaming(null);
                  }}
                >
                  <input
                    className="pnx-input"
                    autoFocus
                    maxLength={60}
                    placeholder="שם לגרסה (לא חובה)"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    onKeyDown={(e) => e.key === "Escape" && (e.stopPropagation(), setNaming(null))}
                    aria-label="שם לגרסה"
                  />
                  <button type="submit" className="pnx-btn pnx-btn--small">
                    שמירה
                  </button>
                </form>
              ) : (
                <button
                  type="button"
                  className="pnx-star"
                  aria-pressed={v.pinned}
                  aria-label={v.pinned ? "הוצאה מהסימניה" : "שמירה בסימניה"}
                  title={v.pinned ? "הוצאה מהסימניה" : "שמירה בסימניה"}
                  onClick={() => {
                    if (v.pinned) pin(v, false);
                    else {
                      setName("");
                      setNaming(v.id);
                    }
                  }}
                >
                  <svg viewBox="0 0 24 24" aria-hidden width="18" height="18">
                    <path d="M12 3.5l2.6 5.3 5.9.9-4.2 4.1 1 5.8L12 16.9l-5.3 2.7 1-5.8-4.2-4.1 5.9-.9z" />
                  </svg>
                </button>
              )}
            </li>
          ))}
        </ol>
      )}
      {items && more && items.length > 0 && (
        <button type="button" className="pnx-btn pnx-btn--ghost pnx-history__more" onClick={() => load(false)}>
          גרסאות קודמות
        </button>
      )}
    </aside>
  );
}
