// Gets a checked lead to Sean. Throws if it was not accepted, so the form can offer email and phone instead.
// - On the real domain: our mail sender at Cloudflare (worker/index.ts).
// - Elsewhere: our own route, which only writes to .data/leads.jsonl while developing.
import type { Lead } from "./lead";
import { live, site } from "./site";

// test: only from a page opened with ?test. Goes to the test inbox instead of Sean's, and the subject says [TEST].
export async function sendLead(lead: Lead, id: string, trap: string, test = false) {
  const res = await fetch(live ? site.mailer : "/api/lead", {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ ...lead, id, company_site: trap, test }), signal: AbortSignal.timeout(20000),
  });
  if (res.ok) return;
  const answer = (await res.json().catch(() => null)) as { message?: unknown } | null;
  throw new Error(String(answer?.message || `error ${res.status}`));
}
