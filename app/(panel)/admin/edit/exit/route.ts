import { NextResponse, type NextRequest } from "next/server";

/* יוצא ממצב עריכה ומתצוגת גרסה. לא דורש כלום: מחיקת עוגייה לא מסוכנת */
export async function GET(req: NextRequest) {
  const to = req.nextUrl.searchParams.get("to") ?? "/admin";
  const safe = /^\/(?!\/|\\)[\w\-./?=&%#]*$/.test(to) ? to : "/admin";
  const res = NextResponse.redirect(new URL(safe, req.url));
  res.cookies.delete("panel_edit");
  res.cookies.delete("panel_preview");
  return res;
}
