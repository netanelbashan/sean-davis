"use client";
/*
 * הציור של אלמנטים שקיימים רק באתר הזה (panel/site/build.ts). אותו שם בשני הקבצים.
 * כל טקסט: <E k={`${k}:שדה`} v={...} />. ככה הוא נערך במקום.
 */
import type { ElProps } from "@/panel/blocks/Elements";

export const SITE_DRAW: Record<string, (p: ElProps) => React.ReactNode> = {};
