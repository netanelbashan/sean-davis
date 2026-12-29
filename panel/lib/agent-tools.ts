/*
 * הכלים שקלוד עורך בהם את האתר. אותם כלים בשני החיבורים:
 * קלוד שמותקן אצל הלקוח (MCP, app/api/mcp) וקלוד דרך מפתח API (app/api/claude).
 * כל כתיבה עוברת דרך panel/lib/edit, ולכן נבדקת ונרשמת בהיסטוריה עם source=claude.
 */
import { revalidatePath } from "next/cache";
import * as db from "@/panel/lib/db";
import { applyField, cleanBlocks, cleanItemData, cleanRich, getPg, mutate, restoreVersion, revOf, saveBlocks, slugProblem, type Actor } from "@/panel/lib/edit";
import { itemPath, lines, num, str as text, titleOf, type ContentType, type Item } from "@/panel/lib/content";
import { DEFAULTS, FIELDS, PAGES, pageAt } from "@/panel/site/fields";
import { COLORS, RULES } from "@/panel/site/design";
import { FONT, SCALE, SHAPES, VOICE } from "@/panel/site/design-page";
import { colorKey, ruleKey } from "@/panel/lib/design";
import { PANEL } from "@/panel/site/config";
import { COL_STYLE, ELEMENTS, EL_STYLE, HOME_ID, HOME_ON, HOME_ZONES, PAGE_TEMPLATES, PRESETS, SEC_STYLE, SLUG_RE, templateBlocks, zoneName, type StyleSpec } from "@/panel/lib/blocks";
import { SECTION, type Block } from "@/panel/lib/build";
import { when } from "@/panel/lib/types";
import type { RichDoc, RichNode } from "@/panel/lib/types";

type Json = Record<string, unknown>;
export type AgentTool = {
  name: string;
  title: string;
  description: string;
  inputSchema: Json;
  readOnly?: boolean;
  destructive?: boolean;
  run: (input: Json, actor: Actor) => Promise<unknown>;
};

class ToolError extends Error {}
const fail = (msg: string): never => {
  throw new ToolError(msg);
};
const str = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");
const int = (v: unknown) => {
  const n = Number(v);
  return Number.isInteger(n) && n > 0 ? n : 0;
};
const fresh = () => revalidatePath("/", "layout");
const obj = (props: Json, required: string[] = []) => ({ type: "object", properties: props, required, additionalProperties: false });

/* ---------- מה אפשר לערוך בכל עמוד ---------- */

type FieldRow = { key: string; label: string; section: string; value: string };

function contentRows(page: string, map: Record<string, string>): FieldRow[] {
  return Object.entries(FIELDS)
    .filter(([name, f]) => f.page === page && !name.startsWith("design."))
    .map(([name, f]) => ({ key: `c:${name}`, label: f.label, section: f.section, value: map[name] ?? f.d }));
}

function itemRows(type: ContentType, item: Item): FieldRow[] {
  const rows: FieldRow[] = [];
  const section = `${type.singular} "${titleOf(item)}"`;
  for (const f of type.fields) {
    const v = item.data[f.key];
    if (f.kind === "list") lines(v).forEach((x, i) => rows.push({ key: `item:${item.id}:${f.key}.${i}`, label: `${f.item || f.label} ${i + 1}`, section: f.label, value: x }));
    else if (f.kind !== "rich") rows.push({ key: `item:${item.id}:${f.key}`, label: f.label, section, value: f.kind === "number" ? String(num(v)) : text(v) });
  }
  return rows;
}

/** פריט בצורה שקלוד קורא: שדה לפי שדה, ותוכן עשיר כטקסט */
function itemOut(type: ContentType, item: Item) {
  const fields: Record<string, unknown> = {};
  for (const f of type.fields) fields[f.key] = f.kind === "rich" ? richToText((item.data[f.key] as RichDoc | null) ?? null) : item.data[f.key];
  return { id: item.id, type: type.slug, slug: item.slug || undefined, path: itemPath(type, item) || undefined, published: item.published, fields };
}

