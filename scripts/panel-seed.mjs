#!/usr/bin/env node
/*
 * מעביר לפאנל את הרשימות והתמונות שכבר יש באתר.
 *
 *   node scripts/panel-seed.mjs panel-seed.json          כותב קובץ הקמה ל-migrations
 *   node scripts/panel-seed.mjs --images                 כותב רק את התמונות של public לספרייה
 *
 * ואז: npm run panel:db במחשב, ו-npm run panel:db:live באתר החי. ככה שני המסדים מתחילים אותו דבר.
 *
 * panel-seed.json:
 * {
 *   "types": [{
 *     "slug": "articles", "name": "מאמרים", "singular": "מאמר", "icon": "doc", "has_pages": true,
 *     "fields": [
 *       { "key": "title", "label": "כותרת", "kind": "text" },
 *       { "key": "lead", "label": "פתיח", "kind": "multi" },
 *       { "key": "image", "label": "תמונה", "kind": "image" },
 *       { "key": "body", "label": "תוכן", "kind": "rich" }
 *     ],
 *     "items": [{ "slug": "first-article", "title": "...", "lead": "...", "image": "/images/a.webp", "body": "פסקה.\n\n## כותרת\n\n- שורה ברשימה" }]
 *   }],
 *   "pages": [{ "slug": "about-us", "title": "עלינו", "description": "", "published": true, "blocks": [{ "type": "hero", "data": { "title": "..." } }] }]
 * }
 * kind: text, multi, rich, image, number, list, link. השדה הראשון תמיד title.
 * rich אפשר לכתוב כטקסט פשוט: שורה ריקה בין פסקאות, ## כותרת, ### כותרת משנה, - רשימה, 1. רשימה ממוספרת, > ציטוט, **מודגש**, [קישור](/about).
 */
import { existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { join, relative } from "node:path";
import { q } from "./panel-d1.mjs";

const stop = (t) => {
  console.error(`✗ ${t}`);
  process.exit(1);
};
const args = process.argv.slice(2);
const file = args.find((a) => !a.startsWith("--"));
if (!file && !args.includes("--images")) stop("שימוש: node scripts/panel-seed.mjs panel-seed.json");
const seed = file ? JSON.parse(readFileSync(file, "utf8")) : {};

const KINDS = ["text", "multi", "rich", "image", "number", "list", "link"];
const TYPE_SLUG = /^[a-z][a-z0-9-]{1,30}$/;
const SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const KEY = /^[a-z][a-zA-Z0-9]{0,30}$/;

/* ---------- טקסט פשוט לתוכן חופשי ---------- */
function inline(t) {
  return [...t.matchAll(/\*\*(.+?)\*\*|\[([^\]]+)\]\(([^)\s]+)\)|((?:(?!\*\*|\[[^\]]+\]\().)+|.)/gs)].map((m) =>
    m[1] ? { type: "text", text: m[1], marks: [{ type: "bold" }] } : m[2] ? { type: "text", text: m[2], marks: [{ type: "link", attrs: { href: m[3] } }] } : { type: "text", text: m[4] ?? m[0] }
  );
}
const para = (t) => ({ type: "paragraph", content: inline(t) });
function rich(v) {
  if (v && typeof v === "object") return v;
  const out = [];
  for (const part of String(v ?? "").replace(/\r/g, "").split(/\n\s*\n/)) {
    const rows = part.split("\n").map((r) => r.trim()).filter(Boolean);
    if (!rows.length) continue;
    const list = (re, type) => rows.every((r) => re.test(r)) && out.push({ type, content: rows.map((r) => ({ type: "listItem", content: [para(r.replace(re, ""))] })) });
    if (list(/^[-•*]\s+/, "bulletList") || list(/^\d+[.)]\s+/, "orderedList")) continue;
    const h = rows[0].match(/^(##|###)\s+(.+)/);
    if (h) {
      out.push({ type: "heading", attrs: { level: h[1].length }, content: inline(h[2]) });
      rows.shift();
    } else if (rows.every((r) => r.startsWith(">"))) {
      out.push({ type: "blockquote", content: [para(rows.map((r) => r.replace(/^>\s*/, "")).join(" "))] });
      continue;
    }
    if (rows.length) out.push(para(rows.join(" ")));
  }
  return out.length ? { type: "doc", content: out } : null;
}

const sql = ["-- תוכן התחלתי לפאנל. נוצר על ידי scripts/panel-seed.mjs"];
const now = "datetime('now')";
let items = 0;

for (const [n, t] of (seed.types ?? []).entries()) {
  if (!TYPE_SLUG.test(t.slug ?? "")) stop(`slug לא תקין: ${t.slug}. אותיות קטנות באנגלית, מספרים ומקפים`);
  if (!t.name || !t.singular) stop(`לסוג ${t.slug} חסר name או singular`);
  if (!t.fields?.length || t.fields[0].key !== "title" || t.fields[0].kind !== "text") stop(`בסוג ${t.slug} השדה הראשון חייב להיות title מסוג text`);
  for (const f of t.fields) if (!KEY.test(f.key) || !KINDS.includes(f.kind) || !f.label) stop(`שדה לא תקין בסוג ${t.slug}: ${JSON.stringify(f)}`);
  sql.push(
    `INSERT INTO panel_content_types (slug, name, singular, icon, fields, has_pages, sort) VALUES (${q(t.slug)}, ${q(t.name)}, ${q(t.singular)}, ${q(t.icon ?? "doc")}, ${q(JSON.stringify(t.fields))}, ${t.has_pages ? 1 : 0}, ${n});`
  );
  const seen = new Set();
  for (const [i, it] of (t.items ?? []).entries()) {
    const slug = it.slug ?? "";
    if (t.has_pages && !SLUG.test(slug)) stop(`לפריט "${it.title}" בסוג ${t.slug} צריך slug באנגלית, כי יש לו עמוד`);
    if (slug && seen.has(slug)) stop(`הכתובת ${slug} מופיעה פעמיים בסוג ${t.slug}`);
    seen.add(slug);
    if (!it.title) stop(`פריט ${i + 1} בסוג ${t.slug} בלי title`);
    const extra = Object.keys(it).filter((k) => !["slug", "published"].includes(k) && !t.fields.some((f) => f.key === k));
    if (extra.length) stop(`בפריט "${it.title}" יש ערך בלי שדה: ${extra.join(", ")}`);
    const data = Object.fromEntries(
      t.fields.map((f) => {
        const v = it[f.key];
        if (f.kind === "number") return [f.key, Math.round(Number(String(v ?? 0).replace(/[^\d.-]/g, ""))) || 0];
        if (f.kind === "list") return [f.key, (Array.isArray(v) ? v : v ? [v] : []).map(String)];
        if (f.kind === "rich") return [f.key, rich(v)];
        return [f.key, String(v ?? "")];
      })
    );
    sql.push(
      `INSERT INTO panel_items (type_id, slug, data, published, sort, updated_at) VALUES ((SELECT id FROM panel_content_types WHERE slug = ${q(t.slug)}), ${q(slug)}, ${q(JSON.stringify(data))}, ${it.published === false ? 0 : 1}, ${i}, ${now});`
    );
    items++;
  }
}

for (const [n, p] of (seed.pages ?? []).entries()) {
  if (!SLUG.test(p.slug ?? "") || !p.title) stop(`עמוד בלי slug או title: ${JSON.stringify(p).slice(0, 80)}`);
  const blocks = (p.blocks ?? []).map((b, i) => ({ id: b.id ?? `seed${n}${i}`.padEnd(6, "0"), type: b.type, data: { ...b.data, ...(b.type === "text" ? { body: rich(b.data?.body) } : {}) } }));
  sql.push(`INSERT INTO panel_pages (slug, title, description, blocks, published, sort) VALUES (${q(p.slug)}, ${q(p.title)}, ${q(p.description ?? "")}, ${q(JSON.stringify(blocks))}, ${p.published === false ? 0 : 1}, ${n});`);
}

/* ---------- תמונות שכבר ב-public ---------- */
const images = [];
(function walk(dir) {
  if (!existsSync(dir)) return;
  for (const f of readdirSync(dir)) {
    const p = join(dir, f);
    if (statSync(p).isDirectory()) walk(p);
    else if (/\.(webp|jpe?g|png|avif)$/i.test(f) && !/favicon|apple-touch|icon-\d|^og[-.]/i.test(f)) images.push(p);
  }
})("public");
const okUrl = /^\/(?!.*\.\.)[\w\-./%()@+]+$/;
for (const p of images) {
  const url = "/" + relative("public", p).replace(/\\/g, "/");
  if (!okUrl.test(url)) {
    console.log(`! מדלגים על ${url}: יש בשם עברית או רווח. כדאי לשנות את שם הקובץ`);
    continue;
  }
  sql.push(`INSERT OR IGNORE INTO panel_media (url, name) VALUES (${q(url)}, ${q(url.split("/").pop().replace(/\.[^.]+$/, ""))});`);
}

mkdirSync("migrations", { recursive: true });
const next = String(Math.max(0, ...readdirSync("migrations").map((f) => parseInt(f, 10) || 0)) + 1).padStart(4, "0");
const out = join("migrations", `${next}_panel_content.sql`);
writeFileSync(out, sql.join("\n") + "\n");
console.log(`✓ ${out}: ${seed.types?.length ?? 0} סוגי תוכן, ${items} פריטים, ${seed.pages?.length ?? 0} עמודים, ${images.length} תמונות\nעכשיו: npm run panel:db`);
