/* מה שהאלמנט "רשימה מהפאנל" צריך מהמסד. בעורך טוענים את כל הרשימות, כי כל אחת יכולה להיגרר פנימה */
import { siteItems, siteType, siteTypes, viewer } from "@/panel/lib/site";
import { allEls, type Block } from "@/panel/lib/build";
import { cardOf, str, type ListData } from "@/panel/lib/content";

export type BlockData = { lists: Record<string, ListData> };

export async function blockData(blocks: Block[]): Promise<BlockData> {
  const { editing } = await viewer();
  const wanted = editing ? (await siteTypes()).map((t) => t.slug) : [...new Set(allEls(blocks).map((e) => (typeof e.data.type === "string" ? str(e.data.type) : "")).filter(Boolean))];
  const lists: BlockData["lists"] = {};
  await Promise.all(
    wanted.map(async (slug) => {
      const t = await siteType(slug);
      if (t) lists[slug] = { name: t.name, items: (await siteItems(slug)).slice(0, 24).map((i) => cardOf(t, i)) };
    })
  );
  return { lists };
}

/** מה שגולש מקבל: בלי אזורים ואלמנטים מוסתרים. הם לא נשלחים לדפדפן בכלל */
export function publicBlocks(blocks: Block[]): Block[] {
  return blocks.filter((b) => !b.hidden).map((b) => ({ ...b, cols: b.cols.map((c) => ({ ...c, els: c.els.filter((e) => !e.hidden) })) }));
}
