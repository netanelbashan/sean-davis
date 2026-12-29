/* לחזור לאותו מקום: הפאנל זוכר מאיפה יצאו לערוך באתר ובאיזה גובה, ו"לפאנל" מחזיר בדיוק לשם */
const FROM = "pn-from";
const BACK = "pn-back";

/** רגע לפני שעוברים מהפאנל לעריכה באתר */
export function rememberPlace() {
  sessionStorage.setItem(FROM, JSON.stringify({ path: location.pathname, y: window.scrollY }));
}

function read(): { path: string; y: number } | null {
  try {
    const p = JSON.parse(sessionStorage.getItem(FROM) ?? "null");
    return p && typeof p.path === "string" && /^\/admin(\/[\w\-/]*)?$/.test(p.path) ? { path: p.path, y: Number(p.y) || 0 } : null;
  } catch {
    return null;
  }
}

/** לאן "לפאנל" מוביל */
export function panelPlace(): string {
  sessionStorage.setItem(BACK, "1");
  return read()?.path ?? "/admin";
}

/** הגובה לגלול אליו, אם בדיוק חזרנו מהאתר לאותו מסך */
export function takeReturn(): number | null {
  const back = sessionStorage.getItem(BACK);
  setTimeout(() => sessionStorage.removeItem(BACK), 200);
  const p = back ? read() : null;
  return p && p.path === location.pathname ? p.y : null;
}

/* הודעה שמחכה לפאנל אחרי מעבר מהאתר, למשל "נמחק" עם ביטול */
export type Waiting = { text: string; undo?: { kind: "item" | "page"; id: number } };
export const leaveToast = (t: Waiting) => sessionStorage.setItem("pn-toast", JSON.stringify(t));
export function takeToast(): Waiting | null {
  const s = sessionStorage.getItem("pn-toast");
  sessionStorage.removeItem("pn-toast");
  try {
    return s ? JSON.parse(s) : null;
  } catch {
    return null;
  }
}
