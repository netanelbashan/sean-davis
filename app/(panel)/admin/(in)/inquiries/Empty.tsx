"use client";
/* כשעוד אין פניות: מה יקרה, איך פנייה נראית (דוגמה, לא נשמרת בשום מקום), והקישור לטופס */
import { Icon } from "@/panel/ui/icons";
import { useToast } from "@/panel/ui/shell";
import { PANEL } from "@/panel/site/config";

const FORM = PANEL.contact;
const SAMPLE = [
  {
    name: "שרה",
    ago: "לפני 5 דקות",
    what: "אשמח לשמוע פרטים ומחיר"
  },
  {
    name: "נועם",
    ago: "לפני שעה",
    what: "אפשר לדבר השבוע?"
  },
  {
    name: "מרים",
    ago: "אתמול",
    what: "הגעתי דרך חברה, רוצה להתייעץ"
  }
];

export default function EmptyInquiries() {
  const toast = useToast();
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(new URL(FORM, location.origin).href);
      toast({ text: "הקישור לטופס הועתק. אפשר לשלוח אותו בוואטסאפ" });
    } catch {
      toast({ text: "ההעתקה נחסמה בדפדפן. פותחים את הטופס ומעתיקים את הכתובת" });
    }
  };
  return (
    <section className="pn-card pn-first" aria-labelledby="h-first">
      <div className="pn-first__t">
        <span className="pn-first__i" aria-hidden>
          <Icon name="inbox" size={26} />
        </span>
        <h2 id="h-first">הפנייה הראשונה תופיע כאן</h2>
        <ol>
          <li>ממלאים את הטופס באתר</li>
          <li>הפנייה מופיעה כאן, עם כל הפרטים</li>
          <li>עונים בלחיצה, והיא מסומנת כטופלה</li>
        </ol>
        <div className="pn-first__do">
          <a href={FORM} target="_blank" rel="noopener" className="pn-btn">
            <Icon name="external" size={16} /> לראות את הטופס
          </a>
          <button type="button" className="pn-btn pn-btn--ghost" onClick={copy}>
            <Icon name="copy" size={16} /> להעתיק קישור לטופס
          </button>
        </div>
      </div>
      <figure className="pn-first__s">
        <figcaption>דוגמה. ככה זה ייראה</figcaption>
        <ul>
          {SAMPLE.map((s) => (
            <li key={s.name} className="pn-ask">
              <span className="pn-avatar" aria-hidden>
                {s.name.charAt(0)}
              </span>
              <div className="pn-ask__main">
                <p className="pn-ask__who">
                  <b>{s.name}</b>
                  <span>{s.ago}</span>
                </p>
                <p className="pn-ask__what">{s.what}</p>
              </div>
              <span className="pn-btn pn-btn--small pn-btn--wa" aria-hidden>
                <Icon name="chat" size={16} /> לענות
              </span>
            </li>
          ))}
        </ul>
      </figure>
    </section>
  );
}
