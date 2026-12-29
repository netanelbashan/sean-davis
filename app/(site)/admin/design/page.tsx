import * as db from "@/panel/lib/db";
import { requireAdmin } from "@/panel/lib/auth";
import { colorKey, ruleKey } from "@/panel/lib/design";
import { COLORS, RULES } from "@/panel/site/design";
import { PRICES } from "@/panel/site/design-page";
import { DEFAULTS } from "@/panel/site/fields";
import { num, titleOf } from "@/panel/lib/content";
import DesignSystem from "@/panel/design/DesignSystem";

export const dynamic = "force-dynamic";
export const metadata = { title: "מערכת העיצוב", robots: { index: false, follow: false } };

/* יושב בתוך האתר ולא בתוך הפאנל, כי הוא מדבר בגופנים, בצבעים ובסמל של האתר עצמו. רק למי שמחובר */
export default async function DesignPage() {
  await requireAdmin();
  const [content, type] = await Promise.all([db.getContentMap(), PRICES ? db.getType(PRICES.type) : undefined]);
  const items = type ? await db.getItems(type.id) : [];
  const now = (k: string) => content[k] ?? DEFAULTS[k] ?? "";
  return (
    <DesignSystem
      colors={Object.keys(COLORS).map((id) => ({ id, d: DEFAULTS[colorKey(id)], value: now(colorKey(id)) }))}
      rules={Object.entries(RULES).map(([id, r]) => ({ id, label: r.label, hint: r.hint, value: now(ruleKey(id)) }))}
      prices={Object.fromEntries(items.map((i) => [titleOf(i), num(i.data[PRICES!.field])]))}
    />
  );
}
