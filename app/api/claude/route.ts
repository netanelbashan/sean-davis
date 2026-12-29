/*
 * "לשלוח לקלוד": הערה שנכתבה באתר עוברת לקלוד דרך מפתח ה-API של הלקוח, וקלוד מתקן מיד.
 * התשובה היא זרם NDJSON: שורה לכל צעד, כדי שהעורך יראה מה קורה.
 */
import Anthropic from "@anthropic-ai/sdk";
import { currentUser, decrypt } from "@/panel/lib/auth";
import { advancedFor } from "@/panel/lib/mode";
import { getNote, getSetting, resolveNote } from "@/panel/lib/db";
import { SYSTEM_PROMPT, TOOLS, runTool } from "@/panel/lib/agent-tools";

const MAX_TURNS = 16;
const STATUS: Record<string, string> = {
  site_overview: "מסתכל על האתר...",
  get_page_content: "קורא את העמוד...",
  update_text: "משנה טקסט...",
  list_items: "עובר על הרשימה...",
  get_item: "קורא את הפריט...",
  save_item: "שומר...",
  list_notes: "קורא את ההערות...",
  resolve_note: "מסמן את ההערה כטופלה...",
  list_versions: "בודק בהיסטוריה...",
  restore_version: "משחזר גרסה...",
  list_media: "מחפש תמונה בספרייה...",
  create_page: "יוצר עמוד...",
  update_page_sections: "מעדכן את העמוד...",
};

const tools: Anthropic.Beta.BetaTool[] = TOOLS.map((t) => ({
  name: t.name,
  description: t.description,
  input_schema: t.inputSchema as Anthropic.Beta.BetaTool.InputSchema,
}));

export async function POST(req: Request) {
  const origin = req.headers.get("origin");
  if (!origin || origin !== new URL(req.url).origin) return new Response("לא מורשה", { status: 403 });
  const user = await currentUser();
  if (!user) return new Response("צריך להתחבר מחדש", { status: 401 });

  const body = (await req.json().catch(() => ({}))) as { noteId?: unknown };
  const note = Number.isInteger(body.noteId) ? await getNote(body.noteId as number) : undefined;
  if (!note) return new Response("ההערה לא נמצאה", { status: 404 });
  if (note.status !== "open") return new Response("ההערה כבר טופלה", { status: 409 });

  const stored = await getSetting("anthropic_key");
  if (!stored) return new Response("עוד לא חיברתם מפתח של קלוד", { status: 400 });
  const apiKey = await decrypt(stored).catch(() => "");
  if (!apiKey) return new Response("המפתח השמור לא תקין. חברו אותו מחדש", { status: 400 });

  const client = new Anthropic({ apiKey, maxRetries: 1 });
  const actor = { name: user.name, source: "claude" as const, advanced: await advancedFor(user.id) };
  const task =
    `${user.name} wrote this note on the page ${note.path}` +
    (note.target ? `, on the field with key "${note.target}" (${note.target_label})` : "") +
    `:\n\n${note.body}\n\nHandle it now. When done, call resolve_note with id ${note.id} and a short Hebrew reply.`;

  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const enc = new TextEncoder();
      const send = (ev: { type: string; text?: string }) => controller.enqueue(enc.encode(JSON.stringify(ev) + "\n"));
      const messages: Anthropic.Beta.BetaMessageParam[] = [{ role: "user", content: task }];
      try {
        send({ type: "status", text: "קלוד קורא את ההערה..." });
        let reply = "";
        for (let turn = 0; turn < MAX_TURNS; turn++) {
          const res = await client.beta.messages.create({
            model: "claude-opus-5-6",
            max_tokens: 16000,
            system: SYSTEM_PROMPT,
            tools,
            messages,
            output_config: { effort: "medium" },
            betas: ["server-side-fallback-2026-07-01"],
            fallbacks: "default",
          });
          messages.push({ role: "assistant", content: res.content });
          reply = res.content.flatMap((b) => (b.type === "text" ? [b.text] : [])).join("\n").trim() || reply;

          if (res.stop_reason === "end_turn") break;
          if (res.stop_reason === "pause_turn") continue;
          if (res.stop_reason === "refusal") throw new Error("קלוד לא יכול לטפל בבקשה הזאת");
          if (res.stop_reason !== "tool_use") throw new Error("קלוד עצר באמצע. נסו לכתוב את ההערה קצר יותר");

          const results: Anthropic.Beta.BetaToolResultBlockParam[] = [];
          for (const b of res.content) {
            if (b.type !== "tool_use") continue;
            send({ type: "tool", text: STATUS[b.name] ?? "עובד..." });
            const r = await runTool(b.name, b.input, actor);
            results.push({ type: "tool_result", tool_use_id: b.id, content: r.text, is_error: r.isError });
          }
          messages.push({ role: "user", content: results });
          if (turn === MAX_TURNS - 1) throw new Error("זה לקח לקלוד יותר מדי צעדים. נסו לפרק את ההערה לכמה הערות קטנות");
        }
        // אם קלוד לא סגר את ההערה בעצמו, סוגרים אותה עם התשובה שלו
        const after = await getNote(note.id);
        if (after?.status === "open") await resolveNote(note.id, reply.slice(0, 600) || "טופל");
        send({ type: "done", text: reply || "טופל" });
      } catch (e) {
        let text = "קלוד לא זמין כרגע. נסו שוב בעוד רגע";
        if (e instanceof Anthropic.AuthenticationError) text = "המפתח של קלוד לא עובד. בדקו אותו בעמוד \"חיבור לקלוד\"";
        else if (e instanceof Anthropic.RateLimitError) text = "קלוד עמוס כרגע, או שנגמרה המכסה בחשבון. נסו שוב בעוד דקה";
        else if (e instanceof Anthropic.APIError) text = e.status === 400 && /credit/i.test(e.message) ? "נגמר הקרדיט בחשבון של קלוד" : text;
        else if (e instanceof Error && /[\u0590-\u05ff]/.test(e.message)) text = e.message;
        console.error("claude note failed", e);
        send({ type: "error", text });
      } finally {
        controller.close();
      }
    },
  });

  return new Response(stream, { headers: { "content-type": "application/x-ndjson; charset=utf-8", "cache-control": "no-store", "x-accel-buffering": "no" } });
}
