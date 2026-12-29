import { notFound, redirect } from "next/navigation";
import { getItem, getItems, getType } from "@/panel/lib/db";
import { itemPath, str } from "@/panel/lib/content";
import ItemEditor from "./ItemEditor";

export async function generateMetadata({ params }: PageProps<"/admin/content/[type]/[id]">) {
  const { type, id } = await params;
  const t = await getType(type);
  return { title: t ? (id === "new" ? `הוספת ${t.singular}` : `עריכת ${t.singular}`) : "תוכן" };
}

/* פריט עם עמוד משלו (מאמר) נערך על העמוד. הטופס כאן הוא לרשימות שמופיעות בתוך עמוד: שירותים, המלצות, מחירון */
export default async function EditItem({ params }: PageProps<"/admin/content/[type]/[id]">) {
  const { type: slug, id } = await params;
  const type = await getType(slug);
  if (!type) notFound();
  if (id === "new" && type.has_pages) redirect(`/admin/content/${type.slug}?new=1`);
  const n = Number(id);
  const item = id !== "new" && Number.isInteger(n) && n > 0 ? await getItem(n) : undefined;
  if (id !== "new" && item?.type_id !== type.id) notFound();
  if (item && type.has_pages) redirect(`/admin/edit?to=${encodeURIComponent(itemPath(type, item))}`);
  // ערכים שכבר קיימים, לשדות שמציעים אותם
  const suggest = type.fields.filter((f) => f.suggest);
  const all = suggest.length ? await getItems(type.id, { all: true }) : [];
  const suggestions = Object.fromEntries(suggest.map((f) => [f.key, [...new Set(all.map((i) => str(i.data[f.key])).filter(Boolean))]]));
  return <ItemEditor key={item?.id ?? "new"} type={type} item={item} suggestions={suggestions} />;
}
