// Receives a lead and emails it to Sean through Resend.
// Not used on GitHub Pages, see lib/send.ts.
// Needs RESEND_API_KEY and LEAD_FROM (an address on a domain verified in Resend). See .env.example.
// While developing without a key, leads go to .data/leads.jsonl so the whole flow can be tested. No email is sent.
import { appendFile, mkdir } from "node:fs/promises";
import { asText, checkAll, fields, subject, type Lead } from "@/lib/lead";
import { site } from "@/lib/site";

const hits = new Map<string, number[]>(); // a light brake per server instance; the host's firewall is the real one
const tooMany = (ip: string) => {
  const now = Date.now(), recent = (hits.get(ip) ?? []).filter((t) => now - t < 600_000);
  recent.push(now); hits.set(ip, recent); if (hits.size > 5000) hits.clear();
  return recent.length > 8;
};

export async function POST(req: Request) {
  if (!req.headers.get("content-type")?.includes("application/json")) return Response.json({ ok: false }, { status: 415 });
  const raw = await req.text();
  if (raw.length > 8000) return Response.json({ ok: false }, { status: 413 });
  let body: Record<string, unknown>;
  try { body = JSON.parse(raw); } catch { return Response.json({ ok: false }, { status: 400 }); }
  if (!body || typeof body !== "object") return Response.json({ ok: false }, { status: 400 });
  if (body.company_site) return Response.json({ ok: true }); // a bot filled the hidden field
  if (tooMany(req.headers.get("x-forwarded-for")?.split(",")[0].trim() || "local")) return Response.json({ ok: false }, { status: 429 });

  const lead = Object.fromEntries(fields.map((f) => [f, typeof body[f] === "string" ? (body[f] as string).trim().slice(0, 200) : ""])) as Lead;
  const errors = checkAll(lead);
  if (Object.keys(errors).length) return Response.json({ ok: false, errors }, { status: 422 });
  const id = typeof body.id === "string" && /^[\w-]{8,64}$/.test(body.id) ? body.id : crypto.randomUUID();

  const key = process.env.RESEND_API_KEY, from = process.env.LEAD_FROM;
  if (!key || !from) {
    if (process.env.NODE_ENV === "production") { console.error("lead not sent: RESEND_API_KEY or LEAD_FROM is missing"); return Response.json({ ok: false }, { status: 503 }); }
    await mkdir(".data", { recursive: true });
    await appendFile(".data/leads.jsonl", JSON.stringify({ id, at: new Date().toISOString(), subject: subject(lead), ...lead }) + "\n");
    return Response.json({ ok: true, test: true });
  }

  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST", signal: AbortSignal.timeout(10_000),
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json", "Idempotency-Key": id },
      body: JSON.stringify({ from, to: [process.env.LEAD_TO || site.email], reply_to: lead.email, subject: subject(lead), text: `New lead from your website.\n\n${asText(lead)}\n\nReply to this email to write to ${lead.name} directly.` }),
    });
    if (res.ok) return Response.json({ ok: true });
    console.error("lead email failed", res.status);
  } catch (e) { console.error("lead email failed", e instanceof Error ? e.name : "unknown"); }
  return Response.json({ ok: false }, { status: 502 });
}
