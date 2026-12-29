"use client";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { asDate, asMoney, asText, checkAll, checkField, labels, NOT_CLOSED, personFields, propertyFields, subject, tidy, type Errors, type Field, usPhone, type Lead } from "@/lib/lead";
import { sendLead } from "@/lib/send";
import { CONSENT, live, propertyTypes } from "@/lib/site";
import { E } from "@/panel/edit/Content";
import { sendInquiry } from "@/panel/inquiry";
import { useContact } from "./useContact";
import { Arrow } from "./icons";

const empty: Lead = { type: "", address: "", price: "", closing: "", name: "", phone: "", email: "" };

export default function LeadForm() {
  const [lead, setLead] = useState(empty), [errors, setErrors] = useState<Errors>({}), [step, setStep] = useState(1);
  const [state, setState] = useState<"idle" | "sending" | "failed">("idle");
  const form = useRef<HTMLFormElement>(null), id = useRef(""), saved = useRef(false), router = useRouter(), contact = useContact();
  // Open the page with ?test to send a lead to the test inbox instead of Sean. The form says so clearly.
  const [testing, setTesting] = useState(false), [answer, setAnswer] = useState("");
  useEffect(() => { if (live && new URLSearchParams(location.search).has("test")) setTesting(true); }, []);
  const open = lead.closing === NOT_CLOSED;
  // opened on click and kept out of the link itself, because Analytics can record link addresses
  const mailto = `mailto:${contact.email}?subject=${encodeURIComponent(subject(lead))}&body=${encodeURIComponent(asText(lead))}`;

  const focus = (f: Field) => requestAnimationFrame(() => form.current?.querySelector<HTMLElement>(`[name="${f}"]:not(:disabled)`)?.focus());
  const set = (f: Field, v: string) => { setLead((l) => ({ ...l, [f]: v })); if (errors[f]) setErrors((e) => ({ ...e, [f]: checkField(f, v) })); };
  const leave = (f: Field) => { const v = tidy(f, lead[f]); if (v !== lead[f]) set(f, v); if (v) setErrors((e) => ({ ...e, [f]: checkField(f, v) })); };
  const good = (list: Field[]) => { const l = { ...lead, price: tidy("price", lead.price), closing: tidy("closing", lead.closing) }; setLead(l); const e = checkAll(l, list); // Enter sends the form without leaving the field
    setErrors(e); const first = list.find((f) => e[f]); if (first) focus(first); return !first; };

  // the answer may land below the screen, so bring it into view
  const status = useRef<HTMLDivElement>(null);
  useEffect(() => { if (state === "failed") status.current?.scrollIntoView({ block: "nearest" }); }, [state]);

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (step === 1) { if (good(propertyFields)) { setStep(2); focus("name"); } return; }
    if (state === "sending" || !good(personFields)) return;
    setState("sending");
    id.current ||= crypto.randomUUID(); // the same id on a retry, so Sean never gets the lead twice
    try {
      const trap = (form.current!.elements.namedItem("company_site") as HTMLInputElement).value;
      // the lead is kept in the panel first, so it is not lost if the email fails. Once, also when the visitor tries again
      if (!testing && !saved.current) saved.current = await sendInquiry({
        name: lead.name, phone: usPhone(lead.phone).replace(/^(\d{3})(\d{3})/, "$1-$2-"), email: lead.email, subject: `${lead.type}, ${lead.address}`, website: trap,
        details: propertyFields.map((f) => ({ label: labels[f], value: lead[f] })),
      }).then((r) => r.ok, () => false);
      await sendLead(lead, id.current, trap, testing);
      if (!testing && !trap) (window as { gtag?: (...a: unknown[]) => void }).gtag?.("event", "generate_lead"); // that it happened, never the details
      router.push("/thanks");
    } catch (err) {
      const e = err as Error;
      setAnswer(e.name === "TimeoutError" ? "The email service did not answer within 20 seconds." : e.name === "TypeError" ? "The email service could not be reached, or it blocked this browser." : e.message);
      setState("failed");
    }
  }

  const field = (f: Field, label: string, props: React.InputHTMLAttributes<HTMLInputElement>, format = (v: string) => v) => (
    <div className="f" data-bad={errors[f] ? "" : undefined}>
      <label htmlFor={`f-${f}`}>{label}</label>
      <input id={`f-${f}`} name={f} value={lead[f]} onChange={(e) => set(f, format(e.target.value))} onBlur={() => leave(f)} aria-invalid={!!errors[f]} aria-describedby={errors[f] ? `e-${f}` : undefined} {...props} />
      {errors[f] && <span className="e" id={`e-${f}`}>{errors[f]}</span>}
    </div>
  );

  return (
    <form className="sheet" id="lead-form" ref={form} onSubmit={submit} noValidate aria-labelledby="ask-title">
      {testing && (
        <p className="test"><strong>Test mode.</strong> This lead goes to the test inbox, not to Sean.</p>
      )}
      <ol className="steps"><li aria-current={step === 1 ? "step" : undefined}>1. The property</li><li aria-current={step === 2 ? "step" : undefined}>2. You</li></ol>
      <div className="trap" aria-hidden="true"><label>Leave this empty<input name="company_site" tabIndex={-1} autoComplete="off" /></label></div>

      {step === 1 ? (
        <div className="in">
          <fieldset aria-describedby={errors.type ? "e-type" : undefined}><legend>Property type</legend>
            <div className="pick">{propertyTypes.map((t) => <label className="chip" key={t}><input type="radio" name="type" value={t} checked={lead.type === t} onChange={() => set("type", t)} /><span>{t}</span></label>)}</div>
            {errors.type && <span className="e" id="e-type">{errors.type}</span>}
          </fieldset>
          {field("address", "Property address", { autoComplete: "off", placeholder: "Street, city, state", enterKeyHint: "next" })}
          <div className="two">
            {field("price", "Purchase price", { inputMode: "numeric", placeholder: "$2,500,000", autoComplete: "off" }, asMoney)}
            <div>
              {field("closing", "Closing date", { inputMode: "numeric", placeholder: open ? NOT_CLOSED : "MM/DD/YYYY", autoComplete: "off", disabled: open, value: open ? "" : lead.closing }, (v) => (v.length < lead.closing.length ? v : asDate(v)))}
              <label className="chip"><input type="checkbox" checked={open} onChange={(e) => set("closing", e.target.checked ? NOT_CLOSED : "")} /><span>Not closed yet</span></label>
            </div>
          </div>
          <button className="btn" type="submit">Next: about you<Arrow /></button>
        </div>
      ) : (
        <div className="in">
          {field("name", "Name", { autoComplete: "name", enterKeyHint: "next" })}
          {field("phone", "Phone number", { type: "tel", autoComplete: "tel", placeholder: "732-555-0123", enterKeyHint: "next" })}
          {field("email", "Email", { type: "email", autoComplete: "email", placeholder: "you@company.com", enterKeyHint: "send" })}
          <div>
            <button className="btn" type="submit" aria-disabled={state === "sending"}>{state === "sending" ? "Sending…" : <E k="c:cta.main" />}<Arrow /></button>
            <div role="status" ref={status}>{state === "failed" && (testing
              ? <p className="fail">Test not delivered. Answer: {answer}</p>
              : <p className="fail">It didn&apos;t go through, but your details are still here. Try again, <a href={`tel:${contact.tel}`}>call {contact.phone}</a>, or <a href={`mailto:${contact.email}`} onClick={(e) => { e.preventDefault(); location.href = mailto; }}>send it from your own email</a>.</p>)}</div>
          </div>
          <p className="small">{CONSENT} <Link className="inline" href="/privacy" target="_blank">Privacy<span className="sr"> (opens in a new tab)</span></Link></p>
          <button className="lnk" type="button" onClick={() => { setStep(1); setState("idle"); focus("address"); }}>Back to the property</button>
        </div>
      )}
    </form>
  );
}
