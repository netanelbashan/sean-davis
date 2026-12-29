"use client";
/*
 * הגדרות של סוג תוכן: איך קוראים לו, איזה אייקון, ואילו שדות יש לכל פריט.
 * שדה ראשון הוא תמיד השם של הפריט. שינוי שדות לא מוחק מידע מפריטים קיימים עד שהם נשמרים מחדש.
 */
import { useState, useTransition, useRef } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  FIELD_KINDS,
  TYPE_ICONS,
  type ContentType,
  type ItemFieldKind,
  type TypeField,
} from "@/panel/lib/content";
import { deleteType, saveType } from "@/panel/actions";
import { SaveState, useAutoSave, useDelete, useToast } from "@/panel/ui/shell";
import { Icon } from "@/panel/ui/icons";

const KINDS = Object.entries(FIELD_KINDS) as [
  ItemFieldKind,
  (typeof FIELD_KINDS)[ItemFieldKind],
][];
const blank: Omit<ContentType, "id"> = {
  slug: "",
  name: "",
  singular: "",
  icon: "doc",
  has_pages: true,
  // מתחילים כמו מאמר. מוסיפים, מורידים ומשנים שמות לפי הצורך
  fields: [
    { key: "title", label: "כותרת", kind: "text" },
    { key: "excerpt", label: "פתיח", kind: "multi", hint: "שורה או שתיים מתחת לכותרת" },
    { key: "image", label: "תמונה ראשית", kind: "image" },
    { key: "body", label: "תוכן", kind: "rich" },
  ],
};

