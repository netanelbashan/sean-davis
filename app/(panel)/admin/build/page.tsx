import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import Builder from "@/panel/build/Builder";
import { pageInfo } from "@/panel/live";
import { requireAdmin } from "@/panel/lib/auth";
import { advancedFor } from "@/panel/lib/mode";
import * as db from "@/panel/lib/db";
import { designCss, panelColor } from "@/panel/lib/design";
import { getPg, revOf } from "@/panel/lib/edit";
import { HOME_ID, HOME_ON } from "@/panel/lib/blocks";
import { PAGES } from "@/panel/site/fields";

export const metadata = { title: "עריכה" };
export const dynamic = "force-dynamic";

/* העורך. נכנסים אליו דרך /admin/edit, שמדליק את מצב העריכה */
export default async function BuildPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const me = await requireAdmin();
  const sp = await searchParams;
  const to = String(sp.to ?? "/");
  const path = /^\/(?!\/)[\w\-/]*$/.test(to) && !to.startsWith("/admin") ? to.replace(/(.)\/$/, "$1") : "/";
  const at = String(sp.at ?? "");
  const hash = /^[\w:.-]{1,130}$/.test(at) ? at : "";
  if (!(await advancedFor(me.id))) redirect(`/admin/edit?to=${encodeURIComponent(path)}`);
  const c = await cookies();
  if (c.get("panel_edit")?.value !== "1") redirect(`/admin/edit?build=1&to=${encodeURIComponent(path)}`);
  const [content, types, info, pageRow] = await Promise.all([db.getContentMap(), db.getTypes(), pageInfo(path), path === "/" ? null : db.getPageBySlug(path.slice(1), { all: true })]);
  const page = path === "/" ? (HOME_ON ? await getPg(HOME_ID) : undefined) : (pageRow ?? undefined);
  const fixed = Object.values(PAGES).find((p) => p.path === path)?.name;
  const type = types.find((t) => t.has_pages && `/${t.slug}` === path);
  return (
    <div style={{ "--pn-brand": panelColor(content) } as React.CSSProperties}>
      <style dangerouslySetInnerHTML={{ __html: designCss(content) }} />
      <Builder
        path={path}
        hash={hash}
        viewing={!!c.get("panel_preview")}
        name={page?.title ?? info?.name ?? type?.name ?? fixed ?? "עמוד"}
        page={page ? { id: page.id, blocks: page.blocks, rev: revOf(page.blocks), published: page.published, title: page.title, slug: page.slug, description: page.description } : null}
        info={page ? null : info}
        lists={types.map((t) => ({ slug: t.slug, name: t.name }))}
      />
    </div>
  );
}
