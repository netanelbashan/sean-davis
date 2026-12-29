import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Blocks from "@/panel/blocks/Blocks";
import Frame from "@/panel/site/Frame";
import { TypeList } from "@/panel/site/TypePages";
import { RESERVED_SLUGS, SLUG_RE } from "@/panel/lib/blocks";
import { blockData, publicBlocks } from "@/panel/lib/block-data";
import { siteItems, sitePage, siteType, viewer } from "@/panel/lib/site";

/* עמוד שנבנה בפאנל, או הרשימה של סוג תוכן: /about-us, /articles. עמוד קבוע של האתר באותה כתובת תמיד קודם */
export const dynamic = "force-dynamic";
type Props = { params: Promise<{ slug: string }> };

async function loadPage(slug: string) {
  if (!SLUG_RE.test(slug) || RESERVED_SLUGS.has(slug)) return undefined;
  return sitePage(slug);
}

/** ריק: רק מי שמחובר לפאנל רואה אותו */
async function loadType(slug: string) {
  const type = RESERVED_SLUGS.has(slug) ? undefined : await siteType(slug);
  if (!type?.has_pages) return undefined;
  const { user } = await viewer();
  const items = await siteItems(slug, !!user);
  return items.length || user ? { type, items } : undefined;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const page = await loadPage(slug);
  if (!page) {
    const t = await loadType(slug);
    return t ? { title: t.type.name, alternates: { canonical: `/${slug}` } } : { title: "Page not found" };
  }
  return {
    title: page.title,
    description: page.description || undefined,
    alternates: { canonical: `/${page.slug}` },
    robots: page.published ? undefined : { index: false, follow: false },
  };
}

export default async function BuiltPage({ params }: Props) {
  const { slug } = await params;
  const page = await loadPage(slug);
  if (!page) {
    const t = await loadType(slug);
    if (!t) notFound();
    return (
      <Frame>
        <TypeList type={t.type} items={t.items} />
      </Frame>
    );
  }
  const { editing } = await viewer();
  const blocks = editing ? page.blocks : publicBlocks(page.blocks);
  const data = await blockData(blocks);
  return (
    <Frame>
      <Blocks key={page.id} pageId={page.id} blocks={blocks} data={data} draft={!page.published} />
    </Frame>
  );
}
