"use client";
/*
 * עורך של פריט מרשימה שמופיעה בתוך עמוד (שירות, המלצה, שורה במחירון). השדות נקבעים לפי הסוג.
 * אין כפתור שמירה: כל שינוי נשמר לבד, כמו בעריכה באתר. פריט חדש נפתח כטיוטה ברגע שיש לו שם.
 */
import { useMemo, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import ImagePicker from "@/panel/edit/ImagePicker";
import ListEditor from "@/panel/ui/ListEditor";
import RichEditor from "@/panel/ui/RichEditor";
import { emptyValue, lines, num, str, titleOf, type ContentType, type Item, type ItemData, type TypeField } from "@/panel/lib/content";
import type { RichDoc } from "@/panel/lib/types";
import { deleteItem, duplicateItem, saveItem } from "@/panel/actions";
import { SaveState, useAutoSave, useDelete, useToast } from "@/panel/ui/shell";

const MAIN = new Set(["multi", "list", "rich"]);

export default function ItemEditor({ type, item, suggestions }: { type: ContentType; item?: Item; suggestions: Record<string, string[]> }) {
  const router = useRouter();
  const toast = useToast();
  const del = useDelete();
  const first = useMemo(() => {
    const data: ItemData = {};
    for (const f of type.fields) data[f.key] = item && f.key in item.data ? item.data[f.key] : emptyValue(f.kind);
    return { data, published: item?.published ?? false };
  }, [type, item]);
  const [d, setD] = useState(first);
  const [id, setId] = useState(item?.id ?? null);
  const idRef = useRef(id);
  const gone = useRef(false);
  const [pick, setPick] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const set = (k: string, v: unknown) => setD((x) => ({ ...x, data: { ...x.data, [k]: v } }));
  const back = `/admin/content/${type.slug}`;

  const status = useAutoSave(d, async (v) => {
    if (gone.current || (!idRef.current && !str(v.data.title).trim())) return { ok: true }; // פריט חדש בלי שם עוד לא קיים
    const r = await saveItem(type.slug, { id: idRef.current, slug: item?.slug ?? "", ...v });
    if (r.ok && !idRef.current) {
      idRef.current = r.value.id;
      setId(r.value.id);
      // הכתובת מתעדכנת בלי לטעון מחדש, כדי לא לקטוע את מי שמקליד
      window.history.replaceState(null, "", `${back}/${r.value.id}`);
    }
    return r;
  });

  const main = type.fields.slice(1).filter((f) => MAIN.has(f.kind));
  const images = type.fields.filter((f) => f.kind === "image");
  const details = type.fields.slice(1).filter((f) => f.kind === "text" || f.kind === "number" || f.kind === "link");
  const named = !!str(d.data.title).trim();

  return (
    <>
      <Link href={back} className="pn-back">
        <span className="pn-dir">→</span> {type.name}
      </Link>
      <h1 className="sr-only">{str(d.data.title) || `הוספת ${type.singular}`}</h1>
      <div className="pn-edit">
        <div>
          <textarea
            className="pn-title"
            rows={1}
            onKeyDown={(e) => e.key === "Enter" && e.preventDefault()}
            value={str(d.data.title)}
            onChange={(e) => set("title", e.target.value.replace(/\n/g, " "))}
            placeholder={type.fields[0]?.label ?? "שם"}
            maxLength={120}
            aria-label={type.fields[0]?.label ?? "שם"}
            autoFocus={!item}
          />
          {details.length > 0 && (
            <section className="pn-card">
              {details.map((f) => (
                <DetailField key={f.key} f={f} value={d.data[f.key]} onChange={(v) => set(f.key, v)} suggestions={suggestions[f.key] ?? []} />
              ))}
            </section>
          )}
          {main.map((f) => (
            <MainField key={f.key} f={f} value={d.data[f.key]} onChange={(v) => set(f.key, v)} />
          ))}
        </div>

        <aside className="pn-edit__aside">
          {images.map((f) => (
            <section key={f.key} className="pn-card">
              <div className="pn-card__h">
                <h2>{f.label}</h2>
                {str(d.data[f.key]) && (
                  <button type="button" className="pn-linkbtn" onClick={() => set(f.key, "")}>
                    הסרה
                  </button>
                )}
              </div>
              <button type="button" className="pn-feature" aria-label={`${str(d.data[f.key]) ? "החלפה" : "בחירה"}: ${f.label}`} onClick={() => setPick(f.key)}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                {str(d.data[f.key]) ? <img src={str(d.data[f.key])} alt="" /> : "בחירת תמונה"}
              </button>
            </section>
          ))}
          <section className="pn-card">
            <label className="pn-switch">
              <input type="checkbox" role="switch" checked={d.published} disabled={!named} onChange={(e) => setD((x) => ({ ...x, published: e.target.checked }))} />
              <span>
                <b>{d.published ? "מופיע באתר" : "טיוטה"}</b>
                <small>{d.published ? "כל שינוי עולה מיד" : "רק אתם רואים"}</small>
              </span>
            </label>
            <SaveState status={status} idle={id ? "הכל נשמר לבד" : "נשמר לבד ברגע שיש שם"} />
          </section>
          {id && (
            <section className="pn-edit__danger">
              <button
                type="button"
                className="pn-btn pn-btn--quiet pn-btn--small"
                disabled={pending}
                onClick={() =>
                  start(async () => {
                    const r = await duplicateItem(id);
                    if (!r.ok) return toast({ text: r.error, error: true });
                    router.push(`${back}/${r.value}`);
                  })
                }
              >
                שכפול
              </button>
              <button
                type="button"
                className="pn-btn pn-btn--danger pn-btn--small"
                disabled={pending}
                onClick={() =>
                  start(async () => {
                    gone.current = true;
                    gone.current = await del({ kind: "item", id, name: titleOf(d), run: () => deleteItem(id), to: back });
                  })
                }
              >
                מחיקה
              </button>
            </section>
          )}
        </aside>
      </div>
      {pick && (
        <ImagePicker
          current={str(d.data[pick])}
          title={type.fields.find((f) => f.key === pick)?.label ?? "תמונה"}
          onClose={() => setPick(null)}
          onPick={(u) => {
            set(pick, u);
            setPick(null);
          }}
        />
      )}
    </>
  );
}

function MainField({ f, value, onChange }: { f: TypeField; value: unknown; onChange: (v: unknown) => void }) {
  return (
    <div className="pn-card">
      <div className="pn-card__h">
        <h2>{f.label}</h2>
        {f.hint ? <span className="pn-hint">{f.hint}</span> : f.kind === "list" && <span className="pn-hint">{f.long ? "Ctrl+Enter לשורה חדשה" : "Enter לשורה חדשה"}</span>}
      </div>
      {f.kind === "multi" && <textarea className="pn-input" rows={3} maxLength={2000} value={str(value)} onChange={(e) => onChange(e.target.value)} aria-label={f.label} />}
      {f.kind === "list" && <ListEditor multi={f.long} items={lines(value)} onChange={onChange} addLabel={f.item || "שורה"} label={f.item || "שורה"} placeholder="" />}
      {f.kind === "rich" && <RichEditor value={(value as RichDoc | null) ?? null} onChange={onChange} placeholder="כותבים כאן..." />}
    </div>
  );
}

function DetailField({ f, value, onChange, suggestions }: { f: TypeField; value: unknown; onChange: (v: unknown) => void; suggestions: string[] }) {
  return (
    <>
      <label className="pn-field">
        <span className="pn-label">
          {f.label}
          {f.hint && <small>{f.hint}</small>}
        </span>
        {f.kind === "number" ? (
          <input className="pn-input pn-input--num" inputMode="numeric" value={num(value) || ""} onChange={(e) => onChange(Number(e.target.value.replace(/\D/g, "")) || 0)} placeholder="0" />
        ) : (
          <input
            className={`pn-input${f.kind === "link" ? " pn-input--ltr" : ""}`}
            value={str(value)}
            maxLength={f.kind === "link" ? 300 : 200}
            placeholder={f.kind === "link" ? "/contact או https://..." : undefined}
            onChange={(e) => onChange(e.target.value)}
          />
        )}
      </label>
      {suggestions.length > 0 && (
        <div className="pn-tags">
          {suggestions.map((t) => (
            <button key={t} type="button" aria-pressed={str(value) === t} onClick={() => onChange(t)}>
              {t}
            </button>
          ))}
        </div>
      )}
    </>
  );
}
