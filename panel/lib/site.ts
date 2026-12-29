/*
 * מה שהאתר קורא. בדרך כלל זה פשוט המסד, אבל מנהל מחובר יכול לצפות בגרסה ישנה
 * (עוגיית panel_preview) - ואז כל העמודים מרונדרים מהצילום של אותה גרסה, בלי לגעת במסד.
 * לכן כל עמוד ורכיב באתר קוראים מכאן, ואף פעם לא ישר מ-panel/lib/db.
 */
import { cache } from "react";
import { cookies } from "next/headers";
import * as db from "@/panel/lib/db";
import { currentUser } from "@/panel/lib/auth";
import { DEFAULTS, PAGES } from "@/panel/site/fields";
import { HOME_KEY, homeBlocks } from "@/panel/lib/blocks";
import type { ContentType, Item } from "@/panel/lib/content";
import type { Page, Snapshot } from "@/panel/lib/types";

/** מי צופה עכשיו, והאם הוא באמצע עריכה או בתצוגה של גרסה ישנה */
export const viewer = cache(async () => {
  const user = await currentUser();
  const c = await cookies();
  const previewId = user ? Number(c.get("panel_preview")?.value) || null : null;
  return { user, previewId, editing: !!user && !previewId && c.get("panel_edit")?.value === "1" };
});

const snap = cache(async (): Promise<Snapshot | null> => {
  const { previewId } = await viewer();
  return previewId ? ((await db.getVersionSnapshot(previewId)) ?? null) : null;
});

/** המסד לא עונה? באוויר האתר ממשיך לעבוד עם הערכים ההתחלתיים. בפיתוח אומרים מה חסר */
async function read<T>(fn: () => Promise<T>, instead: T): Promise<T> {
  try {
    return await fn();
  } catch (e) {
    if (process.env.NODE_ENV !== "production") throw new Error(`הפאנל לא הצליח לקרוא מהמסד. הריצו: npm run panel:db\n${e instanceof Error ? e.message : e}`);
    console.error("panel: database read failed", e);
    return instead;
  }
}

const rawContent = cache(async () => {
  const s = await snap();
  return s ? s.content : await read(db.getContentMap, {});
});

/** כל הטקסטים, עם ברירות המחדל. הסדר של דף הבית נשמר לידם, אבל הוא לא טקסט */
export const siteContent = cache(async (): Promise<Record<string, string>> => {
  const { [HOME_KEY]: _, ...texts } = await rawContent();
  return { ...DEFAULTS, ...texts };
});

/** האזורים של דף הבית, לפי הסדר שנקבע בעורך */
export const siteHome = cache(async () => homeBlocks((await rawContent())[HOME_KEY]));

export const siteTypes = cache(async (): Promise<ContentType[]> => {
  const s = await snap();
  return s ? s.types : read(db.getTypes, []);
});

export const siteType = cache(async (slug: string) => (await siteTypes()).find((t) => t.slug === slug));

/** הפריטים של סוג אחד, לפי הסדר שנקבע בפאנל. all = גם טיוטות, רק למי שמחובר */
export const siteItems = cache(async (slug: string, all = false): Promise<Item[]> => {
  const t = await siteType(slug);
  if (!t) return [];
  const s = await snap();
  if (s) return s.items.filter((i) => i.type_id === t.id && (all || i.published)).sort((a, b) => (a.sort ?? 0) - (b.sort ?? 0) || a.id - b.id);
  return read(() => db.getItems(t.id, { all }), []);
});

/** פריט אחד לפי הכתובת שלו. מי שמחובר רואה גם טיוטה, כדי לערוך אותה לפני שמפרסמים */
export async function siteItem(type: string, slug: string): Promise<Item | undefined> {
  const { user } = await viewer();
  return (await siteItems(type, !!user)).find((i) => i.slug === slug);
}

/** סוגי תוכן שיש בהם מה לראות: נכנסים לתפריט של האתר. מה שכבר כתוב בתפריט הקבוע לא חוזר */
export const siteMenu = cache(async (): Promise<{ href: string; name: string }[]> => {
  const fixed = new Set(Object.values(PAGES).map((p) => p.path));
  const own = (await siteTypes()).filter((t) => t.has_pages && !fixed.has(`/${t.slug}`));
  if (!own.length) return [];
  const s = await snap();
  const n = s ? null : await read(() => db.countItems({ published: true }), {});
  return own.filter((t) => (n ? n[t.id] : s!.items.some((i) => i.type_id === t.id && i.published))).map((t) => ({ href: `/${t.slug}`, name: t.name }));
});

export async function sitePage(slug: string): Promise<Page | undefined> {
  const s = await snap();
  if (s) return s.pages.find((p) => p.slug === slug);
  const { user } = await viewer();
  return read(() => db.getPageBySlug(slug, { all: !!user }), undefined);
}

export async function sitePages(): Promise<Page[]> {
  const s = await snap();
  return s ? s.pages.filter((p) => p.published) : read(() => db.getPages(), []);
}
