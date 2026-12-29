"use client";
/*
 * עמוד שבנוי משכבות: אזורים, בתוכם טורים, ובתוכם אלמנטים (lib/build.ts).
 * בעורך (/admin/build) העץ מגיע ישר מהעורך, וכל גרירה נראית מיד. גולש מקבל אותו מהשרת, בלי שום סימון.
 */
import { Fragment, useSyncExternalStore } from "react";
import { useEditing } from "@/panel/edit/Content";
import { SECTION, type Block, type Col, type El } from "@/panel/lib/build";
import { frameStore } from "@/panel/lib/build-frame";
import { blocksCss } from "@/panel/lib/block-css";
import type { BlockData } from "@/panel/lib/block-data";
import { SITE_DRAW } from "@/panel/site/Elements";
import { Main } from "@/panel/site/Frame";
import { DRAW } from "./Elements";
import "@/panel/site/site.css";
import "./blocks.css";

type Common = { pageId: number; data: BlockData; h1: string | null; editing: boolean };
const cls = (...x: (string | false | undefined | null)[]) => x.filter(Boolean).join(" ");
const node = (editing: boolean, k: "sec" | "col" | "el", id: string, off?: boolean) => (editing ? { "data-n": id, "data-nk": k, ...(off ? { "data-off": "" } : {}) } : {});

function Element({ el, pageId, data, h1, editing }: Common & { el: El }) {
  const Draw = SITE_DRAW[el.type] ?? DRAW[el.type];
  if (!Draw) return null;
  return (
    <div
      className={`pb-el pb-el-${el.type} pb-b-${el.id}`}
      {...node(editing, "el", el.id, el.hidden)}
    >
      <Draw el={el} k={`page:${pageId}:${el.id}`} data={data} h1={h1 === el.id} />
    </div>
  );
}

function Column({ col, ...p }: Common & { col: Col }) {
  const st = col.style ?? {};
  // אלמנט שמסומן "ליד הקודם" יושב איתו בשורה אחת
  const lines: El[][] = [];
  for (const e of col.els) if (e.style?.join && lines.length) lines.at(-1)!.push(e);
    else lines.push([e]);
  const draw = (e: El) => <Element key={e.id} el={e} {...p} />;
  return (
    <div
      className={cls("pb-c", `pb-b-${col.id}`, st.card && `pb-c--card pb-bg-${st.card}`, st.pad === "0" && "pb-c--clip")}
      {...node(p.editing, "col", col.id)}
    >
      {lines.map((l) =>
        l.length === 1 ? (
          draw(l[0])
        ) : (
          <div key={`${l[0].id}+`} className={`pb-line pb-l-${l[0].id}`}>
            {l.map(draw)}
          </div>
        )
      )}
      {p.editing && !col.els.length && <div className="pb-empty">גוררים לכאן אלמנט</div>}
    </div>
  );
}

function Section({ b, ...p }: Common & { b: Block }) {
  const st = b.style ?? {};
  return (
    <section
      id={st.anchor || undefined}
      className={cls(
        "pb-s",
        `pb-b-${b.id}`,
        st.bg && `pb-bg-${st.bg}`,
        st.photo && `pb-s--photo pb-veil-${st.veil || "dark"}`,
        st.width === "bleed" && "pb-s--bleed"
      )}
      {...node(p.editing, "sec", b.id, b.hidden)}
    >
      {st.photo && (
        <span className="pb-s__photo" aria-hidden>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={st.photo} alt="" />
        </span>
      )}
      <div className="pb-s__in">
        {b.cols.map((c) => (
          <Column key={c.id} col={c} {...p} />
        ))}
      </div>
    </section>
  );
}

const none = () => () => {};

export default function Blocks({ pageId, blocks: saved, data, fixed = {}, draft }: { pageId: number; blocks: Block[]; data: BlockData; fixed?: Record<string, React.ReactNode>; draft?: boolean }) {
  const editing = useEditing();
  // בטעינה הראשונה מציגים את מה שהשרת שלח, ורק אז עוברים למה שבעורך
  const store = useSyncExternalStore(none, () => (editing ? frameStore() : null), () => null);
  const live = store && store.get().pageId === pageId ? store : null;
  const blocks = useSyncExternalStore(live?.subscribe ?? none, () => live?.get().blocks ?? saved, () => saved);
  // בעמוד יש כותרת ראשית אחת, הראשונה. בדף הבית היא כבר בפתיח
  const h1 = Object.keys(fixed).length ? null : (blocks.filter((b) => !b.hidden).flatMap((b) => b.cols.flatMap((c) => c.els)).find((e) => e.type === "heading" && !e.hidden)?.id ?? null);
  return (
    <Main className="pb pb-build">
      <style>{blocksCss(blocks, editing)}</style>
      {draft && !live && <p className="pb-draft">טיוטה: רק מי שמחובר לפאנל רואה את העמוד הזה</p>}
      {blocks.map((b) => {
        if (b.type === SECTION) return <Section key={b.id} b={b} pageId={pageId} data={data} h1={h1} editing={editing} />;
        const body = fixed[b.type];
        if (!body) return null;
        return editing ? (
          <div key={b.id} style={{ display: "contents" }} {...node(true, "sec", b.id, b.hidden)}>
            {body}
          </div>
        ) : (
          <Fragment key={b.id}>{body}</Fragment>
        );
      })}
      {live && !blocks.length && <div className="pb-blank">העמוד ריק. גוררים לכאן אזור מוכן או אלמנט</div>}
    </Main>
  );
}
