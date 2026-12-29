/*
 * ספירת כניסות. גולש נספר פעם אחת ביום, וכל עמוד שפתח נספר כצפייה.
 * לא נשמרת כתובת IP ואין עוגייה: מזהים חזרה באותו יום לפי גיבוב עם סוד, שאי אפשר להפוך בחזרה, והוא נמחק אחרי יומיים.
 */
import { dayOf, database, secrets } from "@/panel/lib/db";
import { sha256 } from "@/panel/lib/auth";

const BOT = /bot|crawl|spider|slurp|preview|headless|lighthouse|monitor|curl|wget|python|axios|node-fetch|facebookexternalhit|whatsapp\//i;
const PATH = /^\/(?!admin|api|media|_next)[^?#\s"'<>\\]{0,120}$/;
const SOURCES: [RegExp, string][] = [
  [/(^|\.)google\./, "גוגל"],
  [/(^|\.)bing\.com$/, "בינג"],
  [/(^|\.)(facebook\.com|fb\.com|fb\.me)$|^facebook$|^fb$/, "פייסבוק"],
  [/(^|\.)instagram\.com$|^instagram$|^ig$/, "אינסטגרם"],
  [/(^|\.)(whatsapp\.com|wa\.me|wl\.co)$|^whatsapp$/, "וואטסאפ"],
  [/(^|\.)(youtube\.com|youtu\.be)$|^youtube$/, "יוטיוב"],
  [/(^|\.)(chatgpt\.com|openai\.com|claude\.ai|perplexity\.ai|gemini\.google\.com)$|^chatgpt/, "צ'אט AI"],
  [/^(newsletter|email|mail|smoove|mailchimp)$/, "מייל"],
];

/** from = utm_source, או השם של האתר שממנו הגיעו */
export function sourceOf(from: string): string {
  const s = from.toLowerCase().trim();
  if (!s) return "ישירות";
  if (/gemini\.google\.com$/.test(s)) return "צ'אט AI";
  return SOURCES.find(([re]) => re.test(s))?.[1] ?? "אתרים אחרים";
}

export async function recordVisit(v: { path: string; from: string; ip: string; agent: string }): Promise<void> {
  if (!v.agent || BOT.test(v.agent) || !PATH.test(v.path)) return;
  const { secret } = await secrets();
  if (!secret) return;
  const d = await database();
  const day = dayOf(new Date());
  const hash = (await sha256(`${secret}|${day}|${v.ip}|${v.agent}`)).slice(0, 24);
  const seen = await d.prepare("INSERT INTO panel_visit_seen (day, hash) VALUES (?1, ?2) ON CONFLICT (day, hash) DO UPDATE SET n = n + 1 RETURNING n").bind(day, hash).first<{ n: number }>();
  const n = seen?.n ?? 1;
  if (n > 200) return; // מישהו מרענן בלי סוף, או סקריפט
  const first = n === 1 ? 1 : 0;
  const path = v.path.length > 1 ? v.path.replace(/\/+$/, "") : v.path;
  const st = [
    d.prepare("INSERT INTO panel_visit_days (day, visitors, views) VALUES (?1, ?2, 1) ON CONFLICT (day) DO UPDATE SET visitors = visitors + ?2, views = views + 1").bind(day, first),
    // עד 300 כתובות שונות ביום, כדי שאי אפשר יהיה למלא את המסד בכתובות מומצאות
    d
      .prepare(
        "INSERT INTO panel_visit_paths (day, path, views) SELECT ?1, ?2, 1 WHERE (SELECT COUNT(*) FROM panel_visit_paths WHERE day = ?1) < 300 OR EXISTS (SELECT 1 FROM panel_visit_paths WHERE day = ?1 AND path = ?2) ON CONFLICT (day, path) DO UPDATE SET views = views + 1"
      )
      .bind(day, path),
  ];
  if (first) {
    st.push(d.prepare("INSERT INTO panel_visit_sources (day, source, visitors) VALUES (?1, ?2, 1) ON CONFLICT (day, source) DO UPDATE SET visitors = visitors + 1").bind(day, sourceOf(v.from)));
    if (Math.random() < 0.05) st.push(d.prepare("DELETE FROM panel_visit_seen WHERE day < ?1").bind(dayOf(new Date(Date.now() - 86_400_000))));
  }
  await d.batch(st);
}

export type VisitDay = { day: string; visitors: number; views: number };
export type Visits = { days: VisitDay[]; since: string; paths: { path: string; views: number }[]; sources: { source: string; visitors: number }[] };

/** 60 ימים אחורה, מהישן לחדש, כולל ימים בלי כניסות. העמודים והמקורות: 30 הימים האחרונים */
export async function getVisits(): Promise<Visits> {
  const d = await database();
  const now = Date.now();
  const list = Array.from({ length: 60 }, (_, i) => dayOf(new Date(now - (59 - i) * 86_400_000)));
  const [days, first, paths, sources] = (await d.batch([
    d.prepare("SELECT day, visitors, views FROM panel_visit_days WHERE day >= ?1").bind(list[0]),
    d.prepare("SELECT MIN(day) AS day FROM panel_visit_days"),
    d.prepare("SELECT path, SUM(views) AS views FROM panel_visit_paths WHERE day >= ?1 GROUP BY path ORDER BY views DESC LIMIT 6").bind(list[30]),
    d.prepare("SELECT source, SUM(visitors) AS visitors FROM panel_visit_sources WHERE day >= ?1 GROUP BY source ORDER BY visitors DESC LIMIT 6").bind(list[30]),
  ])) as unknown as [{ results: VisitDay[] }, { results: { day: string | null }[] }, { results: Visits["paths"] }, { results: Visits["sources"] }];
  const by = new Map(days.results.map((x) => [x.day, x]));
  return { days: list.map((day) => by.get(day) ?? { day, visitors: 0, views: 0 }), since: first.results[0]?.day ?? "", paths: paths.results, sources: sources.results };
}
