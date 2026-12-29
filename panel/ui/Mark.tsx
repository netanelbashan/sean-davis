/* הלוגו של העסק בפאנל. אין קובץ? האות הראשונה של השם, בצבע המותג */
import { PANEL } from "@/panel/site/config";

export default function Mark({ name, className = "" }: { name: string; className?: string }) {
  if (PANEL.logo)
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={PANEL.logo} alt="" className={`pn-logo ${className}`} />;
  return (
    <span className={`pn-logo pn-logo--letter ${className}`} aria-hidden>
      {name.trim().charAt(0)}
    </span>
  );
}
