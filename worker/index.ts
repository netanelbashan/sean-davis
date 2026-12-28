// Receives a lead from the form on sdcostseg.com and emails it to Sean through Cloudflare Email Sending.
// It runs at forms.sdcostseg.com, next to the static site. Settings: wrangler.jsonc.
// Lead details are never written to the logs.
import { asText, checkAll, fields, subject, type Lead } from "../lib/lead";
import { site } from "../lib/site";

type Mail = { from: { email: string; name: string }; to: string; replyTo: { email: string; name: string }; subject: string; text: string };
type Sender = { send(mail: Mail): Promise<{ messageId: string }> };
type Limit = { limit(o: { key: string }): Promise<{ success: boolean }> };
type Env = { SEAN: Sender; TEST: Sender; TEST_TO?: string; LIMIT: Limit; TOTAL: Limit };
type Context = { waitUntil(p: Promise<unknown>): void };

const ORIGIN = "https://sdcostseg.com";
const cors = { "Access-Control-Allow-Origin": ORIGIN, "Access-Control-Allow-Methods": "POST", "Access-Control-Allow-Headers": "Content-Type", "Access-Control-Max-Age": "86400", Vary: "Origin" };
const answer = (status: number, message = "") => Response.json({ ok: status === 200, message }, { status, headers: cors });

// One home or office gets a whole IPv6 /64, so its addresses count as one visitor
const visitor = (ip: string) => {
  if (!ip.includes(":")) return ip;
  const [start, end] = ip.split("::"), a = start ? start.split(":") : [], b = end ? end.split(":") : [];
  const full = ip.includes("::") ? [...a, ...Array(Math.max(0, 8 - a.length - b.length)).fill("0"), ...b] : a;
  return full.slice(0, 4).map((x) => parseInt(x, 16).toString(16)).join(":");
};

// Remembers for an hour that a lead was sent, as a fingerprint without the details. If the answer got lost
// and the visitor sends again, Sean does not get it twice. A lead that was corrected in between is sent.
const sent = async (id: string, lead: Lead, test: boolean) => {
  const hash = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(JSON.stringify([id, test, fields.map((f) => lead[f])])));
  return `https://forms.sdcostseg.com/sent/${[...new Uint8Array(hash)].map((b) => b.toString(16).padStart(2, "0")).join("")}`;
};
const memory = () => (caches as unknown as { default: Cache }).default;

const worker = {
  async fetch(req: Request, env: Env, ctx: Context): Promise<Response> {
    if (req.headers.get("origin") !== ORIGIN) return answer(403, "Not allowed from here.");
    if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });
    if (req.method !== "POST") return answer(405, "Only POST.");
    if (!req.headers.get("content-type")?.includes("application/json")) return answer(415, "Only JSON.");
    if (!(await env.LIMIT.limit({ key: visitor(req.headers.get("cf-connecting-ip") ?? "unknown") })).success) return answer(429, "Too many tries. Wait a minute.");

    const raw = await req.text();
    if (raw.length > 8000) return answer(413, "Too long.");
    let body: Record<string, unknown>;
    try { body = JSON.parse(raw); } catch { return answer(400, "Not valid JSON."); }
    if (!body || typeof body !== "object") return answer(400, "Not valid JSON.");
    if (body.company_site) return answer(200); // a bot filled the hidden field

    // One line per value, so nothing typed into the form can add lines or headers to the email
    const lead = Object.fromEntries(fields.map((f) => [f, typeof body[f] === "string" ? (body[f] as string).replace(/[\u0000-\u001f\u007f\u2028\u2029]+/g, " ").trim().slice(0, 200) : ""])) as Lead;
    if (Object.keys(checkAll(lead)).length) return answer(422, "Some details are missing or wrong.");

    const test = body.test === true;
    if (test && !env.TEST_TO) return answer(503, "No test inbox is set.");

    const id = typeof body.id === "string" && /^[0-9a-f-]{36}$/i.test(body.id) ? body.id : "";
    const key = id && (await sent(id, lead, test));
    if (key && (await memory().match(key))) return answer(200);

    // For everyone together, so a flood from many addresses cannot fill the inbox. Only real leads count.
    if (!(await env.TOTAL.limit({ key: "all" })).success) return answer(429, "Too many tries. Wait a minute.");
    try {
      await (test ? env.TEST : env.SEAN).send({
        from: { email: "website@sdcostseg.com", name: "sdcostseg.com leads" }, // not his name: company filters block outside mail that uses an employee's name
        to: test ? env.TEST_TO! : site.email.toLowerCase(), // Cloudflare keeps the verified address in lower case
        replyTo: { email: lead.email, name: lead.name },
        subject: (test ? "[TEST] " : "") + subject(lead),
        text: `New lead from your website, sdcostseg.com.\n\n${asText(lead)}\n\nReply to this email to write to ${lead.name} directly.`,
      });
      if (key) ctx.waitUntil(memory().put(key, new Response("", { headers: { "Cache-Control": "max-age=3600" } })));
      return answer(200);
    } catch (e) {
      const code = String((e as { code?: unknown })?.code ?? "unknown");
      console.error("lead email failed", code);
      return answer(502, code);
    }
  },
};
export default worker;
