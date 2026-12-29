import { headers } from "next/headers";
import { getSetting, listTokens } from "@/panel/lib/db";
import { requireAdmin } from "@/panel/lib/auth";
import ClaudeConnect from "./ClaudeConnect";

export const metadata = { title: "חיבור לקלוד" };

export default async function ClaudePage() {
  await requireAdmin();
  const [tokens, tail, h] = await Promise.all([listTokens(), getSetting("anthropic_key_tail"), headers()]);
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "";
  const proto = h.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https");
  const local = /^(localhost|127\.|\[::1\])/.test(host);
  return (
    <>
      <div className="pn-head">
        <div>
          <h1>חיבור לקלוד</h1>
          <p className="pn-head__sub">כותבים לקלוד במילים פשוטות מה לשנות באתר, והוא משנה. כל שינוי שלו נשמר בהיסטוריה, ואפשר לבטל אותו בלחיצה.</p>
        </div>
      </div>
      <ClaudeConnect origin={`${proto}://${host}`} local={local} tokens={tokens} keyTail={tail ?? ""} />
    </>
  );
}
