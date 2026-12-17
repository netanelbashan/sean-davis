// Gets a checked lead to Sean. Throws if it was not accepted, so the form can offer email and phone instead.
// - With a server: our own route, which emails through Resend.
// - On GitHub Pages: Web3Forms (web3forms.com). Each key belongs to one inbox, and is meant to be public (lib/site.ts).
import { labels, subject, type Field, type Lead } from "./lead";
import { noServer, site } from "./site";

const post = (url: string, body: object) =>
  fetch(url, { method: "POST", headers: { "Content-Type": "application/json", Accept: "application/json" }, body: JSON.stringify(body), signal: AbortSignal.timeout(20000) });

// test: only from a page opened with ?test. Uses the test inbox instead of Sean's, and marks the subject [TEST].
export async function sendLead(lead: Lead, id: string, trap: string, test = false) {
  if (!noServer) {
    const res = await post("/api/lead", { ...lead, id, company_site: trap });
    if (!res.ok) throw new Error(String(res.status));
    return;
  }
  if (trap) return; // a bot filled the hidden field
  const key = test ? site.testFormKey : site.formKey;
  if (!key) throw new Error("This inbox has no key yet."); // the form offers a call or an email at once
  const order: Field[] = ["name", "phone", "type", "address", "price", "closing"];
  const res = await post("https://api.web3forms.com/submit", {
    access_key: key, subject: (test ? "[TEST] " : "") + subject(lead), from_name: "Sean Davis website",
    ...Object.fromEntries(order.map((f) => [labels[f], lead[f]])),
    email: lead.email, // this exact name makes "Reply" go to the visitor
    Source: "Your website",
  });
  const answer = (await res.json().catch(() => null)) as { success?: unknown; message?: unknown; body?: { message?: unknown } } | null;
  if (!res.ok || answer?.success !== true) throw new Error(String(answer?.message ?? answer?.body?.message ?? `error ${res.status}`));
}
