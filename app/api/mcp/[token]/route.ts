/*
 * חיבור לקלוד שמותקן אצל הלקוח (Claude Desktop, claude.ai, Claude Code).
 * MCP על HTTP, בלי סשן: כל בקשה עומדת בפני עצמה. הקוד שבכתובת הוא ההרשאה, ובמסד נשמר רק הגיבוב שלו.
 */
import { findToken, touchToken } from "@/panel/lib/db";
import { sha256 } from "@/panel/lib/auth";
import { advancedFor } from "@/panel/lib/mode";
import { PANEL } from "@/panel/site/config";
import { SYSTEM_PROMPT, TOOLS, runTool } from "@/panel/lib/agent-tools";

const VERSIONS = ["2026-07-28", "2025-11-25", "2025-06-18", "2025-03-26"];
type Rpc = { jsonrpc?: string; id?: string | number | null; method?: string; params?: Record<string, unknown> };

const json = (body: unknown, status = 200) => Response.json(body, { status, headers: { "cache-control": "no-store" } });
const ok = (id: Rpc["id"], result: unknown) => json({ jsonrpc: "2.0", id, result });
const err = (id: Rpc["id"], code: number, message: string, status = 200) => json({ jsonrpc: "2.0", id: id ?? null, error: { code, message } }, status);

export async function POST(req: Request, { params }: RouteContext<"/api/mcp/[token]">) {
  // דפדפן שמנסה לקרוא לכאן מאתר אחר נחסם. הבקשות של קלוד מגיעות משרת, בלי Origin
  const origin = req.headers.get("origin");
  if (origin && origin !== new URL(req.url).origin) return err(null, -32600, "Origin not allowed", 403);

  const { token } = await params;
  if (!/^[\w-]{20,64}$/.test(token)) return err(null, -32001, "Unknown connection link", 401);
  const row = await findToken(await sha256(token));
  if (!row) return err(null, -32001, "This connection link was revoked. Create a new one in the panel", 401);

  let msg: Rpc;
  try {
    msg = (await req.json()) as Rpc;
  } catch {
    return err(null, -32700, "Parse error", 400);
  }
  if (!msg || typeof msg !== "object" || Array.isArray(msg) || typeof msg.method !== "string") return err(null, -32600, "Invalid request", 400);

  // הודעה בלי id היא notification: מאשרים ולא עונים
  if (msg.id === undefined || msg.id === null) return new Response(null, { status: 202 });
  const id = msg.id;
  await touchToken(row.id);

  switch (msg.method) {
    case "initialize": {
      const asked = String(msg.params?.protocolVersion ?? "");
      return ok(id, {
        protocolVersion: VERSIONS.includes(asked) ? asked : "2025-11-25",
        capabilities: { tools: { listChanged: false } },
        serverInfo: { name: PANEL.shortName, title: PANEL.name, version: "1.0.0" },
        instructions: SYSTEM_PROMPT,
      });
    }
    case "ping":
      return ok(id, {});
    case "tools/list":
      return ok(id, {
        tools: TOOLS.map((t) => ({
          name: t.name,
          title: t.title,
          description: t.description,
          inputSchema: t.inputSchema,
          annotations: { title: t.title, readOnlyHint: !!t.readOnly, destructiveHint: !!t.destructive, idempotentHint: !!t.readOnly, openWorldHint: false },
        })),
      });
    case "tools/call": {
      const name = String(msg.params?.name ?? "");
      if (!TOOLS.some((t) => t.name === name)) return err(id, -32602, `Unknown tool: ${name}`);
      const r = await runTool(name, msg.params?.arguments, { name: row.user_name, source: "claude", advanced: await advancedFor(row.user_id) });
      return ok(id, { content: [{ type: "text", text: r.text }], isError: r.isError });
    }
    default:
      return err(id, -32601, `Method not found: ${msg.method}`);
  }
}

export function GET() {
  return new Response("This MCP endpoint takes POST requests only", { status: 405, headers: { allow: "POST" } });
}

export function DELETE() {
  return new Response(null, { status: 405, headers: { allow: "POST" } });
}
