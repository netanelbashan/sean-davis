import { notFound, redirect } from "next/navigation";
import { countItems, getType } from "@/panel/lib/db";
import { isAdvanced } from "@/panel/lib/mode";
import TypeForm from "../../TypeForm";

export const metadata = { title: "שדות והגדרות" };

export default async function TypeSettings({ params }: PageProps<"/admin/content/[type]/settings">) {
  const type = await getType((await params).type);
  if (!type?.has_pages) notFound();
  if (!(await isAdvanced())) redirect(`/admin/content/${type.slug}`);
  const counts = await countItems();
  return <TypeForm type={type} count={counts[type.id] ?? 0} />;
}
