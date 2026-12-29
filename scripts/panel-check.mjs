#!/usr/bin/env node
/*
 * בודק את החיבור בין האתר לפאנל. מריצים מתיקיית האתר: node scripts/panel-check.mjs [--live]
 * ✗ = חייבים לתקן. ! = להסתכל ולהחליט. עם --live בודק גם שהכל מוכן לעלייה לאוויר.
 */
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { readConfig } from "./panel-d1.mjs";

const LIVE = process.argv.includes("--live");
const base = existsSync("src/app") ? "src/" : "";
const red = [];
const yellow = [];
const ok = [];
const files = (d) => (existsSync(d) ? readdirSync(d).flatMap((f) => (/^(node_modules|\..*)$/.test(f) ? [] : statSync(join(d, f)).isDirectory() ? files(join(d, f)) : [join(d, f).replace(/\\/g, "/")])) : []);
const read = (f) => readFileSync(f, "utf8");
const SKIP = new RegExp(`^(${base}panel/|${base}app/\\(panel\\)/|${base}app/(api/(mcp|claude)|media)/|scripts/|migrations/|public/|out/|dist/|build/)`);
const code = files(base || ".").map((f) => f.replace(/^\.\//, "")).filter((f) => /\.(tsx?|jsx?)$/.test(f) && !/\.d\.ts$|\.config\./.test(f));
const site = code.filter((f) => !SKIP.test(f));
if (!existsSync(`${base}panel/site/fields.ts`)) {
  console.error("✗ אין כאן פאנל. מריצים מתיקיית האתר, אחרי ההתקנה");
  process.exit(1);
}

/* ---------- 1. המפתחות באתר מול הרשימה ---------- */
const fieldsSrc = read(`${base}panel/site/fields.ts`);
const fields = new Map();
for (const m of fieldsSrc.matchAll(/^\s*["']?([\w.-]+)["']?\s*:\s*f\(\s*["'`]([\w-]+)["'`]/gm)) fields.set(m[1], m[2]);
const used = new Map();
const all = [...site, `${base}panel/site/Frame.tsx`].filter(existsSync);
const text = new Map(all.map((f) => [f, read(f)]));
let dynamicKeys = false;
for (const [f, s] of text) {
  for (const m of s.matchAll(/["'`]c:([\w.-]+)["'`]/g)) used.set(m[1], f);
  for (const m of s.matchAll(/useText\(\s*["'`]([\w.-]+)["'`]/g)) used.set(m[1], f);
  for (const m of s.matchAll(/\[\s*["'`]([\w-]+(?:\.[\w-]+)+)["'`]\s*\]/g)) if (fields.has(m[1])) used.set(m[1], f);
  if (/`c:[\w.-]*\$\{|useText\(\s*`/.test(s)) dynamicKeys = true;
}
for (const [k, f] of used) if (!fields.has(k)) red.push(`${f}: המפתח c:${k} לא רשום ב-panel/site/fields.ts, ולכן לא יוצג ולא יישמר`);
const unused = [...fields.keys()].filter((k) => !used.has(k) && !/^(brand\.name|meta\.)/.test(k));
if (unused.length && !dynamicKeys) yellow.push(`שדות שרשומים ולא מופיעים באתר (${unused.length}): ${unused.slice(0, 12).join(", ")}${unused.length > 12 ? "..." : ""}`);
if (/^\s*\/\//m.test(fieldsSrc) === false && fields.size < 5) yellow.push(`רק ${fields.size} שדות רשומים. רוב הטקסטים של האתר עוד לא ניתנים לעריכה`);
const pages = new Set([...(fieldsSrc.match(/export const PAGES[\s\S]*?\n\};/)?.[0] ?? "").matchAll(/^ {2}["']?([\w-]+)["']?\s*:\s*\{/gm)].map((m) => m[1]));
for (const [k, p] of fields) if (!pages.has(p)) red.push(`fields.ts: השדה ${k} שייך לעמוד "${p}", שלא מופיע ב-PAGES`);
if (!red.length) ok.push(`${fields.size} שדות, וכל המפתחות באתר מוכרים`);

/* ---------- 2. טקסטים שנשארו כתובים בקוד ---------- */
const HEB = /[\u0590-\u05FF]/;
const left = [];
for (const [f, s] of text) {
  if (/(^|\/)(robots|sitemap|manifest|opengraph-image|not-found|error|global-error)\.\w+$/.test(f)) continue;
  s.split("\n").forEach((line, i) => {
    const l = line.replace(/\/\*.*?\*\/|\/\/.*$|\{\/\*.*?\*\/\}/g, "");
    if (!HEB.test(l) || /aria-|label=|placeholder=|title:|description:|Error|error|console|^\s*\*|^\s*\/\*/.test(line)) return;
    if (/>[^<>{}]*[\u0590-\u05FF][^<>{}]*</.test(l) || /^\s*[\u0590-\u05FF"'(\d][^=;{}]*$/.test(l)) left.push(`${f}:${i + 1}  ${l.trim().slice(0, 60)}`);
  });
}
if (left.length) yellow.push(`טקסטים שכתובים בקוד ולא ניתנים לעריכה (${left.length}). כל אחד: או <E>, או להשאיר בכוונה\n     ${left.slice(0, 25).join("\n     ")}${left.length > 25 ? `\n     ועוד ${left.length - 25}` : ""}`);

/* ---------- 3. גבולות ---------- */
for (const f of [...site, ...files(`${base}app/(site)`)].filter((x, i, a) => a.indexOf(x) === i && !x.includes("app/(site)/admin/") && /\.(tsx?|jsx?)$/.test(x))) {
  const s = read(f);
  if (/panel\/lib\/db["']/.test(s)) red.push(`${f}: האתר קורא דרך @/panel/lib/site ולא ישר מ-db. אחרת תצוגה של גרסה קודמת לא תעבוד`);
  if (/dynamic\s*=\s*["'](force-static|error)["']/.test(s)) red.push(`${f}: force-static. שינויים מהפאנל לא יופיעו בו`);
}
for (const f of [`${base}panel/actions.ts`, `${base}panel/live.ts`, ...code.filter((x) => x.includes("(panel)"))]) {
  const s = read(f);
  if (!/^\s*["']use server["']/.test(s)) continue;
  const OPEN = /^(login|logout|resetPassword)$/;
  for (const part of s.split(/^export async function /m).slice(1)) {
    const name = part.match(/^\w+/)[0];
    const body = part.split(/^\}/m)[0];
    if (!OPEN.test(name) && !/requireAdmin\(|editor\(|actor\(|currentUser\(/.test(body)) red.push(`${f}: הפעולה ${name} לא בודקת מי מחובר (requireAdmin). כל אחד באינטרנט יכול לקרוא לה`);
  }
}
const layout = files(`${base}app/(site)`).find((f) => /\(site\)\/layout\.\w+$/.test(f));
if (!layout || !/<PanelProvider/.test(read(layout))) red.push("ה-layout של האתר לא עטוף ב-PanelProvider");
if (["tsx", "jsx", "js"].some((x) => existsSync(`${base}app/layout.${x}`))) red.push("יש app/layout מעל האתר והפאנל. הוא צריך להיות ב-app/(site), אחרת העיצוב של האתר נכנס לפאנל");
const bare = (s) => s.replace(/\/\*[\s\S]*?\*\/|^\s*\/\/.*$/gm, "");
const frame = bare(read(`${base}panel/site/Frame.tsx`));
const layoutSrc = layout ? bare(read(layout)) : "";
if (/<main\b/.test(layoutSrc) && /<main\b/.test(frame)) red.push("גם ה-layout וגם panel/site/Frame.tsx מוסיפים <main>. ב-Frame.tsx מחליפים ל-div");
const home = files(`${base}app/(site)`).find((f) => /\(site\)\/page\.\w+$/.test(f));
if (home && /<(Header|Nav|Navbar|Footer)\b/.test(read(home)) && !/<(Header|Nav|Navbar|Footer)\b/.test(frame + layoutSrc)) red.push("התפריט והתחתית כתובים בתוך דף הבית, ולכן חסרים בעמודים שנפתחים בפאנל. מוסיפים אותם ב-panel/site/Frame.tsx");
if (!site.some((f) => /sendInquiry/.test(text.get(f) ?? ""))) yellow.push("אין באתר טופס שמחובר לפניות (sendInquiry). בלי זה מסך הפניות בפאנל יישאר ריק");

/* ---------- 4. הגדרות וסודות ---------- */
const cfg = read(`${base}panel/site/config.ts`);
if (/name: "שם העסק"/.test(cfg)) red.push("panel/site/config.ts עוד לא מולא: שם העסק");
if (/shortName: "my-site"/.test(cfg) || /about: "a small business in Israel"/.test(cfg)) yellow.push("panel/site/config.ts: כדאי למלא shortName ו-about, קלוד משתמש בהם");
if (/whatsapp: ""/.test(cfg) && /help: \{ name: ""/.test(cfg)) yellow.push('panel/site/config.ts: בלי help, "שכחתי סיסמה" לא אומר למי לפנות');
else if (/help: \{[^}]*whatsapp: ""/.test(cfg)) yellow.push('panel/site/config.ts: ב-help אין מספר וואטסאפ, ולכן ב"שכחתי סיסמה" אין כפתור לכתוב לכם');
for (const m of cfg.matchAll(/\b(hero|logo): "(\/[^"]+)"/g)) if (!existsSync(`public${m[2]}`)) red.push(`panel/site/config.ts: הקובץ public${m[2]} לא קיים`);
/* העורך: האזורים של דף הבית, והתמונות לדוגמה */
const build = read(`${base}panel/site/build.ts`).replace(/\/\*[\s\S]*?\*\/|^\s*\/\/.*$/gm, "");
const zones = [...(build.match(/HOME: Record<string, string> = \{([^}]*)\}/)?.[1] ?? "").matchAll(/["']?([\w-]+)["']?\s*:\s*["'`]/g)].map((m) => m[1]);
const homeSrc = home ? read(home) : "";
for (const z of zones) if (!/^home[a-z]+$/.test(z)) red.push(`panel/site/build.ts: המפתח ${z} ב-HOME צריך להתחיל ב-home ולהיות באותיות קטנות בלבד, למשל home${z.toLowerCase().replace(/[^a-z]/g, "")}`);
if (!zones.length) yellow.push("panel/site/build.ts: דף הבית לא מחובר לעורך, ולכן אי אפשר להזיז או להסתיר בו אזורים. references/connect-site.md, \"דף הבית בעורך\"");
else if (!/<HomeBlocks/.test(homeSrc)) red.push("HOME מולא ב-panel/site/build.ts, אבל בדף הבית אין <HomeBlocks>");
else for (const z of zones) if (!homeSrc.includes(z)) red.push(`דף הבית: האזור ${z} רשום ב-panel/site/build.ts ולא נשלח ל-<HomeBlocks>`);
if (/images: \[\s*\]/.test(build)) yellow.push("panel/site/build.ts: אין תמונות לדוגמה, ולכן אזור מוכן נפתח ריק. שמים ב-SAMPLE.images שלוש תמונות מהאתר");
for (const m of build.matchAll(/"(\/[\w./-]+\.(?:webp|png|jpe?g|svg|avif))"/g)) if (!existsSync(`public${m[1]}`)) red.push(`panel/site/build.ts: התמונה public${m[1]} לא קיימת`);
/* מערכת העיצוב: כל צבע מחובר למשתנה שבאמת קיים ב-CSS, עם אותו ערך */
const design = read(`${base}panel/site/design.ts`);
const css = files(base || ".").filter((f) => /\.css$/.test(f) && !/^(\.\/)?(src\/)?panel\//.test(f)).map(read).join("\n");
if (/accent: \{ label: "צבע המותג"[^\n]*vars: \[\]/.test(design)) red.push("panel/site/design.ts עוד לא מולא: הצבעים, הגופנים והכללים של האתר");
for (const m of design.matchAll(/d: "(#[0-9a-fA-F]{6})", vars: \[([^\]]*)\]/g))
  for (const v of m[2].matchAll(/"(--[\w-]+)"/g)) {
    const here = css.match(new RegExp(`${v[1]}:\\s*([^;}]+)`))?.[1].trim().toLowerCase();
    if (!here) red.push(`design.ts: המשתנה ${v[1]} לא קיים ב-CSS של האתר, ולכן שינוי הצבע לא יעשה כלום`);
    else if (/^#/.test(here) && here !== m[1].toLowerCase()) red.push(`design.ts: ${v[1]} הוא ${here} ב-CSS, וב-design.ts כתוב ${m[1]}`);
  }
const page = read(`${base}panel/site/design-page.ts`);
if (/FILLED[^=]*= false/.test(page)) red.push("panel/site/design-page.ts עוד לא מולא: מערכת העיצוב שבפאנל. ממלאים לפי references/design-system.md, ובסוף FILLED = true");
if (/PANEL\.name\.trim\(\)\.charAt\(0\)/.test(read(`${base}panel/site/Brand.tsx`))) yellow.push("panel/site/Brand.tsx: הסמל הוא עדיין האות הראשונה של השם. יש לעסק לוגו? שמים אותו שם");
for (const m of (page + design).matchAll(/"(\/[\w./-]+\.(?:webp|png|jpe?g|svg|avif))"/g)) if (!existsSync(`public${m[1]}`)) red.push(`מערכת העיצוב: התמונה public${m[1]} לא קיימת`);
const c = readConfig();
if (existsSync(".git")) {
  for (const f of [".dev.vars", "panel-users.local.md"]) {
    if (spawnSync("git", ["ls-files", "--error-unmatch", f], { stdio: "ignore" }).status === 0) red.push(`${f} נמצא בגיט. מוציאים אותו (git rm --cached ${f}) ומחליפים את הסודות שהיו בו`);
    else if (spawnSync("git", ["check-ignore", "-q", f]).status !== 0) red.push(`${f} לא מופיע ב-.gitignore`);
  }
}
if (LIVE) {
  if (/^0{8}-/.test(c.id ?? "0".repeat(8) + "-")) red.push(`${c.file}: חסר database_id. יוצרים מסד: npx wrangler d1 create ${c.db}`);
  if (!/^https:\/\//.test(c.site) || /localhost/.test(c.site)) red.push(`${c.file}: SITE_URL צריך להיות הכתובת של האתר החי`);
  const r = spawnSync("npx wrangler secret list", { shell: true, encoding: "utf8" });
  if (r.status !== 0) yellow.push("לא הצלחתי לבדוק את הסודות באתר החי (האתר עוד לא עלה, או שלא מחוברים: npx wrangler login)");
  else if (!/SESSION_SECRET/.test(r.stdout)) red.push("באתר החי חסר SESSION_SECRET: references/deploy.md");
}

for (const t of ok) console.log(`✓ ${t}`);
for (const t of red) console.log(`✗ ${t}`);
for (const t of yellow) console.log(`! ${t}`);
console.log(red.length ? `\n${red.length} דברים חייבים תיקון` : "\n✓ אין מה שחייב תיקון");
process.exit(red.length ? 1 : 0);
