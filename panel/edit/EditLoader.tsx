"use client";
import dynamic from "next/dynamic";
import { usePathname } from "next/navigation";
import { SHOT } from "@/panel/lib/zones";

/* רכיב העריכה נטען רק אצל מנהל במצב עריכה. גולש רגיל לא מוריד ממנו אפילו בייט */
const EditMode = dynamic<{ advanced: boolean }>(() => (window.name === SHOT ? Promise.resolve(() => null) : import("./EditMode")), { ssr: false });
const EditPen = dynamic(() => (window.name === SHOT ? Promise.resolve(() => null) : import("./EditPen")), { ssr: false });
const PreviewBar = dynamic(() => import("./PreviewBar"), { ssr: false });

type Props = {
  mode: "edit" | "preview" | "pen";
  /** עריכה מתקדמת: מהסרגל אפשר לעבור לעורך */
  advanced: boolean;
  preview?: { id: number; label: string; created_at: string; user_name: string };
};

export default function EditLoader({ mode, advanced, preview }: Props) {
  // מערכת העיצוב יושבת בתוך האתר, אבל היא מסך של הפאנל
  const path = usePathname();
  if (path.startsWith("/admin")) return null;
  if (mode === "preview" && preview) return <PreviewBar version={preview} />;
  return mode === "pen" ? <EditPen /> : <EditMode advanced={advanced} />;
}
