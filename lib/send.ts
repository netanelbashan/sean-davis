// Gets a checked lead to Sean. Throws if it was not accepted, so the form can offer email and phone instead.
// - With a server: our own route, which emails through Resend.
// - On the static site: our mail sender at Cloudflare (worker/index.ts).
import type { Lead } from "./lead";
import { noServer, site } from "./site";

// test: only from a page opened with ?test. Goes to the test inbox instead of Sean's, and the subject says [TEST].
export async function sendLead(lead: Lead, id: string, trap: string, test = false) {
  const res = await fetch(noServer ? site.mailer : "/api/lead", {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ ...lead, id, company_site: trap, test }), signal: AbortSignal.timeout(20000),
  });
  if (res.ok) return;
  const answer = (await res.json().catch(() => null)) as { message?: unknown } | null;
  throw new Error(String(answer?.message || `error ${res.status}`));
}
