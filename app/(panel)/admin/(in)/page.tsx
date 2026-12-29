/* eslint-disable @next/next/no-html-link-for-pages -- כניסה לעריכה קובעת עוגייה, וצריכה טעינת עמוד מלאה */
import Link from "next/link";
import * as db from "@/panel/lib/db";
import { requireAdmin } from "@/panel/lib/auth";
import { advancedFor } from "@/panel/lib/mode";
import { imageOf, titleOf } from "@/panel/lib/content";
import { groupHistory } from "@/panel/lib/changes";
import { ago } from "@/panel/lib/types";
import ChangeLines from "@/panel/edit/ChangeLines";
import { getVisits, type Visits } from "@/panel/lib/visits";
import AskClaude, { type ClaudeMode } from "@/panel/ui/AskClaude";
import VisitsChart from "@/panel/ui/Visits";
import SourceIcon from "@/panel/ui/SourceIcon";
import { PANEL } from "@/panel/site/config";
import { DEFAULTS, PAGES } from "@/panel/site/fields";
import Inquiry from "./inquiries/Inquiry";
import { Icon } from "@/panel/ui/icons";

export const metadata = { title: "בית" };

/** ברכה לפי השעה בישראל */
function greeting() {
  const h = Number(new Intl.DateTimeFormat("en-GB", { hour: "numeric", hourCycle: "h23", timeZone: "Asia/Jerusalem" }).format(new Date()));
  if (h >= 5 && h < 12) return "בוקר טוב";
  if (h >= 12 && h < 17) return "צהריים טובים";
  if (h >= 17 && h < 22) return "ערב טוב";
  return "לילה טוב";
}

const lastDays = <T extends { created_at: string }>(list: T[], days: number) => list.filter((o) => Date.parse(o.created_at.replace(" ", "T") + "Z") > Date.now() - days * 86_400_000);

const NO_VISITS: Visits = { days: [], since: "", paths: [], sources: [] };

/** פס לכל שורה, ביחס לגדולה ביותר */
function Bars({ rows }: { rows: { name: string; n: number; href?: string; icon?: React.ReactNode }[] }) {
  const max = Math.max(...rows.map((r) => r.n), 1);
  return (
    <ul className="pn-hb">
      {rows.map((r) => (
        <li key={r.name} className={r.icon ? "has-icon" : undefined}>
          {r.icon && <span className="pn-hb__i">{r.icon}</span>}
          <span className="pn-hb__t">{r.href ? <a href={r.href}>{r.name}</a> : r.name}</span>
          <b>{r.n.toLocaleString("he-IL")}</b>
          <i aria-hidden style={{ width: `${(r.n / max) * 100}%` }} />
        </li>
      ))}
    </ul>
  );
}

