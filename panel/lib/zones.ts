import { BUILD } from "@/panel/lib/build-frame";

/* האזורים של עמוד באתר, לפי הסדר: תפריט, כל אזור בתוכן, ותחתית האתר.
 * מסך העמודים בפאנל ומצב העריכה סופרים אותם אותו דבר, וכך לחיצה על אזור בפאנל פותחת בדיוק אותו */
export const SHOT = "panel-shot"; // השם של חלון התצוגה בפאנל

const TOP = "header, main, section, footer";
const OURS = ".pnx-ui, .pnx-dialog, .pnx-history, .pnx-preview";
const NOT = /^(SCRIPT|STYLE|TEMPLATE|LINK)$/;

/** מה שבתוך main. עטיפה אחת מיותרת (div של אנימציה או רוחב) לא נחשבת אזור */
function inside(el: Element): HTMLElement[] {
  const kids = [...el.children].filter((c) => !NOT.test(c.tagName) && !c.matches(OURS)) as HTMLElement[];
  return kids.length === 1 && kids[0].tagName === "DIV" && kids[0].children.length > 1 ? inside(kids[0]) : kids;
}

export function zonesOf(doc: Document): HTMLElement[] {
  const top = [...doc.querySelectorAll<HTMLElement>(TOP)].filter((el) => !el.closest(OURS) && !el.parentElement?.closest(TOP));
  return top.flatMap((el) => (el.tagName === "MAIN" ? inside(el) : [el]));
}

/* רץ לפני הכל, ורק בתצוגה שבפאנל ובעורך: אותו אתר בלי תנועה, כדי שיראו כל אזור גמור.
 * התשובות קבועות, כי החלון נמתח אחר כך לכל אורך העמוד */
const CALM = `q.replace(/\\(prefers-reduced-motion:\\s*reduce\\)/g,"(min-width:0px)").replace(/\\(prefers-reduced-motion:\\s*no-preference\\)/g,"(max-width:0px)")`;
export const SHOT_SCRIPT = `if(window.name==="${SHOT}"||window.name==="${BUILD}"){var m=window.matchMedia.bind(window),b=window.name==="${BUILD}";window.matchMedia=function(q){var l=m(${CALM});if(b)return l;var r=l.matches,n=function(){};return{matches:r,media:q,onchange:null,addListener:n,removeListener:n,addEventListener:n,removeEventListener:n,dispatchEvent:function(){return false}}}}`;
