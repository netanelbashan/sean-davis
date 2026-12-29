/*
 * מערכת העיצוב נשמרת כמו כל טקסט באתר (c:design.color.accent), ולכן יש לה היסטוריה, ביטול וגיבוי.
 * צבע ששונה נכתב מעל ה-CSS של האתר, בכל עמוד.
 */
import { COLORS, RULES } from "@/panel/site/design";
import type { Field } from "@/panel/site/fields";

export const HEX_RE = /^#[0-9a-f]{6}$/;
export const colorKey = (k: string) => `design.color.${k}`;
export const ruleKey = (k: string) => `design.rule.${k}`;

const SECTION = "מערכת העיצוב";
export const designFields: Record<string, Field> = Object.fromEntries([
  ...Object.entries(COLORS).map(([k, c]) => [colorKey(k), { d: c.d.toLowerCase(), label: c.label, page: "global", section: SECTION, kind: "color", max: 7 } satisfies Field]),
  ...Object.entries(RULES).map(([k, r]) => [ruleKey(k), { d: r.d, label: r.label, page: "global", section: SECTION, kind: "multi", max: 1500 } satisfies Field]),
]);

type Content = Record<string, string | undefined>;
const valueOf = (content: Content, k: string) => {
  const v = content[colorKey(k)] ?? "";
  return HEX_RE.test(v) ? v : COLORS[k].d.toLowerCase();
};

/** צבע המותג של עכשיו. גם לפאנל עצמו */
export function brandColor(content: Content): string {
  const k = Object.keys(COLORS).find((x) => COLORS[x].brand) ?? Object.keys(COLORS)[0];
  return valueOf(content, k);
}

/**
 * צבע המותג לכפתורים של הפאנל: עליהם כתוב בלבן, ולכן צבע בהיר (צהוב, טורקיז) מוכהה עד שאפשר לקרוא.
 * באתר עצמו הצבע לא משתנה.
 */
export function panelColor(content: Content): string {
  let hex = brandColor(content);
  for (let i = 0; i < 40 && contrast(hex, "#ffffff") < 4.5; i++)
    hex = "#" + [1, 3, 5].map((k) => Math.round(parseInt(hex.slice(k, k + 2), 16) * 0.95).toString(16).padStart(2, "0")).join("");
  return hex;
}

/** רק צבעים ששונו. :root:root גובר על ההגדרה של האתר בלי קשר לסדר הקבצים */
export function designCss(content: Content): string {
  const out = [`--pnx-brand:${brandColor(content)}`, `--pnx-ui:${panelColor(content)}`];
  for (const [k, c] of Object.entries(COLORS)) {
    const v = valueOf(content, k);
    if (v !== c.d.toLowerCase()) out.push(...c.vars.map((x) => `${x}:${v}`));
  }
  return `:root:root{${out.join(";")}}`;
}

/** יחס הניגודיות בין שני צבעים. מתחת ל-4.5 קשה לקרוא טקסט רגיל */
export function contrast(a: string, b: string): number {
  const lum = (hex: string) => {
    const [r, g, bl] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
    return 0.2126 * r + 0.7152 * g + 0.0722 * bl;
  };
  const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
}
