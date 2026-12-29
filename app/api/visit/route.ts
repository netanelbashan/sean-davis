/* האתר מודיע שנפתח עמוד. מנהלים מחוברים ורובוטים לא נספרים */
import { clientIp, currentUser } from "@/panel/lib/auth";
import { recordVisit } from "@/panel/lib/visits";

const none = () => new Response(null, { status: 204, headers: { "cache-control": "no-store" } });

export async function POST(req: Request) {
  const origin = req.headers.get("origin");
  if (!origin || origin !== new URL(req.url).origin) return none();
  const raw = await req.text();
  if (raw.length > 600) return none();
  try {
    const b = JSON.parse(raw) as { path?: unknown; from?: unknown };
    if (typeof b.path === "string" && !(await currentUser()))
      await recordVisit({ path: b.path, from: typeof b.from === "string" ? b.from.slice(0, 80) : "", ip: await clientIp(), agent: req.headers.get("user-agent") ?? "" });
  } catch (e) {
    console.error("visit not counted", e);
  }
  return none();
}
