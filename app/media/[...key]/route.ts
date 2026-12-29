import { getImage } from "@/panel/lib/db";

/* התמונות שעלו מהפאנל. השם שלהן אקראי ולא משתנה, ולכן הדפדפן שומר אותן לתמיד */
export async function GET(_req: Request, { params }: RouteContext<"/media/[...key]">) {
  const key = (await params).key.join("/");
  if (!/^[\w-]+\/[\w-]+\.(webp|jpg|png)$/.test(key)) return new Response("לא נמצא", { status: 404 });
  const obj = await getImage(key);
  if (!obj) return new Response("לא נמצא", { status: 404 });
  return new Response(obj.body, {
    headers: {
      "content-type": obj.type,
      "cache-control": "public, max-age=31536000, immutable",
      "x-content-type-options": "nosniff",
    },
  });
}