const typeOut = (t: ContentType) => ({
  slug: t.slug,
  name: t.name,
  one_item: t.singular,
  list_page: t.has_pages ? `/${t.slug}` : undefined,
  item_pages: t.has_pages ? `/${t.slug}/<slug>` : undefined,
  shown_on: t.has_pages ? undefined : `a list inside ${Object.values(PAGES).find((p) => p.lists?.includes(t.slug))?.name ?? "one of the pages"}, without pages of its own`,
  fields: t.fields.map((f) => ({ key: f.key, label: f.label, kind: f.kind, ...(f.kind === "list" ? { each_line_is: f.item || "line" } : {}) })),
});

/** העץ של עמוד כמו שקלוד קורא וכותב אותו */
function blockRows(pageId: number, blocks: Block[]) {
  return blocks.map((b) => ({
    id: b.id,
    type: b.type,
    name: zoneName(b),
    ...(b.hidden ? { hidden: true } : {}),
    ...(b.style ? { style: b.style } : {}),
    ...(b.type === SECTION ? { cols: b.cols.map((c) => ({ ...c, els: c.els.map((e) => ({ ...e, key: `page:${pageId}:${e.id}:<field>` })) })) } : { note: "fixed section of the home page: its texts are in fields" }),
  }));
}

const styleDoc = (s: Record<string, StyleSpec>) =>
  Object.entries(s)
    .map(([k, f]) => `${k}=${f.kind === "choice" || f.kind === "swatch" ? f.options!.map(([o, n]) => `${o || "(omit)"}:${n}`).join("/") + (f.num ? `/<${f.num.min}-${f.num.max}>${f.num.unit}` : "") : f.kind}${f.resp ? "*" : ""}`)
    .join("; ");
const elementDoc = () =>
  Object.entries(ELEMENTS)
    .map(
      ([k, e]) =>
        `${k}{${Object.entries(e.fields)
          .map(([f, s]) => `${f}:${s.kind === "choice" ? s.options!.map(([o]) => `"${o}"`).join("|") : s.kind === "rows" ? `[{${Object.keys(s.cols!).join(",")}}]` : s.kind}`)
          .join(", ")}}`
    )
    .join(" ");

/* ---------- טקסט פשוט לתוכן עשיר: פסקאות מופרדות בשורה ריקה, "## " לכותרת, "- " לרשימה ---------- */

