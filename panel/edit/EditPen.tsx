"use client";
/* מנהל מחובר שגולש באתר רואה עיפרון קטן בפינה. לחיצה פותחת את סרגל העריכה, באותו מקום בעמוד */
import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { goToY } from "./goto";
import "./edit.css";

export default function EditPen() {
  const path = usePathname();
  useEffect(() => goToY(), []);
  return (
    <a
      className="pnx-pen pnx-ui"
      href={`/admin/edit?to=${encodeURIComponent(path)}`}
      aria-label="עריכת העמוד"
      title="עריכת העמוד"
      onClick={(e) => {
        sessionStorage.removeItem("pn-from");
        e.currentTarget.href = `/admin/edit?to=${encodeURIComponent(path)}#y-${Math.round(window.scrollY)}`;
      }}
    >
      <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z" />
      </svg>
    </a>
  );
}
