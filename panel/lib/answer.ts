/* תשובה לפנייה: וואטסאפ עם פתיחה מוכנה, ומי שעונה רק ממשיך את המשפט. אין נייד? מייל */
// שונה באתר הזה: התשובה באנגלית. עדכון של הפאנל (--update) ידרוס את זה
import type { InquiryRow } from "@/panel/lib/types";

/** המספר בצורה שוואטסאפ מכיר, או ריק כשזה לא נייד */
function mobile(phone: string) {
  const d = phone.replace(/\D/g, "").replace(/^972/, "0");
  return /^05\d{8}$/.test(d) ? `972${d.slice(1)}` : "";
}

export function answerLink(o: Pick<InquiryRow, "name" | "phone" | "email" | "subject">): { href: string; via: "whatsapp" | "mail" } | null {
  const first = o.name.trim().split(/\s+/)[0];
  const text = `Hi ${first}, thank you for writing${o.subject ? ` about your property (${o.subject})` : ""}. `;
  const to = mobile(o.phone);
  if (to) return { href: `https://wa.me/${to}?text=${encodeURIComponent(text)}`, via: "whatsapp" };
  if (o.email) return { href: `mailto:${o.email}?subject=${encodeURIComponent("Your cost segregation analysis")}&body=${encodeURIComponent(text)}`, via: "mail" };
  return null;
}
