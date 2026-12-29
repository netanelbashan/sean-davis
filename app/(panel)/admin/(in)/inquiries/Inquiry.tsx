"use client";
/* פנייה אחת: מי, מה, ומתי. עונים בלחיצה, והיא מסומנת כטופלה לבד */
import { useTransition } from "react";
import { answerLink } from "@/panel/lib/answer";
import type { InquiryRow } from "@/panel/lib/types";
import { setInquiryStatus } from "@/panel/actions";
import { useToast } from "@/panel/ui/shell";
import { Icon } from "@/panel/ui/icons";

export default function Inquiry({ o, ago }: { o: InquiryRow; ago: string }) {
  const toast = useToast();
  const [pending, start] = useTransition();
  const reply = answerLink(o);
  const done = o.status === "done";

  const set = (status: InquiryRow["status"]) => start(() => setInquiryStatus(o.id, status));
  const handled = () => {
    if (done) return;
    set("done");
    toast({ text: `הפנייה של ${o.name.trim()} סומנה כטופלה`, action: { label: "ביטול", run: () => setInquiryStatus(o.id, "new") } });
  };

  return (
    <li className={`pn-ask${done ? " is-done" : ""}`} aria-busy={pending}>
      <span className="pn-avatar" aria-hidden>
        {o.name.trim().charAt(0)}
      </span>
      <div className="pn-ask__main">
        <p className="pn-ask__who">
          <b>{o.name}</b>
          <span>{ago}</span>
        </p>
        <p className="pn-ask__what">{[o.subject, ...o.details.map((d) => `${d.label}: ${d.value}`)].filter(Boolean).join(" · ") || (o.message ? "" : "בלי פרטים")}</p>
        {o.message && <p className="pn-ask__notes">{o.message}</p>}
      </div>
      <div className="pn-ask__do">
        {o.phone && (
          <a href={`tel:${o.phone.replace(/[^\d+]/g, "")}`} dir="ltr" className="pn-tel" onClick={reply ? undefined : handled}>
            {o.phone}
          </a>
        )}
        {o.email && reply?.via !== "mail" && (
          <a href={`mailto:${o.email}`} dir="ltr" className="pn-tel">
            {o.email}
          </a>
        )}
        {reply && (
          <a href={reply.href} target="_blank" rel="noopener noreferrer" className={`pn-btn pn-btn--small ${done || reply.via === "mail" ? "pn-btn--ghost" : "pn-btn--wa"}`} onClick={handled}>
            <Icon name="chat" size={16} /> {reply.via === "whatsapp" ? "לענות בוואטסאפ" : "לענות במייל"}
          </a>
        )}
        <button type="button" className="pn-btn pn-btn--quiet pn-btn--small" disabled={pending} onClick={() => (done ? set("new") : handled())}>
          {done ? "להחזיר לממתינות" : "טיפלתי"}
        </button>
      </div>
    </li>
  );
}
