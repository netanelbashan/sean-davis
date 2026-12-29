/* כל מה שנפתח בפאנל, למפת האתר. app/sitemap.ts מוסיף את זה לעמודים הקבועים */
import { itemPath } from "@/panel/lib/content";
import { PAGES } from "@/panel/site/fields";
import { siteItems, sitePages, siteTypes } from "@/panel/lib/site";

export const siteUrl = () => (process.env.SITE_URL ?? "http://localhost:3000").replace(/\/$/, "");

/** העמודים הקבועים של האתר, מתוך PAGES */
export const fixedUrls = () => [...new Set(Object.values(PAGES).filter((p) => !p.each).map((p) => p.path))].map((p) => siteUrl() + p);

export async function panelUrls(): Promise<string[]> {
  const types = (await siteTypes()).filter((t) => t.has_pages);
  const lists = await Promise.all(types.map(async (t) => ({ t, items: await siteItems(t.slug) })));
  const pages = await sitePages();
  return [...lists.filter((l) => l.items.length).flatMap(({ t, items }) => [`/${t.slug}`, ...items.map((i) => itemPath(t, i)).filter(Boolean)]), ...pages.map((p) => `/${p.slug}`)].map((p) => siteUrl() + p);
}
