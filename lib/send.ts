// Gets a checked lead to Sean. Throws if it was not accepted, so the form can offer email and phone instead.
// - With a server: our own route, which emails through Resend.
// - On GitHub Pages: FormSubmit (formsubmit.co), a free relay that needs no account. Sean activates it once, from an
//   email it sends him after the first submission. Until then it answers "not accepted" and nothing is lost quietly.
import { labels, subject, type Field, type Lead } from "./lead";
import { noServer, site } from "./site";

const post = (url: string, body: object) =>
  fetch(url, { method: "POST", headers: { "Content-Type": "application/json", Accept: "application/json" }, body: JSON.stringify(body), signal: AbortSignal.timeout(20000) });

// testTo: only from the visible test box (?test). It goes to that address instead of Sean, marked [TEST].
export async function sendLead(lead: Lead, id: string, trap: string, testTo = "") {
  if (!noServer) {
    const res = await post("/api/lead", { ...lead, id, company_site: trap });
    if (!res.ok) throw new Error(String(res.status));
    return;
  }
  if (trap) return; // a bot filled the hidden field
  const order: Field[] = ["name", "phone", "type", "address", "price", "closing"];
  const res = await post(`https://formsubmit.co/ajax/${testTo ? encodeURIComponent(testTo).replace("%40", "@") : process.env.NEXT_PUBLIC_FORM_ID || site.email}`, {
    ...Object.fromEntries(order.map((f) => [labels[f], lead[f]])),
    email: lead.email, // this exact name makes "Reply" go to the visitor
    Source: "Your website",
    _subject: (testTo ? "[TEST] " : "") + subject(lead), _template: "table",
  });
  const answer = (await res.json().catch(() => null)) as { success?: unknown; message?: unknown } | null;
  if (!res.ok || String(answer?.success) !== "true") throw new Error(String(answer?.message ?? `error ${res.status}`)); // it can answer 200 with success "false"
}
