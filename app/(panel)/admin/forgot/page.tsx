import Link from "next/link";
import AuthCard from "../AuthCard";
import { PANEL } from "@/panel/site/config";

export const dynamic = "force-dynamic";
export const metadata = { title: "שכחתי סיסמה" };

/* בלי שליחת מייל, ולכן גם בלי שירות מייל בתשלום: סיסמה חדשה מבקשים ממי שבנה את האתר */
export default function ForgotPage() {
  const { name, whatsapp } = PANEL.help;
  return (
    <AuthCard title="שכחתי סיסמה" lead={`סיסמה חדשה מקבלים ${name ? `אצל ${name}` : "ממי שבנה לכם את האתר"}. כותבים מאיזה מייל נכנסים, ותוך כמה דקות יש סיסמה חדשה.`}>
      {whatsapp && (
        <a className="pn-btn pn-login__cta" href={`https://wa.me/${whatsapp}?text=${encodeURIComponent("היי, שכחתי את הסיסמה לפאנל של האתר. אפשר סיסמה חדשה?")}`} target="_blank" rel="noopener noreferrer">
          לכתוב בוואטסאפ
        </a>
      )}
      <Link href="/admin/login" className="pn-login__forgot pn-login__back">
        חזרה לכניסה
      </Link>
    </AuthCard>
  );
}
