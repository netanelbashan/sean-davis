"use client";
import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ago } from "@/panel/lib/types";
import type { TokenRow } from "@/panel/lib/db";
import { createToken, removeApiKey, revokeToken, saveApiKey } from "@/panel/actions";
import { SureButton, useToast } from "@/panel/ui/shell";
import { PANEL } from "@/panel/site/config";

function Copy({ text }: { text: string }) {
  const [done, setDone] = useState(false);
  return (
    <div className="pn-copy">
      <code>{text}</code>
      <button
        type="button"
        className="pn-btn pn-btn--ghost pn-btn--small"
        onClick={() => navigator.clipboard.writeText(text).then(() => (setDone(true), setTimeout(() => setDone(false), 1800)))}
      >
        {done ? "הועתק" : "העתקה"}
      </button>
    </div>
  );
}

const EXAMPLES = ["תחליף את הכותרת בדף הבית למשהו חגיגי לפורים", "תבנה עמוד חדש על הסדנה של חודש הבא, ותשמור אותו כטיוטה", "תחזיר את האתר למה שהיה אתמול בבוקר"];

export default function ClaudeConnect({ origin, local, tokens, keyTail }: { origin: string; local: boolean; tokens: TokenRow[]; keyTail: string }) {
  const router = useRouter();
  const toast = useToast();
  const [pending, start] = useTransition();
  const [label, setLabel] = useState("");
  const [fresh, setFresh] = useState("");
  const [key, setKey] = useState("");
  const url = fresh ? `${origin}/api/mcp/${fresh}` : "";

  return (
    <div className="pn-grid">
      {/* ---------- קלוד במחשב ---------- */}
      <section className="pn-card">
        <div className="pn-card__h">
          <h2>יש לכם קלוד במחשב</h2>
        </div>
        <p className="pn-hint" style={{ marginTop: 0 }}>
          מחברים את האתר לקלוד שלכם פעם אחת, ומאז כותבים לו בשיחה רגילה: &quot;תקצר את הפסקה שבראש דף הבית&quot;.
        </p>
        {local && (
          <p className="pn-callout" style={{ margin: "0 0 14px" }}>
            קלוד מתחבר רק לאתר שבאוויר. כאן, במחשב של הפיתוח, הקישור לא יעבוד. צרו אותו מהפאנל של האתר החי.
          </p>
        )}

        {fresh ? (
          <div className="pn-callout pn-callout--blue" style={{ marginBottom: 14 }}>
            <b>הקישור שלכם</b>
            <Copy text={url} />
            <p className="pn-hint" style={{ margin: "8px 0 0" }}>
              שמרו אותו עכשיו: הוא מוצג רק פעם אחת. מי שמחזיק בו יכול לערוך את האתר, אז לא שולחים אותו לאף אחד.
            </p>
          </div>
        ) : (
          <form
            className="pn-askbar"
            style={{ marginBottom: 14 }}
            onSubmit={(e) => {
              e.preventDefault();
              start(async () => {
                const r = await createToken(label || "קלוד");
                if (!r.ok) return toast({ text: r.error, error: true });
                setFresh(r.value);
                setLabel("");
                router.refresh();
              });
            }}
          >
            <label className="pn-field" style={{ flex: 1, margin: 0 }}>
              <span className="pn-label">
                שם לחיבור <small>כדי לזהות אותו אחר כך</small>
              </span>
              <input className="pn-input" maxLength={60} placeholder="המחשב במשרד" value={label} onChange={(e) => setLabel(e.target.value)} />
            </label>
            <button className="pn-btn" disabled={pending}>
              ליצור קישור חיבור
            </button>
          </form>
        )}

        <ol className="pn-steps">
          <li>
            <span>
              פותחים את{" "}
              <a href="https://claude.ai/customize/connectors" target="_blank" rel="noreferrer">
                עמוד החיבורים של קלוד
              </a>{" "}
              (אותו חשבון משמש את האתר ואת האפליקציה במחשב).
            </span>
          </li>
          <li>
            <span>
              לוחצים <b dir="ltr">+ Add</b> ואז <b dir="ltr">Add custom connector</b>.
            </span>
          </li>
          <li>
            <span>
              מדביקים את הקישור, לוחצים <b dir="ltr">Continue</b>, קוראים לחיבור &quot;{PANEL.name}&quot;, ובשיטת הכניסה בוחרים <b dir="ltr">No sign-in</b>. הקישור עצמו הוא הסיסמה.
            </span>
          </li>
          <li>
            <span>
              <b dir="ltr">Add</b> ואז <b dir="ltr">Connect</b>. זהו. פותחים שיחה חדשה וכותבים מה לשנות.
            </span>
          </li>
        </ol>

        <details style={{ marginTop: 14 }}>
          <summary className="pn-hint" style={{ cursor: "pointer" }}>
            עובדים עם Claude Code?
          </summary>
          <p className="pn-hint" style={{ margin: "8px 0 0" }}>
            מריצים את השורה הזאת בטרמינל, ובודקים עם <code dir="ltr">/mcp</code> שהחיבור פעיל:
          </p>
          <Copy text={`claude mcp add --transport http ${PANEL.shortName} ${url || `${origin}/api/mcp/<הקישור>`}`} />
        </details>

        <p className="pn-label" style={{ marginTop: 18 }}>
          דוגמאות למה אפשר לבקש
        </p>
        <ul className="pn-quotes">
          {EXAMPLES.map((q) => (
            <li key={q}>&quot;{q}&quot;</li>
          ))}
        </ul>

        {tokens.length > 0 && (
          <>
            <p className="pn-label" style={{ marginTop: 18 }}>
              חיבורים פעילים
            </p>
            <ul className="pn-rows">
              {tokens.map((t) => (
                <li key={t.id} className="pn-row">
                  <div className="pn-row__main">
                    <span className="pn-row__t">{t.label}</span>
                    <span className="pn-row__s">
                      {t.user_name ? `נוצר על ידי ${t.user_name} · ` : ""}
                      {t.last_used ? `בשימוש ${ago(t.last_used)}` : "עוד לא בשימוש"}
                    </span>
                  </div>
                  <div className="pn-row__do">
                    <SureButton sure="בטוח? לנתק" onSure={() => start(async () => (await revokeToken(t.id), toast({ text: "החיבור נותק" }), router.refresh()))}>
                      ניתוק
                    </SureButton>
                  </div>
                </li>
              ))}
            </ul>
          </>
        )}
      </section>

      {/* ---------- מפתח API ---------- */}
      <section className="pn-card">
        <div className="pn-card__h">
          <h2>אין לכם קלוד במחשב</h2>
        </div>
        {keyTail ? (
          <>
            <p className="pn-hint" style={{ marginTop: 0 }}>
              קלוד מחובר <span dir="ltr">(····{keyTail})</span>. כותבים לו במסך הבית מה לשנות, והוא מתקן מיד.
            </p>
            <Link href="/admin" className="pn-btn">
              לכתוב לקלוד במסך הבית
            </Link>
            <div style={{ marginTop: 18, paddingTop: 14, borderTop: "1px solid var(--pn-line)" }}>
              <SureButton sure="בטוח? לנתק את המפתח" onSure={() => start(async () => (await removeApiKey(), toast({ text: "המפתח הוסר" }), router.refresh()))}>
                לנתק את המפתח
              </SureButton>
            </div>
          </>
        ) : (
          <>
            <p className="pn-hint" style={{ marginTop: 0 }}>
              מחברים מפתח של קלוד פעם אחת, ומאז כותבים במסך הבית מה לשנות, והוא מתקן מיד.
            </p>
            <ol className="pn-steps">
              <li>
                <span>
                  נכנסים ל-
                  <a href="https://platform.claude.com" target="_blank" rel="noreferrer" dir="ltr">
                    platform.claude.com
                  </a>{" "}
                  ונרשמים. זה חשבון נפרד מהמנוי לקלוד.
                </span>
              </li>
              <li>
                <span>
                  ב-<b dir="ltr">Billing</b> מוסיפים קרדיט. תיקון קטן עולה בערך כמה סנטים.
                </span>
              </li>
              <li>
                <span>
                  ב-<b dir="ltr">API keys</b> לוחצים <b dir="ltr">Create key</b>, מעתיקים ומדביקים כאן.
                </span>
              </li>
            </ol>
            <form
              className="pn-askbar"
              style={{ marginTop: 14 }}
              onSubmit={(e) => {
                e.preventDefault();
                start(async () => {
                  const r = await saveApiKey(key);
                  if (!r.ok) return toast({ text: r.error, error: true });
                  setKey("");
                  toast({ text: "קלוד מחובר" });
                  router.refresh();
                });
              }}
            >
              <label className="pn-field" style={{ flex: 1, margin: 0 }}>
                <span className="pn-label">
                  המפתח <small>נשמר מוצפן, ולא מוצג שוב</small>
                </span>
                <input className="pn-input pn-input--ltr" type="password" autoComplete="off" placeholder="sk-ant-..." value={key} onChange={(e) => setKey(e.target.value)} />
              </label>
              <button className="pn-btn" disabled={pending || !key.trim()}>
                לחבר
              </button>
            </form>
          </>
        )}
      </section>
    </div>
  );
}
