"use client";
/* סופר כניסה לעמוד, אחרי שהאתר כבר נטען. בלי עוגיות */
import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";

export default function Visit() {
  const path = usePathname();
  const first = useRef(true);
  const last = useRef("");
  useEffect(() => {
    if (last.current === path || window.name === "panel-shot") return;
    last.current = path;
    let from = "";
    if (first.current) {
      first.current = false;
      from = new URLSearchParams(location.search).get("utm_source") ?? "";
      if (!from && document.referrer) {
        const host = new URL(document.referrer).hostname;
        if (host !== location.hostname) from = host;
      }
    }
    navigator.sendBeacon?.("/api/visit", JSON.stringify({ path, from }));
  }, [path]);
  return null;
}
