/*
 * העורך (/admin/build) מציג את האתר בתוך חלון. שני הצדדים הם אותו אתר, ולכן החלון קורא ישר את המצב של העורך:
 * העץ של העמוד, מה נבחר, ומה לעשות כשטקסט נשמר. מחוץ לעורך אין כלום כזה.
 */
import type { Block, FieldAt } from "@/panel/lib/build";

export const BUILD = "panel-build"; // השם של החלון שבתוך העורך

export type FrameToast = { text: string; tone?: "error" | "ok"; undo?: () => void | Promise<void> };
export type FrameStore = {
  subscribe: (fn: () => void) => () => void;
  get: () => { pageId: number | null; blocks: Block[]; sel: string | null };
  /** טקסט או תמונה באלמנט של העמוד */
  setField: (id: string, at: FieldAt, value: unknown, merge?: string) => void;
  /** טקסט של האתר עצמו כבר נשמר בשרת. נכנס ל"ביטול" של העורך */
  saved: (undo: () => Promise<unknown>, redo: () => Promise<unknown>) => void;
  toast: (t: FrameToast) => void;
  pickImage: (o: { current?: string; title: string; onPick: (url: string) => void | Promise<void> }) => void;
};

declare global {
  interface Window {
    __panelBuild?: FrameStore;
  }
}

export function frameStore(): FrameStore | null {
  if (typeof window === "undefined" || window.name !== BUILD) return null;
  try {
    return window.parent.__panelBuild ?? null;
  } catch {
    return null;
  }
}
