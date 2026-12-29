"use client";
/*
 * כותבים מה לשנות באתר. עם מפתח API קלוד משנה מיד, כאן.
 * עם חיבור לקלוד של בעל האתר, הבקשה נפתחת אצלו בשיחה, מוכנה לשליחה. בלי חיבור השדה נעול, ובמקום השליחה יש כפתור לחיבור.
 */
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { addNote } from "@/panel/live";
import { useToast } from "@/panel/ui/shell";
import { Icon } from "@/panel/ui/icons";

export type ClaudeMode = "key" | "chat" | "off";

export default function AskClaude({ mode, site }: { mode: ClaudeMode; site: string }) {
  const off = mode === "off";
  const router = useRouter();
  const toast = useToast();
  const [ask, setAsk] = useState("");
  const [log, setLog] = useState<string[]>([]);
  const [running, setRunning] = useState(false);

  async function run() {
    const n = await addNote({ path: "/", target: "", label: "", body: ask });
    if (!n.ok) return toast({ text: n.error, error: true });
    setRunning(true);
    setLog(["קלוד קורא את הבקשה..."]);
    try {
      const res = await fetch("/api/claude", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ noteId: n.value }) });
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
          if (ev.type === "error") toast({ text: ev.text ?? "משהו השתבש", error: true });
          if (ev.type === "done") {
            setAsk("");
            toast({ text: "קלוד סיים", action: { label: "לראות באתר", href: "/admin/edit?to=/" } });
          }
          if (ev.text) setLog((l) => [...l.slice(-7), ev.text!]);
        }
      }
    } catch (e) {
      toast({ text: e instanceof Error ? e.message : "משהו השתבש", error: true });
    }
    setRunning(false);
    router.refresh();
  }

  const send = () => {
    if (off || !ask.trim() || running) return;
    if (mode === "key") return void run();
    const text = `באתר של ${site}: ${ask.trim()}`;
    navigator.clipboard?.writeText(text).catch(() => {});
    window.open(`https://claude.ai/new?q=${encodeURIComponent(text)}`, "_blank", "noopener");
    toast({ text: "נפתחה שיחה עם קלוד. הבקשה גם הועתקה, למקרה שצריך להדביק" });
  };

  return (
    <section className="pn-card pn-ai" aria-labelledby="h-ai">
      <div className="pn-v__h">
        <h2 id="h-ai">מה לשנות באתר?</h2>
        <Link href="/admin/claude" className={`pn-ai__st${mode === "off" ? "" : " is-on"}`}>
          {mode === "off" ? "קלוד עוד לא מחובר" : "קלוד מחובר"}
        </Link>
      </div>
      <form
        className={`pn-ai__box${off ? " is-off" : ""}`}
        onSubmit={(e) => {
          e.preventDefault();
          send();
        }}
      >
        <textarea
          rows={2}
          maxLength={2000}
          aria-label="הבקשה לקלוד"
          placeholder={off ? "כדי לכתוב כאן, מחברים קודם את קלוד" : "כותבים במילים פשוטות, וקלוד משנה"}
          value={ask}
          disabled={off || running}
          onChange={(e) => setAsk(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
              e.preventDefault();
              send();
            }
          }}
        />
        {off ? (
          <Link href="/admin/claude" className="pn-btn">
            <Icon name="spark" size={16} /> לחבר את קלוד
          </Link>
        ) : (
          <button type="submit" className="pn-btn" disabled={running || !ask.trim()}>
            <Icon name="spark" size={16} /> {running ? "קלוד עובד..." : "לשלוח לקלוד"}
          </button>
        )}
      </form>
      {log.length > 0 && (
        <ul className="pn-log" aria-live="polite">
          {log.map((l, i) => (
            <li key={i}>{l}</li>
          ))}
        </ul>
      )}
    </section>
  );
}
