/*
 * שני מצבים, לכל מנהל בנפרד. המתג ליד השם, בתפריט הפאנל:
 *   עריכה בטוחה (ברירת המחדל) - משנים טקסטים ותמונות ישר באתר. המבנה נעול, ואי אפשר לשבור אותו בטעות
 *   עריכה מתקדמת - גם העורך של האזורים והאלמנטים, ועמודים וסוגי תוכן חדשים
 * הבדיקה כאן בשרת. כפתור מוסתר הוא לא נעילה.
 */
import * as db from "@/panel/lib/db";
import { currentUser } from "@/panel/lib/auth";

export const LOCKED = "זה נפתח בעריכה מתקדמת. המתג ליד השם, בתפריט של הפאנל.";
const key = (userId: number) => `mode:${userId}`;

export const advancedFor = async (userId: number) => (await db.getSetting(key(userId))) === "advanced";
export const saveMode = (userId: number, advanced: boolean) => db.setSetting(key(userId), advanced ? "advanced" : null);

export async function isAdvanced(): Promise<boolean> {
  const u = await currentUser();
  return !!u && advancedFor(u.id);
}
