import type { Metadata, Viewport } from "next";
import { Heebo } from "next/font/google";
import "@/panel/ui/admin.css";

/*
 * המסמך של הפאנל, נפרד לגמרי מהאתר: העיצוב של האתר לא נכנס לכאן, ולהפך.
 * רוצים את הגופן של המותג? מחליפים כאן את Heebo, ומשאירים את variable כמו שהוא.
 */
const font = Heebo({ subsets: ["hebrew", "latin"], variable: "--pn-font", display: "swap" });

export const metadata: Metadata = {
  title: { default: "פאנל ניהול", template: "%s | פאנל ניהול" },
  robots: { index: false, follow: false },
};
export const viewport: Viewport = { width: "device-width", initialScale: 1 };

export default function PanelRoot({ children }: { children: React.ReactNode }) {
  return (
    <html lang="he" dir="rtl" className={font.variable}>
      <body style={{ margin: 0 }}>{children}</body>
    </html>
  );
}
