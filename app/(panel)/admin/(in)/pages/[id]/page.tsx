import { notFound, redirect } from "next/navigation";
import { getPageById } from "@/panel/lib/db";

/* עמוד נבנה בעורך, על האתר עצמו. הכתובת הזאת נשארה בשביל קישורים ישנים */
export default async function EditPage({ params }: { params: Promise<{ id: string }> }) {
  const n = Number((await params).id);
  const page = Number.isInteger(n) && n > 0 ? await getPageById(n) : undefined;
  if (!page) notFound();
  redirect(`/admin/edit?to=/${page.slug}`);
}
