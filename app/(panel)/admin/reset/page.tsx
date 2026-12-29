import Link from "next/link";
import { sha256 } from "@/panel/lib/auth";
import * as db from "@/panel/lib/db";
import AuthCard from "../AuthCard";
import ResetForm from "./ResetForm";

export const dynamic = "force-dynamic";
/* הקוד נמצא בכתובת, אז הדף לא שולח אותו הלאה לאף אתר */
export const metadata = { title: "סיסמה חדשה", referrer: "no-referrer" };

export default async function ResetPage({ searchParams }: PageProps<"/admin/reset">) {
  const t = (await searchParams).t;
  const token = typeof t === "string" && /^[\w-]{20,64}$/.test(t) ? t : "";
  const user = token ? await db.peekReset(await sha256(token)) : undefined;
  if (!user)
    return (
      <AuthCard title="הקישור כבר לא בתוקף" lead="קישור לסיסמה חדשה עובד חצי שעה, פעם אחת. אפשר לבקש קישור חדש ממי שבנה לכם את האתר.">
        <Link href="/admin/forgot" className="pn-btn pn-login__cta">
          איך מבקשים
        </Link>
      </AuthCard>
    );
  return (
    <AuthCard title="סיסמה חדשה" lead={
        <>
          בוחרים סיסמה חדשה ל-<bdi dir="ltr">{user.email}</bdi>
        </>
      }>
      <ResetForm token={token} />
    </AuthCard>
  );
}