/* מסך הבית: מה קורה בעסק (כניסות ופניות), מה רוצים לשנות (קלוד), ומה התחילו ולא סיימו */
export default async function Home() {
  const me = await requireAdmin();
  const [inquiries, versions, types, items, pages, content, tokens, keyTail, visits] = await Promise.all([
    db.getInquiries(),
    db.listVersions({ limit: 40 }),
    db.getTypes(),
    db.allItems(),
    db.getPages({ all: true }),
    db.getContentMap(),
    db.listTokens(),
    db.getSetting("anthropic_key_tail"),
    // הטבלאות של הכניסות נוספו בגרסה 1.1. עד שמריצים את ההקמה שלהן, שאר המסך עובד
    getVisits().catch(() => NO_VISITS),
  ]);
  const advanced = await advancedFor(me.id);
  const fresh = inquiries.filter((o) => o.status === "new");

  // המקומות האחרונים שערכו, כל מקום פעם אחת. מה שנמחק לא ברשימה
  const placeOf = (key: string) => key.match(/^(?:item|page|type):\d+/)?.[0];
  const recent: { place: string; where: string; href: string; at: string; changes: (typeof versions)[number]["changes"] }[] = [];
  for (const g of groupHistory(versions.map((v) => ({ ...v, who: v.user_name, time: Date.parse(v.created_at.replace(" ", "T") + "Z") })))) {
    const c = g.changes.find((x) => x.href);
    if (!c?.href) continue;
    // לפי הפריט ולא לפי השם: מי ששינו לו שם לא מופיע פעמיים
    const place = placeOf(c.key) ?? c.where;
    if (recent.some((r) => r.place === place)) continue;
    recent.push({ place, where: c.where, href: c.href, at: g.head.created_at, changes: g.changes.filter((x) => x.where === c.where) });
    if (recent.length === 4) break;
  }
  const cards = (
    await Promise.all(
      recent.map(async (r) => {
        const id = Number(r.changes[0]?.key.match(/^item:(\d+)/)?.[1]);
        const item = id ? await db.getItem(id) : undefined;
        const type = item && types.find((t) => t.id === item.type_id);
        return id && !item ? null : { ...r, image: item && type ? imageOf(type, item) : "" };
      })
    )
  ).filter((r) => !!r);

  const mode: ClaudeMode = keyTail ? "key" : tokens.some((t) => t.last_used) ? "chat" : "off";
  const site = content["brand.name"] ?? DEFAULTS["brand.name"] ?? PANEL.name;
  const [yesterday, today] = [visits.days.at(-2)?.visitors ?? 0, visits.days.at(-1)?.visitors ?? 0];
  const lately = lastDays(inquiries, 30).length;
  const drafts = [...items.filter((i) => !i.published), ...pages.filter((p) => !p.published)].length;
  const main = types.find((t) => t.has_pages);
  // הכרטיס שממלא את הגובה: מה שבאתר ויש לו תמונה, בשורות מלאות של שלושה
  const shown = main ? items.filter((i) => i.type_id === main.id && i.published && i.slug && imageOf(main, i)) : [];
  const gallery = shown.slice(0, shown.length >= 6 ? 6 : shown.length >= 3 ? 3 : 0);

  const nameOf = (path: string) => {
    const [, one, two] = path.split("/");
    const fixed = Object.entries(PAGES).find(([k, p]) => k !== "global" && !p.each && p.path === path)?.[1].name;
    const t = types.find((x) => x.slug === one);
    const item = t && two ? items.find((i) => i.type_id === t.id && i.slug === two) : undefined;
    return fixed ?? (item ? titleOf(item) : two ? path : (t?.name ?? pages.find((p) => p.slug === one)?.title ?? path));
  };

  const sources = (
    <section className="pn-card" aria-labelledby="h-src">
      <h2 id="h-src">מאיפה מגיעים</h2>
      {visits.sources.length ? <Bars rows={visits.sources.map((x) => ({ name: x.source, n: x.visitors, icon: <SourceIcon name={x.source} /> }))} /> : <p className="pn-v__none">גוגל, אינסטגרם, וואטסאפ וכל מקום אחר.</p>}
    </section>
  );

  return (
    <div className="pn-home">
      <section className="pn-welcome">
        <h1>
          {greeting()}, {me.name.split(" ")[0]}
        </h1>
        <p>{fresh.length ? (fresh.length === 1 ? "פנייה אחת מחכה לתשובה." : `${fresh.length} פניות מחכות לתשובה.`) : "אין פניות שמחכות. הכל מטופל."}</p>
        <div className="pn-quick">
          <a href="/admin/edit?to=/" className="pn-btn">
            <Icon name="edit" size={17} /> לערוך את האתר
          </a>
          {main && (
            <Link href={`/admin/content/${main.slug}?new=1`} className="pn-btn pn-btn--ghost">
              <Icon name="plus" size={17} /> הוספת {main.singular}
            </Link>
          )}
          {advanced && (
            <Link href="/admin/pages?new=1" className="pn-btn pn-btn--ghost">
              <Icon name="plus" size={17} /> הוספת עמוד
            </Link>
          )}
        </div>
      </section>

      <ul className="pn-kpis">
        <li>
          <span>נכנסו היום</span>
          <b>{today.toLocaleString("he-IL")}</b>
          <small>{visits.since ? `אתמול ${yesterday.toLocaleString("he-IL")}` : "הספירה התחילה עכשיו"}</small>
        </li>
        <li>
          <Link href="/admin/inquiries">
            <span>פניות ב-30 יום</span>
            <b>{lately.toLocaleString("he-IL")}</b>
            <small>{fresh.length ? `${fresh.length} מחכות לתשובה` : "כולן טופלו"}</small>
          </Link>
        </li>
        <li>
          <Link href="/admin/pages">
            <span>טיוטות</span>
            <b>{drafts.toLocaleString("he-IL")}</b>
            <small>{drafts ? "מחכות לפרסום" : "הכל פורסם"}</small>
          </Link>
        </li>
        <li>
          <Link href="/admin/history?tab=backups">
            <span>גיבוי</span>
            <b className="is-text">פעיל</b>
            <small>{versions[0] ? `שינוי אחרון ${ago(versions[0].created_at)}` : "עוד לא היו שינויים"}</small>
          </Link>
        </li>
      </ul>

      <div className="pn-home__g">
        <div className="pn-home__main">
          <AskClaude mode={mode} site={site} />

          <section className="pn-card" aria-labelledby="h-ask">
            <div className="pn-v__h">
              <h2 id="h-ask">{fresh.length ? "פניות שמחכות לתשובה" : "פניות מהאתר"}</h2>
              <Link href="/admin/inquiries">לכל הפניות</Link>
            </div>
            {fresh.length ? (
              <ul className="pn-asks">
                {fresh.slice(0, 3).map((o) => (
                  <Inquiry key={o.id} o={o} ago={ago(o.created_at)} />
                ))}
              </ul>
            ) : (
              <p className="pn-v__none">{inquiries.length ? "הכל טופל. פנייה חדשה תופיע כאן." : "כשמישהו ימלא את הטופס באתר, זה יופיע כאן."}</p>
            )}
          </section>

          <section className="pn-card" aria-labelledby="h-go">
        <h2 id="h-go">להמשיך מאיפה שעצרתם</h2>
        <ul className="pn-go">
          {cards.slice(0, 3).map((r) => (
            <li key={r.place}>
              <a href={r.href}>
                {r.image ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={r.image} alt="" loading="lazy" />
                ) : (
                  <span className="pn-go__ico" aria-hidden>
                    <Icon name="pages" size={22} />
                  </span>
                )}
                <span className="pn-go__t">
                  <b>{r.where}</b>
                  <small>{ago(r.at)}</small>
                  <ChangeLines changes={r.changes} max={1} />
                </span>
              </a>
            </li>
          ))}
          {cards.length < 3 && (
            <li>
              <Link href="/admin/pages">
                <span className="pn-go__ico" aria-hidden>
                  <Icon name="edit" size={22} />
                </span>
                <span className="pn-go__t">
                  <b>לערוך את האתר</b>
                  <small>רואים את כל העמודים, ולוחצים על מה שרוצים לשנות</small>
                </span>
              </Link>
            </li>
          )}
        </ul>
      </section>

          {main && gallery.length > 0 ? (
            <section className="pn-card pn-fill" aria-labelledby="h-gal">
              <div className="pn-v__h">
                <h2 id="h-gal">{main.name} באתר</h2>
                <Link href={`/admin/content/${main.slug}`}>לכל ה{main.name}</Link>
              </div>
              <ul className="pn-gal">
                {gallery.map((i) => (
                  <li key={i.id}>
                    <a href={`/admin/edit?to=${encodeURIComponent(`/${main.slug}/${i.slug}`)}`}>
                      <span className="pn-gal__p">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={imageOf(main, i)} alt="" loading="lazy" />
                        <span className="pn-gal__e" aria-hidden>
                          <Icon name="edit" size={16} />
                        </span>
                      </span>
                      <b>{titleOf(i)}</b>
                    </a>
                  </li>
                ))}
              </ul>
            </section>
          ) : (
            sources
          )}
        </div>

        <div className="pn-home__side">
          <VisitsChart days={visits.days} since={visits.since} />

          <section className="pn-card" aria-labelledby="h-top">
            <h2 id="h-top">מה פותחים באתר</h2>
            {visits.paths.length ? <Bars rows={visits.paths.map((p) => ({ name: nameOf(p.path), n: p.views, href: p.path }))} /> : <p className="pn-v__none">כאן יופיעו העמודים שהכי נכנסים אליהם.</p>}
          </section>

          {gallery.length > 0 && sources}
        </div>
      </div>
    </div>
  );
}
