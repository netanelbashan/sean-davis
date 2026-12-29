import { NextResponse, type NextRequest } from "next/server";
import { currentUser } from "@/panel/lib/auth";
import { isAdvanced } from "@/panel/lib/mode";

/*
 * מדליק את מצב העריכה ופותח את העמוד שביקשו, ישר באתר. רק לכתובת פנימית.
 * build=1 פותח אותו בעורך של האזורים והאלמנטים: רק בעריכה מתקדמת, ולא בטלפון, שאין בו מקום לעורך.
 */
export async function GET(req: NextRequest) {
  const to = req.nextUrl.searchParams.get("to") ?? "/";
  const safe = /^\/(?!\/|\\)[\w\-./?=&%#]*$/.test(to) && !to.startsWith("/admin") ? to : "/";
  if (!(await currentUser())) return NextResponse.redirect(new URL(`/admin/login`, req.url));
  const phone = req.headers.get("sec-ch-ua-mobile") === "?1" || /Mobi|Android/i.test(req.headers.get("user-agent") ?? "");
  const build = !phone && req.nextUrl.searchParams.get("build") === "1" && (await isAdvanced());
  const url = new URL(build ? "/admin/build" : safe, req.url);
  const at = req.nextUrl.searchParams.get("at") ?? "";
  const k = req.nextUrl.searchParams.get("k") ?? "";
  const spot = /^\d{1,3}$/.test(at) ? `at-${at}` : /^[\w:.-]{1,120}$/.test(k) ? `k-${k}` : "";
  if (!build) url.hash = spot;
  else {
    url.searchParams.set("to", safe.split(/[?#]/)[0]);
    if (spot) url.searchParams.set("at", spot);
  }
  const res = NextResponse.redirect(url);
  res.cookies.set("panel_edit", "1", { httpOnly: true, sameSite: "lax", path: "/", secure: process.env.NODE_ENV === "production", maxAge: 12 * 3600 });
  res.cookies.delete("panel_preview");
  return res;
}
