import Link from "next/link";
import { notFound } from "next/navigation";
import { getItems, getType } from "@/panel/lib/db";
import { imageOf, itemPath, subOf, titleOf } from "@/panel/lib/content";
import { isAdvanced } from "@/panel/lib/mode";
import ItemGrid, { NewItem } from "./ItemGrid";
import { Icon } from "@/panel/ui/icons";

export async function generateMetadata({ params }: PageProps<"/admin/content/[type]">) {
  return { title: (await getType((await params).type))?.name ?? "תוכן" };
}

export default async function ContentList({ params, searchParams }: PageProps<"/admin/content/[type]">) {
  const [type, sp] = await Promise.all([getType((await params).type), searchParams]);
  if (!type) notFound();
  const [items, advanced] = await Promise.all([getItems(type.id, { all: true }), isAdvanced()]);
  const t = { slug: type.slug, name: type.name, singular: type.singular };
  return (
    <>
      {!type.has_pages && (
        <Link href="/admin/pages" className="pn-back">
          <span className="pn-dir">→</span> עמודים
        </Link>
      )}
      <div className="pn-head">
        <div>
          <h1>{type.name}</h1>
          <p className="pn-head__sub">
            {items.length === 0 ? "" : `לוחצים כדי לערוך${items.length > 1 ? ", גוררים כדי לשנות את הסדר באתר" : ""}.`}
          </p>
        </div>
        <div className="pn-head__do">
          {type.has_pages && advanced && (
            <Link href={`/admin/content/${type.slug}/settings`} className="pn-btn pn-btn--quiet">
              <Icon name="settings" size={16} /> הגדרות
            </Link>
          )}
          {type.has_pages ? (
            <NewItem type={t} open={sp.new === "1"} />
          ) : (
            <Link href={`/admin/content/${type.slug}/new`} className="pn-btn">
              <Icon name="plus" size={16} /> הוספת {type.singular}
            </Link>
          )}
        </div>
      </div>
      <ItemGrid
        type={t}
        withImage={type.fields.some((f) => f.kind === "image")}
        items={items.map((i) => ({ id: i.id, title: titleOf(i), sub: subOf(type, i), image: imageOf(type, i), path: itemPath(type, i), published: i.published }))}
      />
    </>
  );
}
