import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Frame from "@/panel/site/Frame";
import { TypeItem, leadField } from "@/panel/site/TypePages";
import { imageOf, itemPath, str, titleOf } from "@/panel/lib/content";
import { siteItems, siteType, viewer } from "@/panel/lib/site";

/* עמוד פנימי של פריט: /articles/my-article */
export const dynamic = "force-dynamic";
type Props = { params: Promise<{ slug: string; item: string }> };

async function load(slug: string, itemSlug: string) {
  const type = await siteType(slug);
  if (!type?.has_pages) return undefined;
  const { user } = await viewer();
  const items = await siteItems(slug, !!user);
  const at = items.findIndex((i) => i.slug === itemSlug);
  return at < 0 ? undefined : { type, item: items[at], next: items.length > 1 ? items[(at + 1) % items.length] : undefined };
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const p = await params;
  const x = await load(p.slug, p.item);
  if (!x) return {};
  const lead = leadField(x.type);
  const image = imageOf(x.type, x.item);
  return {
    title: titleOf(x.item),
    description: (lead && str(x.item.data[lead.key]).slice(0, 160)) || undefined,
    alternates: { canonical: itemPath(x.type, x.item) },
    openGraph: image ? { images: [image] } : undefined,
    robots: x.item.published ? undefined : { index: false },
  };
}

export default async function ItemPage({ params }: Props) {
  const p = await params;
  const [x, { editing }] = await Promise.all([load(p.slug, p.item), viewer()]);
  if (!x) notFound();
  return (
    <Frame>
      <TypeItem type={x.type} item={x.item} next={x.next} editing={editing} />
    </Frame>
  );
}
