import Link from "next/link";
import { countItems, getItems, getPages, getTypes } from "@/panel/lib/db";
import { itemPath } from "@/panel/lib/content";
import { PAGES, offFields } from "@/panel/site/fields";
import { isAdvanced } from "@/panel/lib/mode";
import { NewPage, PageMenu } from "./client";
import Shot from "./Shot";

export const metadata = { title: "עמודים" };

type LinkTo = { href: string; label: string };

function Page({ name, path, advanced, links = [], draft, children }: { name: string; path: string; advanced: boolean; links?: LinkTo[]; draft?: boolean; children?: React.ReactNode }) {
  return (
    <article className="pn-page">
      <header>
        <h2>{name}</h2>
        {draft && <span className="pn-pill">טיוטה</span>}
        <div className="pn-page__do">
          {links.map((l) => (
            <Link key={l.href} href={l.href}>
              {l.label}
            </Link>
          ))}
          {children}
        </div>
      </header>
      <Shot path={path} name={name} advanced={advanced} />
    </article>
  );
}

/** מה שלא רואים על העמוד: "גוגל ופרטים" */
const off = (key: string): LinkTo[] => (offFields(key).length ? [{ href: `/admin/texts/${key}`, label: "גוגל ופרטים" }] : []);

/* כל עמודי האתר, לכל אורכם. על כל עמוד שני כפתורים: עריכה בלייב, ועריכה מתקדמת (רק כשהמתג דלוק) */
export default async function PagesAdmin({ searchParams }: { searchParams: Promise<{ new?: string }> }) {
  const [advanced, pages, types, counts, sp] = await Promise.all([isAdvanced(), getPages({ all: true }), getTypes(), countItems(), searchParams]);
  const list = (slug: string): LinkTo[] => types.filter((t) => t.slug === slug).map((t) => ({ href: `/admin/content/${t.slug}`, label: `${t.name} (${counts[t.id] ?? 0})` }));

  const fixed = Object.entries(PAGES).filter(([k, p]) => k !== "global" && k !== "home" && !p.each);
  const taken = new Set(fixed.map(([, p]) => p.path));
  // לכל סוג תוכן: העמוד שלו (אם הוא לא עמוד קבוע באתר), ופריט אחד לדוגמה
  const typed = await Promise.all(types.filter((t) => t.has_pages && counts[t.id]).map(async (t) => ({ t, one: (await getItems(t.id))[0] })));
  const each = (slug: string) => Object.entries(PAGES).filter(([, p]) => p.each === slug).flatMap(([k]) => off(k));

  return (
    <>
      <div className="pn-head">
        <div>
          <h1>עמודים</h1>
          <p className="pn-head__sub">בוחרים עמוד, ואיך לערוך אותו.</p>
        </div>
        {advanced && (
          <div className="pn-head__do">
            <Link href="/admin/content/new" className="pn-btn pn-btn--quiet" title="עמוד שמסתעף לעמודים פנימיים: מאמרים, סדנאות, פרויקטים">
              סוג תוכן חדש
            </Link>
            <NewPage key={sp.new === "1" ? "new" : "list"} open={sp.new === "1"} />
          </div>
        )}
      </div>
      <div className="pn-pages">
        <Page advanced={advanced} name={PAGES.home.name} path={PAGES.home.path} links={[...(PAGES.home.lists ?? []).flatMap(list), ...off("home")]} />
        <div className="pn-pages__rest">
          {fixed.map(([k, p]) => (
            <Page advanced={advanced} key={k} name={p.name} path={p.path} links={[...(p.lists ?? []).flatMap(list), ...types.filter((t) => t.has_pages && p.path === `/${t.slug}`).flatMap((t) => list(t.slug)), ...off(k)]} />
          ))}
          {typed.filter(({ t }) => !taken.has(`/${t.slug}`)).map(({ t }) => (
            <Page advanced={advanced} key={t.id} name={t.name} path={`/${t.slug}`} links={list(t.slug)} />
          ))}
          {typed.map(({ t, one }) => one && <Page advanced={advanced} key={`i${t.id}`} name={`${t.singular}, לדוגמה`} path={itemPath(t, one)} links={each(t.slug)} />)}
          {pages.map((p) => (
            <Page advanced={advanced} key={p.id} name={p.title} path={`/${p.slug}`} draft={!p.published}>
              {advanced && <PageMenu id={p.id} name={p.title} published={p.published} />}
            </Page>
          ))}
        </div>
      </div>
    </>
  );
}