export default function TypeForm({
  type,
  count,
}: {
  type?: ContentType;
  count: number;
}) {
  const router = useRouter();
  const toast = useToast();
  const [d, setD] = useState<Omit<ContentType, "id">>(type ?? blank);
  const del = useDelete();
  const gone = useRef(false);
  const [pending, start] = useTransition();
  const [error, setError] = useState("");
  const status = useAutoSave(d, async (v) => (type && !gone.current ? saveType(type.id, v) : { ok: true }));

  const setField = (i: number, patch: Partial<TypeField>) =>
    setD((x) => ({
      ...x,
      fields: x.fields.map((f, k) => (k === i ? { ...f, ...patch } : f)),
    }));
  const move = (i: number, by: number) =>
    setD((x) => {
      const f = [...x.fields];
      const [it] = f.splice(i, 1);
      f.splice(i + by, 0, it);
      return { ...x, fields: f };
    });

  const save = () =>
    start(async () => {
      const r = await saveType(null, d);
      if (!r.ok) {
        setError(r.error);
        return toast({ text: r.error, error: true });
      }
      setError("");
      toast({ text: `נפתח: ${d.name}` });
      router.push(`/admin/content/${r.value}`);
      router.refresh();
    });

  return (
    <>
      {type && (
        <Link href={`/admin/content/${type.slug}`} className="pn-back">
          <span className="pn-dir">→</span> {type.name}
        </Link>
      )}
      <div className="pn-head">
        <div>
          <h1>{type ? `שדות והגדרות · ${type.name}` : "סוג תוכן חדש"}</h1>
          <p className="pn-head__sub">
            {type
              ? "מה יש בכל פריט. שינוי כאן משנה את העורך של כל הפריטים."
              : "עמוד שמסתעף לעמודים פנימיים: מאמרים, סדנאות, פרויקטים. נפתח עמוד עם כל הפריטים, ולכל פריט עמוד משלו."}
          </p>
        </div>
        <div className="pn-head__do">
          {type ? (
            <SaveState status={status} />
          ) : (
            <button type="button" className="pn-btn" onClick={save} disabled={pending}>
              {pending ? "פותחים..." : "לפתוח את הסוג"}
            </button>
          )}
        </div>
      </div>
      {error && (
        <p
          className="pn-error"
          role="alert"
          style={{ marginTop: -12, marginBottom: 16 }}
        >
          {error}
        </p>
      )}

      <div className="pn-edit">
        <div>
          <section className="pn-card">
            <div className="pn-card__h">
              <h2>השדות של כל פריט</h2>
              <span className="pn-hint">השדה הראשון הוא השם</span>
            </div>
            <ol className="pn-fields">
              {d.fields.map((f, i) => (
                <li key={i} className="pn-fieldrow">
                  <div className="pn-fieldrow__top">
                    {i > 0 && (
                      <span className="pn-order">
                        <button
                          type="button"
                          className="pn-icon"
                          aria-label="להעלות את השדה"
                          disabled={i <= 1}
                          onClick={() => move(i, -1)}
                        >
                          <Icon name="up" size={16} />
                        </button>
                        <button
                          type="button"
                          className="pn-icon"
                          aria-label="להוריד את השדה"
                          disabled={i === d.fields.length - 1}
                          onClick={() => move(i, 1)}
                        >
                          <Icon name="down" size={16} />
                        </button>
                      </span>
                    )}
                    <input
                      className="pn-input"
                      value={f.label}
                      maxLength={40}
                      placeholder="שם השדה, למשל: מחיר"
                      aria-label={`שם השדה ${i + 1}`}
                      onChange={(e) => setField(i, { label: e.target.value })}
                    />
                    {i > 0 ? (
                      <button
                        type="button"
                        className="pn-icon"
                        aria-label={`למחוק את השדה "${f.label}"`}
                        onClick={() =>
                          setD((x) => ({
                            ...x,
                            fields: x.fields.filter((_, k) => k !== i),
                          }))
                        }
                      >
                        <Icon name="trash" size={16} />
                      </button>
                    ) : (
                      <span className="pn-pill">שם</span>
                    )}
                  </div>
                  {i > 0 && (
                    <>
                      <div
                        className="pn-kinds"
                        role="radiogroup"
                        aria-label="סוג השדה"
                      >
                        {KINDS.map(([k, v]) => (
                          <button
                            key={k}
                            type="button"
                            role="radio"
                            aria-checked={f.kind === k}
                            title={v.hint}
                            onClick={() => setField(i, { kind: k })}
                          >
                            {v.name}
                          </button>
                        ))}
                      </div>
                      <div className="pn-fieldrow__more">
                        <input
                          className="pn-input"
                          value={f.hint ?? ""}
                          maxLength={120}
                          placeholder="הסבר קטן ליד השדה (לא חובה)"
                          aria-label="הסבר ליד השדה"
                          onChange={(e) =>
                            setField(i, { hint: e.target.value })
                          }
                        />
                        {f.kind === "list" && (
                          <>
                            <input
                              className="pn-input"
                              value={f.item ?? ""}
                              maxLength={30}
                              placeholder="שורה אחת נקראת... (יתרון, שלב)"
                              aria-label="איך קוראים לשורה אחת"
                              onChange={(e) =>
                                setField(i, { item: e.target.value })
                              }
                            />
                            <label className="pn-check">
                              <input
                                type="checkbox"
                                checked={!!f.long}
                                onChange={(e) =>
                                  setField(i, { long: e.target.checked })
                                }
                              />{" "}
                              כל שורה היא פסקה
                            </label>
                          </>
                        )}
                        {f.kind === "text" && (
                          <label className="pn-check">
                            <input
                              type="checkbox"
                              checked={!!f.suggest}
                              onChange={(e) =>
                                setField(i, { suggest: e.target.checked })
                              }
                            />{" "}
                            להציע ערכים שכבר נכתבו
                          </label>
                        )}
                      </div>
                    </>
                  )}
                </li>
              ))}
            </ol>
            <button
              type="button"
              className="pn-btn pn-btn--ghost"
              onClick={() =>
                setD((x) => ({
                  ...x,
                  fields: [...x.fields, { key: `f${Math.random().toString(36).slice(2, 8)}`, label: "", kind: "text" }],
                }))
              }
              disabled={d.fields.length >= 30}
            >
              <Icon name="plus" size={16} /> שדה
            </button>
          </section>
        </div>

        <aside className="pn-edit__aside">
          <section className="pn-card">
            <div className="pn-card__h">
              <h2>השם</h2>
            </div>
            <label className="pn-field">
              <span className="pn-label">איך קוראים לעמוד</span>
              <input
                className="pn-input"
                value={d.name}
                maxLength={40}
                placeholder="מאמרים"
                onChange={(e) => setD((x) => ({ ...x, name: e.target.value }))}
              />
            </label>
            <label className="pn-field">
              <span className="pn-label">ופריט אחד ממנה</span>
              <input
                className="pn-input"
                value={d.singular}
                maxLength={30}
                placeholder="מאמר"
                onChange={(e) =>
                  setD((x) => ({ ...x, singular: e.target.value }))
                }
              />
            </label>
            {!type && (
              <label className="pn-field">
                <span className="pn-label">
                  כתובת באנגלית <small>לא משתנה אחר כך</small>
                </span>
                <input
                  className="pn-input pn-input--ltr"
                  value={d.slug}
                  maxLength={31}
                  placeholder="articles"
                  onChange={(e) =>
                    setD((x) => ({
                      ...x,
                      slug: e.target.value
                        .toLowerCase()
                        .replace(/[^a-z0-9-]/g, ""),
                    }))
                  }
                />
              </label>
            )}
          </section>

          <section className="pn-card">
            <div className="pn-card__h">
              <h2>אייקון בתפריט</h2>
            </div>
            <div className="pn-icons" role="radiogroup" aria-label="אייקון">
              {TYPE_ICONS.map((ic) => (
                <button
                  key={ic}
                  type="button"
                  role="radio"
                  aria-checked={d.icon === ic}
                  aria-label={ic}
                  onClick={() => setD((x) => ({ ...x, icon: ic }))}
                >
                  <Icon name={ic} size={20} />
                </button>
              ))}
            </div>
          </section>

          {type && (
            <section className="pn-card">
              <div className="pn-card__h">
                <h2>באתר</h2>
              </div>
              <p className="pn-hint" style={{ margin: 0 }}>
                {`כל ה${type.name} בעמוד /${type.slug}, ולכל ${type.singular} עמוד משלו. העמוד נכנס לתפריט של האתר כשמפרסמים את הפריט הראשון.`}
              </p>
            </section>
          )}

          {type && (
            <section className="pn-edit__danger">
              <button
                type="button"
                className="pn-btn pn-btn--danger pn-btn--small"
                disabled={pending}
                onClick={() =>
                  start(async () => {
                    gone.current = true;
                    gone.current = await del({ kind: "type", id: type.id, name: type.name, run: () => deleteType(type.id), to: "/admin/pages" });
                  })
                }
              >
                {count ? `מחיקת ${type.name} (${count} פריטים)` : `מחיקת ${type.name}`}
              </button>
            </section>
          )}
        </aside>
      </div>
    </>
  );
}
