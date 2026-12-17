"use client";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { asDate, asMoney, asText, checkAll, checkField, NOT_CLOSED, personFields, propertyFields, subject, type Errors, type Field, type Lead } from "@/lib/lead";
import { sendLead } from "@/lib/send";
import { CONSENT, noServer, propertyTypes, site } from "@/lib/site";
import { Arrow } from "./icons";

const empty: Lead = { type: "", address: "", price: "", closing: "", name: "", phone: "", email: "" };

export default function LeadForm() {
  const [lead, setLead] = useState(empty), [errors, setErrors] = useState<Errors>({}), [step, setStep] = useState(1);
  const [state, setState] = useState<"idle" | "sending" | "failed">("idle");
  const form = useRef<HTMLFormElement>(null), id = useRef(""), router = useRouter();
  // Open the page with ?test to send a lead to another inbox. The address is never read from the link,
  // so nobody can share a link that quietly sends Sean's leads somewhere else.
  const [testing, setTesting] = useState(false), [testTo, setTestTo] = useState<string>(site.email), [answer, setAnswer] = useState("");
  useEffect(() => { if (noServer && new URLSearchParams(location.search).has("test")) setTesting(true); }, []);
  const open = lead.closing === NOT_CLOSED;
  const mailto = `mailto:${site.email}?subject=${encodeURIComponent(subject(lead))}&body=${encodeURIComponent(asText(lead))}`;

  const focus = (f: Field) => requestAnimationFrame(() => form.current?.querySelector<HTMLElement>(`[name="${f}"]:not(:disabled)`)?.focus());
  const set = (f: Field, v: string) => { setLead((l) => ({ ...l, [f]: v })); if (errors[f]) setErrors((e) => ({ ...e, [f]: checkField(f, v) })); };
  const leave = (f: Field) => { if (lead[f]) setErrors((e) => ({ ...e, [f]: checkField(f, lead[f]) })); };
  const good = (list: Field[]) => { const e = checkAll(lead, list); setErrors(e); const first = list.find((f) => e[f]); if (first) focus(first); return !first; };

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (step === 1) { if (good(propertyFields)) { setStep(2); focus("name"); } return; }
    if (state === "sending" || !good(personFields)) return;
    const to = testTo.trim();
    if (testing && checkField("email", to)) { setAnswer("Check the test address above."); setState("failed"); return; }
    setState("sending");
    id.current ||= crypto.randomUUID(); // the same id on a retry, so Sean never gets the lead twice
    try {
      const trap = (form.current!.elements.namedItem("company_site") as HTMLInputElement).value;
      await sendLead(lead, id.current, trap, testing ? to : "");
      router.push("/thanks");
    } catch (err) {
      const e = err as Error;
      setAnswer(e.name === "TimeoutError" ? "FormSubmit did not answer within 20 seconds." : e.message);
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
        <div className="test"><div className="f">
          <label htmlFor="test-to">Test mode: send this lead to</label>
          <input id="test-to" type="email" value={testTo} onChange={(e) => setTestTo(e.target.value)} autoComplete="email" aria-describedby="test-note" />
          <p className="small" id="test-note">Only for this visit. Everyone else&apos;s leads still go to {site.email}.</p>
        </div></div>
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
          <button className="btn" type="submit" aria-disabled={state === "sending"}>{state === "sending" ? "Sending…" : "Get my free analysis"}<Arrow /></button>
          <p className="small">{CONSENT} <Link className="inline" href="/privacy">Privacy</Link></p>
          <button className="lnk" type="button" onClick={() => { setStep(1); focus("address"); }}>Back to the property</button>
        </div>
      )}
      <div role="status">{state === "failed" && testing && <p className="fail">Test not delivered to {testTo.trim()}. Answer: {answer}</p>}{state === "failed" && !testing && <p className="fail">It didn&apos;t go through, but your details are still here. Try again, <a href={`tel:${site.tel}`}>call {site.phone}</a>, or <a href={mailto}>send it from your own email</a>.</p>}</div>
    </form>
  );
}
