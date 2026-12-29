"use client";
/* eslint-disable react-hooks/refs -- ctx מחזיק הפניות לחלון ולשכבות. הן עוברות לילדים, ונקראות רק בלחיצה או בגרירה */
/* השכבות: כל העמוד כעץ. לוחצים כדי לבחור, גוררים כדי לסדר, עין מסתירה, לחיצה כפולה משנה שם */
import { useEffect, useState } from "react";
import { Icon } from "@/panel/ui/icons";
import { SECTION, locate, patch, type Block, type Spot } from "@/panel/lib/build";
import { nameOf, nodeAt, useBuild, type Build } from "./store";
import { press, type Ctx } from "./drag";

export default function Layers({ b, ctx, onPick }: { b: Build; ctx: Ctx; onPick: (id: string) => void }) {
  const blocks = useBuild(b, (s) => s.blocks);
  const sel = useBuild(b, (s) => s.sel);
  const drop = useBuild(b, (s) => (s.drop?.on === "layers" ? s.drop : null));
  const [open, setOpen] = useState<Set<string>>(new Set());
  const [naming, setNaming] = useState<string | null>(null);

  // מה שנבחר בעמוד נפתח ונראה גם כאן
  const at = locate(blocks, sel);
  const reveal = at && at.k !== "sec" ? at.sec.id : null;
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- נפתח פעם אחת כשהבחירה משתנה, ואחר כך אפשר לסגור
    if (reveal) setOpen((o) => (o.has(reveal) ? o : new Set(o).add(reveal)));
  }, [reveal, sel]);
  useEffect(() => {
    if (sel) ctx.layers.current?.querySelector(`[data-lid="${sel}"]`)?.scrollIntoView({ block: "nearest" });
  }, [sel, open, ctx]);

  const row = (p: Spot, depth: number, kids: boolean) => {
    const n = nodeAt(p);
    const { name, icon, snip } = nameOf(p);
    const hidden = "hidden" in n && n.hidden;
    const some = n.style?.on !== undefined;
    return (
      <div
        className={`bd-row${sel === n.id ? " is-on" : ""}${hidden ? " is-off" : ""}`}
        data-lid={n.id}
        style={{ paddingInlineStart: 6 + depth * 16 }}
        onPointerEnter={() => !b.get().drag && b.set({ hov: n.id })}
        onPointerLeave={() => !b.get().drag && b.set({ hov: null })}
        onContextMenu={(e) => {
          e.preventDefault();
          b.select(n.id);
          b.set({ menu: { id: n.id, x: e.clientX, y: e.clientY } });
        }}
      >
        <button type="button" className={`bd-row__c${open.has(n.id) ? " is-open" : ""}`} hidden={!kids} aria-label={open.has(n.id) ? "לסגור" : "לפתוח"} aria-expanded={open.has(n.id)} onClick={() => setOpen((o) => (o.has(n.id) ? new Set([...o].filter((x) => x !== n.id)) : new Set(o).add(n.id)))}>
          <Icon name="chev" size={13} />
        </button>
        {naming === n.id && p.k === "sec" ? (
          <input
            className="bd-input"
            autoFocus
            defaultValue={p.sec.name ?? ""}
            maxLength={40}
            aria-label="שם האזור"
            onFocus={(e) => e.currentTarget.select()}
            onKeyDown={(e) => {
              if (e.key === "Enter") e.currentTarget.blur();
              if (e.key === "Escape") setNaming(null);
            }}
            onBlur={(e) => {
              const name = e.currentTarget.value.trim();
              setNaming(null);
              b.apply(patch(b.get().blocks, n.id, { sec: (x) => ({ ...x, name }) }));
            }}
          />
        ) : (
          <button type="button" className="bd-row__n" onPointerDown={(e) => press(b, ctx, { t: "move", id: n.id }, e)} onClick={() => onPick(n.id)} onDoubleClick={() => p.k === "sec" && p.sec.type === SECTION && setNaming(n.id)}>
            <Icon name={icon} size={15} />
            <span>{snip || name}</span>
          </button>
        )}
        {some && <span className="bd-row__m" title="לא מופיע בכל המסכים"><Icon name={n.style!.on.includes("d") ? "desktop" : "mobile"} size={13} /></span>}
        {p.k !== "col" && (
          <button type="button" className="bd-row__e" aria-label={hidden ? "להציג באתר" : "להסתיר מהאתר"} title={hidden ? "להציג באתר" : "להסתיר מהאתר"} onClick={() => b.apply(patch(b.get().blocks, n.id, { sec: flip, el: flip }))}>
            <Icon name={hidden ? "eyeoff" : "eye"} size={14} />
          </button>
        )}
      </div>
    );
  };

  const section = (sec: Block, s: number) => {
    const kids = sec.type === SECTION && sec.cols.some((c) => c.els.length || sec.cols.length > 1);
    return (
      <li key={sec.id}>
        {row({ k: "sec", s, sec }, 0, kids)}
        {kids && open.has(sec.id) && (
          <ul>
            {sec.cols.map((col, c) =>
              sec.cols.length === 1 ? (
                col.els.map((el, e) => <li key={el.id}>{row({ k: "el", s, c, e, sec, col, el }, 1, false)}</li>)
              ) : (
                <li key={col.id}>
                  {row({ k: "col", s, c, sec, col }, 1, false)}
                  <ul>
                    {col.els.map((el, e) => (
                      <li key={el.id}>{row({ k: "el", s, c, e, sec, col, el }, 2, false)}</li>
                    ))}
                  </ul>
                </li>
              )
            )}
          </ul>
        )}
      </li>
    );
  };

  return (
    <aside className="bd-layers" aria-label="שכבות">
      <h2>
        <Icon name="layers" size={16} /> שכבות
      </h2>
      <div ref={ctx.layers as React.RefObject<HTMLDivElement>} className="bd-layers__list">
        <ul>{blocks.map(section)}</ul>
        {!blocks.length && <p className="bd-muted">העמוד ריק. גוררים אזור מהצד הימני.</p>}
        <button type="button" className="bd-btn bd-btn--add" onClick={() => (b.select(null), b.set({ tab: "add", addTab: "secs", at: blocks.length }))}>
          <Icon name="plus" size={14} /> אזור
        </button>
      </div>
      {drop && <div className={`bd-ldrop${drop.fill ? " is-fill" : ""}`} style={{ left: drop.rect.left, top: drop.rect.top, width: drop.rect.width, height: drop.rect.height }} />}
    </aside>
  );
}

const flip = <T extends { hidden?: boolean }>(n: T): T => ({ ...n, hidden: n.hidden ? undefined : true });
