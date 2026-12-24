// Receives a lead from the form on sdcostseg.com and emails it to Sean through Cloudflare Email Sending.
// It runs at forms.sdcostseg.com, next to the static site. Settings: wrangler.jsonc.
// Lead details are never written to the logs.
import { asText, checkAll, fields, subject, type Lead } from "../lib/lead";
import { site } from "../lib/site";

type Mail = { from: { email: string; name: string }; to: string; replyTo: { email: string; name: string }; subject: string; text: string };
type Sender = { send(mail: Mail): Promise<{ messageId: string }> };
type Env = { SEAN: Sender; TEST: Sender; TEST_TO?: string; LIMIT: { limit(o: { key: string }): Promise<{ success: boolean }> } };

const ORIGIN = "https://sdcostseg.com";
const cors = { "Access-Control-Allow-Origin": ORIGIN, "Access-Control-Allow-Methods": "POST", "Access-Control-Allow-Headers": "Content-Type", "Access-Control-Max-Age": "86400", Vary: "Origin" };
const answer = (status: number, message = "") => Response.json({ ok: status === 200, message }, { status, headers: cors });

const worker = {
  async fetch(req: Request, env: Env): Promise<Response> {
    if (req.headers.get("origin") !== ORIGIN) return answer(403, "Not allowed from here.");
    if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });
    if (req.method !== "POST") return answer(405, "Only POST.");
    if (!req.headers.get("content-type")?.includes("application/json")) return answer(415, "Only JSON.");
    const { success } = await env.LIMIT.limit({ key: req.headers.get("cf-connecting-ip") ?? "unknown" });
    if (!success) return answer(429, "Too many tries. Wait a minute.");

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
    try {
      await (test ? env.TEST : env.SEAN).send({
        from: { email: "website@sdcostseg.com", name: "Sean Davis website" },
        to: test ? env.TEST_TO! : site.email,
        replyTo: { email: lead.email, name: lead.name },
        subject: (test ? "[TEST] " : "") + subject(lead),
        text: `New lead from your website, sdcostseg.com.\n\n${asText(lead)}\n\nReply to this email to write to ${lead.name} directly.`,
      });
      return answer(200);
    } catch (e) {
      const code = String((e as { code?: unknown })?.code ?? "unknown");
      console.error("lead email failed", code);
      return answer(502, code);
    }
  },
};
export default worker;
