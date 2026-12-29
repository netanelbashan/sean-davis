/*
 * דף הבית מתוך האזורים שלו, לפי הסדר שנקבע בעורך. במקום ה-<main> של דף הבית:
 *   <HomeBlocks zones={{ homehero: <Hero />, homeabout: <About /> }} />
 * המפתחות והשמות רשומים ב-panel/site/build.ts. אזור שמוסתר בעורך לא נשלח לגולש.
 */
import Blocks from "@/panel/blocks/Blocks";
import { HOME_ID } from "@/panel/lib/blocks";
import { blockData, publicBlocks } from "@/panel/lib/block-data";
import { siteHome, viewer } from "@/panel/lib/site";

export default async function HomeBlocks({ zones }: { zones: Record<string, React.ReactNode> }) {
  const [home, { editing }] = await Promise.all([siteHome(), viewer()]);
  const blocks = editing ? home : publicBlocks(home);
  return <Blocks pageId={HOME_ID} blocks={blocks} data={await blockData(blocks)} fixed={zones} />;
}
