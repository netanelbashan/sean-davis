"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ago } from "@/panel/lib/types";
import type { Note } from "@/panel/lib/types";
import { deleteNote, reopenNote, resolveNote } from "@/panel/actions";
import { SureButton, useToast } from "@/panel/ui/shell";

export default function NotesList({ notes, hasClaude }: { notes: Note[]; hasClaude: boolean }) {
  const router = useRouter();
  const toast = useToast();
  const [show, setShow] = useState<"open" | "done">("open");
  const [running, setRunning] = useState<number | null>(null);
  const [log, setLog] = useState<Record<number, string>>({});
  const [, start] = useTransition();
  const rows = notes.filter((n) => n.status === show);
  const open = notes.filter((n) => n.status === "open").length;

  async function toClaude(id: number) {
    setRunning(id);
    setLog((l) => ({ ...l, [id]: "קלוד קורא את ההערה..." }));
    try {
      const res = await fetch("/api/claude", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ noteId: id }) });
      if (!res.ok || !res.body) throw new Error((await res.text()) || "קלוד לא זמין כרגע");
      const reader = res.body.getReader();
      const dec = new TextDecoder();
      let buf = "";
      for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        buf += dec.decode(value, { stream: true });
        const lines = buf.split("\n");
        buf = lines.pop() ?? "";
        for (const line of lines) {
          if (!line.trim()) continue;
          const ev = JSON.parse(line) as { type: string; text?: string };
          if (ev.text) setLog((l) => ({ ...l, [id]: ev.text! }));
          if (ev.type === "error") toast({ text: ev.text ?? "משהו השתבש", error: true });
        }
      }
    } catch (e) {
      toast({ text: e instanceof Error ? e.message : "משהו השתבש", error: true });
    }
    setRunning(null);
    router.refresh();
  }

  const act = (fn: () => Promise<void>, text: string) =>
    start(async () => {
      await fn();
      toast({ text });
      router.refresh();
    });

  return (
    <>
      <div className="pn-tools">
        <div className="pn-cut" role="group" aria-label="סינון">
          <button type="button" aria-pressed={show === "open"} onClick={() => setShow("open")}>
            פתוחות ({open})
          </button>
          <button type="button" aria-pressed={show === "done"} onClick={() => setShow("done")}>
            טופלו ({notes.length - open})
          </button>
        </div>
      </div>
      {rows.length === 0 ? (
        <div className="pn-card pn-empty">
          <b>{show === "open" ? "אין הערות פתוחות" : "עוד לא טופלו הערות"}</b>
        </div>
      ) : (
        <ul className="pn-rows">
          {rows.map((n) => (
            <li key={n.id} className="pn-row" style={{ alignItems: "flex-start" }}>
              <div className="pn-row__main">
                <span className="pn-row__t" style={{ fontWeight: 500 }}>
                  {n.body}
                </span>
                <span className="pn-row__s">
                  על {n.target_label || "העמוד"} · <span dir="ltr">{n.path}</span> · {[n.user_name, ago(n.created_at)].filter(Boolean).join(" · ")}
                </span>
                {n.reply && (
                  <span className="pn-row__s" style={{ marginTop: 6, color: "var(--pn-green)" }}>
                    {n.reply}
                  </span>
                )}
                {log[n.id] && running === n.id && <span className="pn-row__s" style={{ marginTop: 6, color: "var(--pn-blue)" }}>{log[n.id]}</span>}
              </div>
              <div className="pn-row__do">
                <a className="pn-btn pn-btn--quiet pn-btn--small" href={`/admin/edit?to=${encodeURIComponent(n.path)}`}>
                  לעמוד
                </a>
                {n.status === "open" ? (
                  <>
                    {hasClaude && (
                      <button type="button" className="pn-btn pn-btn--small" disabled={running !== null} onClick={() => toClaude(n.id)}>
                        {running === n.id ? "קלוד עובד..." : "לשלוח לקלוד"}
                      </button>
                    )}
                    <button type="button" className="pn-btn pn-btn--ghost pn-btn--small" onClick={() => act(() => resolveNote(n.id, "טופל ידנית"), "סומן כטופל")}>
                      טיפלתי
                    </button>
                  </>
                ) : (
                  <button type="button" className="pn-btn pn-btn--quiet pn-btn--small" onClick={() => act(() => reopenNote(n.id), "ההערה נפתחה שוב")}>
                    לפתוח שוב
                  </button>
                )}
                <SureButton onSure={() => act(() => deleteNote(n.id), "נמחק")} />
              </div>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
