import Link from "next/link";
import { requireAdmin } from "@/panel/lib/auth";
import { advancedFor } from "@/panel/lib/mode";
import * as db from "@/panel/lib/db";
import { panelColor } from "@/panel/lib/design";
import { DEFAULTS } from "@/panel/site/fields";
import { Account, Nav, Place, Toaster } from "@/panel/ui/shell";
import { PANEL } from "@/panel/site/config";
import Mark from "@/panel/ui/Mark";

export const dynamic = "force-dynamic";

/* כל עמוד בפאנל עובר כאן בדיקת כניסה. הפעולות בודקות שוב בעצמן */
export default async function PanelLayout({ children }: { children: React.ReactNode }) {
  const me = await requireAdmin();
  const [advanced, fresh, notes, content, types] = await Promise.all([advancedFor(me.id), db.countNewInquiries(), db.countOpenNotes(), db.getContentMap(), db.getTypes()]);
  // רשימות בלי עמודים פנימיים (שירותים, מחירון) הן חלק מעמוד קיים, ומגיעים אליהן מ"עמודים"
  const lists = types.filter((t) => !t.has_pages).map((t) => `/admin/content/${t.slug}`);
  const brand = content["brand.name"] ?? DEFAULTS["brand.name"];
  return (
    <Toaster>
      <Place />
      <div className="pn" style={{ "--pn-brand": panelColor(content), ...(PANEL.paper && { "--pn-paper-own": PANEL.paper }), "--pn-hero": PANEL.hero ? `url("${PANEL.hero}")` : "none" } as React.CSSProperties}>
        <aside className="pn-side">
          <Link href="/admin" className="pn-brand">
            <Mark name={brand} />
            <span className="pn-brand__name">{brand}</span>
          </Link>
          <Nav
            groups={[
              { items: [{ href: "/admin", label: "בית", icon: "home" }, { href: "/admin/inquiries", label: "פניות", count: fresh, icon: "inbox" }] },
              {
                title: "האתר",
                items: [
                  { href: "/admin/pages", label: "עמודים", icon: "pages", also: ["/admin/texts", "/admin/content/new", ...lists] },
                  ...types.filter((t) => t.has_pages).map((t) => ({ href: `/admin/content/${t.slug}`, label: t.name, icon: t.icon })),
                  { href: "/admin/media", label: "תמונות", icon: "image" },
                  { href: "/admin/design", label: "מערכת העיצוב", icon: "palette" },
                ],
              },
              {
                title: "ניהול",
                items: [
                  { href: "/admin/history", label: "היסטוריה וגיבויים", icon: "history" },
                  // בלי הערה פתוחה אין מה לראות שם
                  ...(notes ? [{ href: "/admin/notes", label: "הערות", count: notes, icon: "note" }] : []),
                  { href: "/admin/claude", label: "חיבור לקלוד", icon: "spark" },
                  { href: "/admin/users", label: "מנהלים", icon: "shield" },
                ],
              },
            ]}
          />
          <Account name={me.name} advanced={advanced} />
        </aside>
        <main id="main" className="pn-main">
          {children}
        </main>
      </div>
    </Toaster>
  );
}
