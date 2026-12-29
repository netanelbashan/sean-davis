#!/usr/bin/env node
/*
 * יוצר מנהל לפאנל, או מחליף לו סיסמה אם המייל כבר קיים.
 * אין מסך הקמה באתר: מי שבונה את האתר מריץ את זה, ושולח ללקוח את המייל והסיסמה.
 *
 *   node scripts/panel-user.mjs <email> "<name>" --local     במחשב
 *   node scripts/panel-user.mjs <email> "<name>"             באתר החי
 *   node scripts/panel-user.mjs <email> --link               קישור חד-פעמי לסיסמה חדשה (חצי שעה), במקום סיסמה
 *   --password=<סיסמה>                                       סיסמה שבחרתם. באתר החי: לפחות 10 תווים
 *
 * הסיסמה לא מודפסת. היא נכתבת ל-panel-users.local.md, שלא עולה לגיטהאב, ומשם שולחים אותה ללקוח.
 */
import { createHash, pbkdf2Sync, randomBytes, randomInt } from "node:crypto";
import { appendFileSync, existsSync, writeFileSync } from "node:fs";
import { q, readConfig, runSql } from "./panel-d1.mjs";

const args = process.argv.slice(2);
const has = (f) => args.includes(f);
const local = has("--local");
const [emailArg, nameArg] = args.filter((a) => !a.startsWith("--"));
const email = (emailArg ?? "").trim().toLowerCase();
const name = (nameArg ?? "").trim().slice(0, 60) || email.split("@")[0];
const stop = (t) => {
  console.error(t);
  process.exit(1);
};
if (!/^[^\s@]{1,64}@[^\s@]{1,190}\.[^\s@]{2,}$/.test(email)) stop('שימוש: node scripts/panel-user.mjs <email> "<name>" [--local] [--link]');

const { site } = readConfig();
const origin = local ? "http://localhost:3000" : site;
if (!local && (!origin || /localhost/.test(origin))) stop("קודם כותבים ב-wrangler.jsonc את הכתובת של האתר החי, תחת vars.SITE_URL");

const OUT = "panel-users.local.md";
const note = (lines) => {
  if (!existsSync(OUT)) writeFileSync(OUT, "# מנהלי הפאנל\n\nהקובץ הזה לא עולה לגיטהאב. אחרי ששולחים ללקוח את הפרטים, אפשר למחוק אותם מכאן.\n");
  appendFileSync(OUT, `\n## ${name} · ${new Date().toLocaleString("he-IL", { timeZone: "Asia/Jerusalem" })}${local ? " · במחשב" : ""}\n${lines.map((l) => `- ${l}`).join("\n")}\n`);
};

if (has("--link")) {
  const token = randomBytes(24).toString("base64url");
  const hash = createHash("sha256").update(token).digest("hex");
  const rows = runSql(
    `INSERT INTO panel_password_resets (token_hash, user_id, expires_at) SELECT ${q(hash)}, id, datetime('now', '+30 minutes') FROM panel_users WHERE email = ${q(email)} RETURNING user_id;`,
    { local }
  );
  if (!rows.length) stop(`אין מנהל עם המייל ${email}`);
  note([`קישור לסיסמה חדשה, לחצי שעה: ${origin}/admin/reset?t=${token}`, `מייל: ${email}`]);
  console.log(`✓ הקישור מוכן, ונשמר ב-${OUT}. הוא עובד פעם אחת, במשך חצי שעה`);
  process.exit(0);
}

// 12 תווים בשלוש קבוצות, בלי אותיות שמתבלבלות (0/O, 1/l/I). כ-70 ביט של אקראיות
const ABC = "abcdefghijkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const pick = () => Array.from({ length: 4 }, () => ABC[randomInt(ABC.length)]).join("");
const manual = args.find((a) => a.startsWith("--password="))?.slice(11);
if (manual && !local && manual.length < 10) stop("באתר החי הסיסמה צריכה לפחות 10 תווים. בלי --password הסקריפט בוחר סיסמה חזקה לבד");
const password = manual || `${pick()}-${pick()}-${pick()}`;

// אותו פורמט כמו panel/lib/auth.ts: pbkdf2$100000$salt$hash
const salt = randomBytes(16);
const passHash = `pbkdf2$100000$${salt.toString("hex")}$${pbkdf2Sync(password, salt, 100_000, 32, "sha256").toString("hex")}`;

runSql(
  `INSERT INTO panel_users (name, email, pass_hash) VALUES (${q(name)}, ${q(email)}, ${q(passHash)})
ON CONFLICT(email) DO UPDATE SET pass_hash = excluded.pass_hash${nameArg ? ", name = excluded.name" : ""};
DELETE FROM panel_password_resets WHERE user_id = (SELECT id FROM panel_users WHERE email = ${q(email)});`,
  { local }
);
note([`כניסה: ${origin}/admin`, `מייל: ${email}`, `סיסמה: ${password}`]);
console.log(`✓ ${email} יכול להיכנס ${local ? "במחשב" : "באתר החי"}. המייל והסיסמה נשמרו ב-${OUT}`);