function textToRich(text: string): RichDoc | null {
  const content: RichNode[] = [];
  for (const chunk of text.replace(/\r\n?/g, "\n").split(/\n{2,}/)) {
    const t = chunk.trim();
    if (!t) continue;
    const h = /^(#{2,3})\s+(.+)$/.exec(t);
    if (h) {
      content.push({ type: "heading", attrs: { level: h[1].length }, content: [{ type: "text", text: h[2] }] });
      continue;
    }
    const lines = t.split("\n");
    if (lines.every((l) => /^\s*[-•]\s+/.test(l))) {
      content.push({
        type: "bulletList",
        content: lines.map((l) => ({ type: "listItem", content: [{ type: "paragraph", content: [{ type: "text", text: l.replace(/^\s*[-•]\s+/, "") }] }] })),
      });
      continue;
    }
    content.push({ type: "paragraph", content: [{ type: "text", text: lines.join(" ") }] });
  }
  return content.length ? (cleanRich({ type: "doc", content }) as RichDoc) : null;
}

function richToText(doc: RichDoc | null): string {
  if (!doc) return "";
  const text = (n: RichNode): string => (n.text ?? "") + (n.content ?? []).map(text).join("");
  return doc.content
    .map((n) => (n.type === "heading" ? `## ${text(n)}` : n.type === "bulletList" ? (n.content ?? []).map((li) => `- ${text(li)}`).join("\n") : text(n)))
    .filter(Boolean)
    .join("\n\n");
}

/* ---------- הכלים ---------- */

/** הכללים של בעל העסק, עם מה ששינה בפאנל */
async function designRules() {
  const map = await db.getContentMap();
  return Object.fromEntries(Object.entries(RULES).map(([k, r]) => [k, `${r.label}: ${map[ruleKey(k)] ?? DEFAULTS[ruleKey(k)]}`]));
}

export const TOOLS: AgentTool[] = [
  {
    name: "site_overview",
    title: "מבט על האתר",
    readOnly: true,
    description:
      "Start here. Lists every page of the site (fixed pages and pages built from blocks), the content types (lists such as articles, services or a price list, each with its fields and items), open notes from the editors, and how editing works. The site is in Hebrew: write all content in natural Hebrew.",
    inputSchema: obj({}),
    async run() {
      const [pages, types, notes] = await Promise.all([db.getPages({ all: true }), db.getTypes(), db.listNotes("open")]);
      const lists = await Promise.all(types.map(async (t) => ({ ...typeOut(t), items: (await db.getItems(t.id, { all: true })).map((i) => ({ id: i.id, title: titleOf(i), published: i.published, path: itemPath(t, i) || undefined })) })));
      return {
        how_to_edit:
          "Call get_page_content with a path to see its editable fields. Each field has a key; change it with update_text. Images: pick a url from list_media and pass it to update_text. Lists (content types): get_item and save_item. Built pages, and the order of the home page: update_page_sections. Every change is saved in the history and can be undone with restore_version.",
        fixed_pages: Object.entries(PAGES).map(([id, p]) => ({ path: id === "global" ? "global" : p.path, name: p.name, contains: p.hint, lists: p.lists?.length ? p.lists : undefined })),
        built_pages: pages.map((p) => ({ id: p.id, path: `/${p.slug}`, title: p.title, published: p.published, blocks: p.blocks.length })),
        content_types: lists,
        open_notes: notes.map((n) => ({ id: n.id, path: n.path, about: n.target_label, note: n.body, by: n.user_name })),
      };
    },
  },
  {
    name: "get_design_system",
    title: "מערכת העיצוב",
    readOnly: true,
    description:
      "The site's design system: colors and what each is for, type, shapes, the owner's rules for writing, photos and page structure, and the ready-made blocks and templates pages are built from. Always call it before you create a page, add blocks or write new content, and follow it.",
    inputSchema: obj({}),
    async run() {
      const map = await db.getContentMap();
      const now = (k: string) => map[k] ?? DEFAULTS[k];
      return {
        rules: Object.fromEntries(Object.entries(RULES).map(([k, r]) => [r.label, { rule: now(ruleKey(k)), key: `c:${ruleKey(k)}` }])),
        colors: Object.entries(COLORS).map(([k, c]) => ({ name: c.label, value: now(colorKey(k)), used_for: c.use, ...(c.vars.length ? { key: `c:${colorKey(k)}` } : {}) })),
        fonts: { headings: FONT.names[0], text: FONT.names[1] },
        type: SCALE.map((t) => ({ name: t.name, used_for: t.use, size: t.spec })),
        corners: SHAPES.corners.map((c) => ({ name: c.name, used_for: c.use, radius: c.radius })),
        voice: VOICE,
        elements: Object.fromEntries(Object.entries(ELEMENTS).map(([k, b]) => [k, `${b.name}: ${b.hint}`])),
        ready_sections: Object.fromEntries(Object.entries(PRESETS).map(([k, b]) => [k, b.name])),
        templates: Object.fromEntries(Object.entries(PAGE_TEMPLATES).map(([k, t]) => [k, { for: t.hint, blocks: t.blocks }])),
        how: "Blocks already carry the site's colors, fonts and spacing, so build only from them and never describe styling inside texts. A color with a key can be changed with update_text (value #rrggbb) and changes the whole site: do it only when the owner asks for it, and keep text on it readable.",
      };
    },
  },
  {
    name: "get_page_content",
    title: "התוכן של עמוד",
    readOnly: true,
    description:
      'Every editable text and image on one page, with its key and current value. path: "/" (home), any other path from site_overview, "global" (texts shown on every page, such as the menu and footer), "/<type>/<slug>" for one item that has its own page, or "/<slug>" for a built page.',
    inputSchema: obj({ path: { type: "string", description: 'For example "/", "global", "/articles/my-article"' } }, ["path"]),
    async run(input) {
      const path = str(input.path, 120).replace(/\/+$/, "") || "/";
      const map = await db.getContentMap();
      if (path === "global") return { page: PAGES.global.name, fields: contentRows("global", map) };
      const fixed = pageAt(path);
      if (fixed) {
        const [id, p] = fixed;
        return {
          page: p.name,
          fields: contentRows(id, map),
          // דף הבית נבנה מאזורים רק באתר שחיבר אותם (panel/site/build.ts)
          ...(id === "home" && HOME_ON ? { page_id: HOME_ID, sections: blockRows(HOME_ID, (await getPg(HOME_ID))!.blocks), sections_note: "Sections are in page order. A fixed one (no cols) can only be moved or hidden, and new sections can be added between them with update_page_sections." } : {}),
          ...(p.lists?.length ? { note: `Lists on this page are content types: ${p.lists.join(", ")}. Use list_items, get_item and save_item for them.` } : {}),
        };
      }
      const im = /^\/([a-z0-9-]+)\/([a-z0-9-]+)$/.exec(path);
      if (im) {
        const t = await db.getType(im[1]);
        const item = t?.has_pages ? await db.getItemBySlug(t.id, im[2], { all: true }) : undefined;
        if (!t || !item) fail("אין עמוד בכתובת הזאת");
        return { page: `${t!.singular} "${titleOf(item!)}"`, item_id: item!.id, fields: [...itemRows(t!, item!), ...Object.entries(PAGES).filter(([, p]) => p.each === t!.slug).flatMap(([id]) => contentRows(id, map))] };
      }
      const pm = /^\/([a-z0-9-]+)$/.exec(path);
      const page = pm ? await db.getPageBySlug(pm[1], { all: true }) : undefined;
      if (!page) fail("העמוד לא נמצא. site_overview מראה את כל העמודים");
      return { page: page!.title, page_id: page!.id, published: page!.published, title_key: `page:${page!.id}:title`, sections: blockRows(page!.id, page!.blocks) };
    },
  },
  {
    name: "update_text",
    title: "שינוי טקסט או תמונה",
    description:
      "Change one field by its key (from get_page_content). For an image field, value must be a url from list_media. An empty value on a line of a list field (keys ending in .<number>) removes that line. Saved immediately and recorded in the history.",
    inputSchema: obj({ key: { type: "string" }, value: { type: "string" } }, ["key", "value"]),
    async run(input, actor) {
      const key = str(input.key, 120);
      const r = await applyField(key, input.value, actor);
      if (!r.ok) fail(r.error);
      fresh();
      return { saved: key, value: r.ok ? r.value : "" };
    },
  },
  {
    name: "list_items",
    title: "הפריטים של רשימה",
    readOnly: true,
    description: "All items of one content type, including drafts that visitors do not see.",
    inputSchema: obj({ type: { type: "string", description: "The content type slug from site_overview" } }, ["type"]),
    async run(input) {
      const t = await db.getType(str(input.type, 40));
      if (!t) fail("אין סוג תוכן כזה. site_overview מראה את כולם");
      return { type: typeOut(t!), items: (await db.getItems(t!.id, { all: true })).map((i) => ({ id: i.id, title: titleOf(i), published: i.published, path: itemPath(t!, i) || undefined })) };
    },
  },
  {
    name: "get_item",
    title: "פריט אחד",
    readOnly: true,
    description: "One item in full, field by field. Rich-text fields come as text: paragraphs separated by a blank line, '## ' starts a heading, '- ' a list line.",
    inputSchema: obj({ id: { type: "integer" } }, ["id"]),
    async run(input) {
      const item = await db.getItem(int(input.id));
      const t = item && (await db.getTypeById(item.type_id));
      if (!item || !t) fail("הפריט לא נמצא");
      return itemOut(t!, item!);
    },
  },
  {
    name: "save_item",
    title: "שמירת פריט",
    description:
      "Create an item in a content type (no id) or update one (with id). fields: an object by field key (see the type's fields in site_overview); fields you leave out keep their value. Kinds: text and multi take a string, number an integer, list an array of strings, image a url from list_media, link a site path or https url, rich text in the same format as get_item. New items are drafts unless published is true. slug only for types whose items have their own page.",
    inputSchema: obj(
      {
        type: { type: "string" },
        id: { type: "integer" },
        slug: { type: "string", description: "English, lowercase, digits and hyphens" },
        fields: { type: "object" },
        published: { type: "boolean" },
      },
      ["type"]
    ),
    async run(input, actor) {
      const t = await db.getType(str(input.type, 40));
      if (!t) fail("אין סוג תוכן כזה");
      const type = t!;
      const id = input.id === undefined ? null : int(input.id);
      const cur = id ? await db.getItem(id) : undefined;
      if (id !== null && (!cur || cur.type_id !== type.id)) fail("הפריט לא נמצא");
      const raw = input.fields && typeof input.fields === "object" && !Array.isArray(input.fields) ? { ...(input.fields as Json) } : {};
      for (const f of type.fields) if (f.kind === "rich" && typeof raw[f.key] === "string") raw[f.key] = textToRich(str(raw[f.key], 20000));
      const data = cleanItemData(type, raw, cur?.data, true);
      if (!data.ok) fail(data.error);
      let slug = cur?.slug ?? "";
      if (type.has_pages) {
        if ("slug" in input) slug = str(input.slug, 60).toLowerCase();
        if (!slug) slug = `${type.slug}-${Date.now().toString(36)}`.slice(0, 60);
        if (!SLUG_RE.test(slug)) fail("הכתובת באנגלית בלבד: אותיות קטנות, מספרים ומקפים");
        if (await db.itemSlugTaken(type.id, slug, id)) fail("כבר יש פריט עם הכתובת הזאת");
      }
      const published = "published" in input ? input.published === true : (cur?.published ?? false);
      const value = data.ok ? data.value : {};
      const title = text(value.title);
      const saved = await mutate(actor, id ? `${type.singular} "${title}"` : `הוספת ${type.singular}: "${title}"`, id ? `item:${id}` : "", () => db.saveItem(id, type.id, { slug, data: value, published }));
      fresh();
      return { id: saved, path: itemPath(type, { slug }) || undefined, published };
    },
  },
  {
    name: "list_notes",
    title: "הערות מהעורכים",
    readOnly: true,
    description: "Notes the site editors wrote on the site: what to change and where. Handle open ones, then call resolve_note.",
    inputSchema: obj({ status: { type: "string", enum: ["open", "done"] } }),
    async run(input) {
      const status = input.status === "done" ? "done" : "open";
      return (await db.listNotes(status)).map((n) => ({ id: n.id, path: n.path, field_key: n.target, about: n.target_label, note: n.body, by: n.user_name, reply: n.reply }));
    },
  },
  {
    name: "resolve_note",
    title: "סימון הערה כטופלה",
    description: "Mark a note as handled, with a short reply in Hebrew to the editor: what you changed.",
    inputSchema: obj({ id: { type: "integer" }, reply: { type: "string" } }, ["id", "reply"]),
    async run(input) {
      const id = int(input.id);
      if (!id || !(await db.getNote(id))) fail("ההערה לא נמצאה");
      await db.resolveNote(id, str(input.reply, 600) || "טופל");
      return { resolved: id };
    },
  },
  {
    name: "list_versions",
    title: "היסטוריית השינויים",
    readOnly: true,
    description: "Recent changes to the site, newest first. Each one is a full copy of the site that restore_version can bring back.",
    inputSchema: obj({ limit: { type: "integer", minimum: 1, maximum: 40 } }),
    async run(input) {
      const limit = Math.min(int(input.limit) || 15, 40);
      return (await db.listVersions({ limit })).map((v) => ({ id: v.id, change: v.label, by: v.user_name, via: v.source, at: when(v.created_at), pinned: v.pinned }));
    },
  },
  {
    name: "restore_version",
    title: "שחזור גרסה",
    destructive: true,
    description: "Bring the whole site back to how it was at one version. The restore itself is recorded, so it can be undone too. Only when the editor asks for it.",
    inputSchema: obj({ id: { type: "integer" } }, ["id"]),
    async run(input, actor) {
      const r = await restoreVersion(int(input.id), actor);
      if (!r.ok) fail(r.error);
      fresh();
      return { restored: int(input.id) };
    },
  },
  {
    name: "list_media",
    title: "ספריית התמונות",
    readOnly: true,
    description: "Every image the site has, with its description. Use a url from here for any image field. You cannot upload new images: the editors do that in the panel.",
    inputSchema: obj({}),
    async run() {
      return (await db.listMedia()).map((m) => ({ url: m.url, name: m.name, description: m.alt }));
    },
  },
  {
    name: "create_page",
    title: "עמוד חדש",
    description: `Create a new page from a template, saved as a hidden draft. Read get_design_system first and follow its rules. template: ${Object.entries(PAGE_TEMPLATES)
      .map(([k, t]) => `${k} (${t.hint})`)
      .join("; ")}. Then fill it with update_page_sections or update_text.`,
    inputSchema: obj(
      { title: { type: "string" }, slug: { type: "string", description: "English, lowercase, digits and hyphens" }, template: { type: "string", enum: Object.keys(PAGE_TEMPLATES) } },
      ["title", "slug"]
    ),
    async run(input, actor) {
      const title = str(input.title, 80);
      const slug = str(input.slug, 60).toLowerCase();
      if (!title) fail("חסרה כותרת לעמוד");
      const bad = await slugProblem(slug, null);
      if (bad) fail(bad);
      const blocks = templateBlocks(str(input.template, 20), title);
      const id = await mutate(actor, `עמוד חדש: "${title}"`, "", () => db.createPage({ slug, title, description: "", blocks, published: false }));
      fresh();
      return { id, path: `/${slug}`, published: false, sections: blockRows(id, blocks), follow: Object.values(await designRules()) };
    },
  },
  {
    name: "update_page_sections",
    title: "עריכת המבנה של עמוד",
    description:
      "Replace the sections of a page (the whole list, in order), and optionally its title, description or published state. " +
      (HOME_ON ? `page_id 0 is the home page: keep its fixed sections (${Object.keys(HOME_ZONES).join(", ")}) as {type}. ` : "") +
      "Read the page first with get_page_content and keep existing ids. A section you are not changing can be sent as {id} alone. A section is {id?, name?, hidden?, style?, cols:[{id?, w:1-12, style?, els:[{id?, type, data, style?, hidden?}]}]}; column widths in a row add up to 12. The site has three screens. style (and the look fields inside data) is for all of them; to differ on one, put the same keys in tab:{...} (900px and narrower) or mob:{...} (600px and narrower) next to style - mob inherits from tab, tab from style. Keys marked * can differ, and so can a column's w ('2' to '12', as text; columns stack on tab and mob unless w is set there). style.on = the screens that show it, some of the letters d,t,m (omit for all). For a ready-made section send {preset:\"<name>\"} instead (names in get_design_system) and then edit its texts. Rich fields take a Tiptap JSON doc. Elements and their data: " +
      elementDoc() +
      " | Section style: " +
      styleDoc(SEC_STYLE) +
      " | Column style: " +
      styleDoc(COL_STYLE) +
      " | Element style: " +
      styleDoc(EL_STYLE),
    inputSchema: obj(
      {
        page_id: { type: "integer" },
        sections: { type: "array", items: { type: "object" } },
        title: { type: "string" },
        description: { type: "string" },
        published: { type: "boolean" },
      },
      ["page_id"]
    ),
    async run(input, actor) {
      const id = Number(input.page_id);
      const page = Number.isInteger(id) ? await getPg(id) : undefined;
      if (!page) fail("העמוד לא נמצא");
      const p = page!;
      const list = Array.isArray(input.sections)
        ? input.sections.map((x: unknown, i: number) => {
            const s = (x && typeof x === "object" ? x : {}) as Record<string, unknown>;
            if ("preset" in s) {
              const preset = Object.hasOwn(PRESETS, String(s.preset)) ? PRESETS[String(s.preset)] : null;
              return preset ? preset.make() : fail(`Section ${i + 1}: no ready-made section "${String(s.preset)}". The names are in get_design_system`);
            }
            // רק מזהה: האזור הקיים נשאר כמו שהוא
            if (!("cols" in s)) {
              const old = p.blocks.find((b) => b.id === s.id || b.id === s.type);
              if (!old) return fail(`Section ${i + 1}: send {preset}, {cols}, or the {id} of a section that is already on the page`);
              return { ...old, ...("hidden" in s ? { hidden: s.hidden === true } : {}) };
            }
            return { ...s, type: SECTION };
          })
        : p.blocks;
      if (id === HOME_ID) {
        const r = await saveBlocks(id, list, revOf(p.blocks), actor);
        if (!r.ok) fail(r.error);
        fresh();
        return { saved: id, path: "/" };
      }
      const b = cleanBlocks(list);
      if (!b.ok) fail(b.error);
      const title = "title" in input ? str(input.title, 80) : p.title;
      if (!title) fail("לעמוד חייבת להיות כותרת");
      const next = { slug: p.slug, title, description: "description" in input ? str(input.description, 300) : p.description, published: "published" in input ? input.published === true : p.published, blocks: b.ok ? b.value : p.blocks };
      await mutate(actor, `עמוד "${title}"`, `page:${p.id}`, () => db.savePage(p.id, next));
      fresh();
      return { saved: p.id, path: `/${p.slug}`, published: next.published };
    },
  },
];

const BY_NAME = new Map(TOOLS.map((t) => [t.name, t]));

/** כלים שמשנים את המבנה. עובדים רק כשהמנהל שמחובר נמצא בעריכה מתקדמת */
const STRUCTURE = new Set(["create_page", "update_page_sections"]);

/** מריץ כלי. מחזיר טקסט לקלוד, ודגל שגיאה. שגיאה צפויה (קלט לא תקין) חוזרת כהודעה, לא כקריסה */
export async function runTool(name: string, input: unknown, actor: Actor): Promise<{ text: string; isError: boolean }> {
  const tool = BY_NAME.get(name);
  if (!tool) return { text: `אין כלי בשם ${name}`, isError: true };
  if (STRUCTURE.has(name) && !actor.advanced)
    return { text: "העריכה המתקדמת כבויה, ולכן אי אפשר להוסיף עמודים או לשנות אזורים. מדליקים אותה במתג שליד השם, בתפריט של הפאנל. טקסטים ותמונות אפשר לשנות גם עכשיו, עם update_text.", isError: true };
  try {
    const out = await tool.run(input && typeof input === "object" && !Array.isArray(input) ? (input as Json) : {}, actor);
    return { text: JSON.stringify(out), isError: false };
  } catch (e) {
    if (e instanceof ToolError) return { text: e.message, isError: true };
    console.error("agent tool failed", name, e);
    return { text: "משהו השתבש בשמירה. נסו שוב", isError: true };
  }
}

export const SYSTEM_PROMPT = `You edit the website of "${PANEL.name}": ${PANEL.about}. The editors are its team, writing in Hebrew.
Work only through the tools. Start with site_overview, read the page before you change it, and change only what was asked.
Before you create a page, add blocks or write new content, call get_design_system and follow it, so that everything new looks and sounds like the rest of the site.
All site content is Hebrew: write it naturally, in the site's own voice, with a plain hyphen and never an em dash.
Never invent facts about the business (prices, phone numbers, reviews, awards). If a request needs one, ask instead.
When you finish, answer in one or two short Hebrew sentences: what you changed. Every change is in the history and can be undone.`;
