/* עזר לסקריפטים של הפאנל: קורא את wrangler.jsonc, ומריץ SQL על המסד. הנתונים עוברים בקובץ זמני, לא בשורת הפקודה */
import { randomBytes } from "node:crypto";
import { existsSync, readFileSync, unlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawnSync } from "node:child_process";

/** JSON עם הערות ופסיקים מיותרים, בלי לגעת במה שבתוך מרכאות */
export const parseJsonc = (s) =>
  JSON.parse(s.replace(/("(?:\\.|[^"\\])*")|\/\/[^\n]*|\/\*[\s\S]*?\*\//g, (_, str) => str ?? "").replace(/("(?:\\.|[^"\\])*")|,(?=\s*[}\]])/g, (_, str) => str ?? ""));

export function readConfig() {
  const file = ["wrangler.jsonc", "wrangler.json"].find(existsSync);
  if (!file) {
    console.error("אין wrangler.jsonc. מריצים את הסקריפט מהתיקייה של האתר, אחרי שהפאנל הותקן");
    process.exit(1);
  }
  const c = parseJsonc(readFileSync(file, "utf8"));
  const d1 = c.d1_databases?.find((d) => d.binding === "DB");
  if (!d1) {
    console.error(`אין חיבור למסד בשם DB ב-${file}`);
    process.exit(1);
  }
  return { file, db: d1.database_name, id: d1.database_id, site: String(c.vars?.SITE_URL ?? "").replace(/\/$/, "") };
}

export const q = (s) => `'${String(s).replace(/'/g, "''")}'`;

/** מריץ את ה-SQL ומחזיר את השורות של כל הפקודות יחד */
export function runSql(sql, { local }) {
  const { db } = readConfig();
  if (!/^[\w-]+$/.test(db)) throw new Error("שם מסד לא תקין");
  const file = join(tmpdir(), `panel-${randomBytes(6).toString("hex")}.sql`);
  writeFileSync(file, sql);
  let r;
  try {
    r = spawnSync(`npx wrangler d1 execute ${db} ${local ? "--local" : "--remote"} --file "${file}" --yes --json`, { shell: true, encoding: "utf8" });
  } finally {
    unlinkSync(file);
  }
  const out = r.stdout ?? "";
  if (r.status !== 0) {
    const text = (out + (r.stderr ?? "")).slice(-900);
    console.error(/no such table/.test(text) ? `הטבלאות עוד לא נוצרו. מריצים קודם: npm run panel:db${local ? "" : ":live"}` : `לא הצלחתי לכתוב למסד:\n${text}`);
    process.exit(1);
  }
  try {
    return JSON.parse(out.slice(out.search(/^\[/m))).flatMap((x) => x.results ?? []);
  } catch {
    return [];
  }
}
