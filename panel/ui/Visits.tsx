"use client";
/* כניסות לאתר: מספר אחד גדול, השוואה לתקופה הקודמת, ועמודה לכל יום */
import { useState } from "react";
import type { VisitDay } from "@/panel/lib/visits";

const label = (day: string, o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("he-IL", { timeZone: "UTC", ...o }).format(new Date(`${day}T12:00:00Z`));
const people = (n: number) => (n === 1 ? "גולש אחד" : `${n.toLocaleString("he-IL")} גולשים`);

/** תקרה עגולה לציר: 1, 2, 5, 10, 20, 50... */
function ceil(n: number) {
  if (n <= 4) return 4;
  const p = 10 ** Math.floor(Math.log10(n));
  return [1, 2, 4, 5, 10].map((k) => k * p).find((x) => x >= n)!;
}

export default function VisitsChart({ days, since }: { days: VisitDay[]; since: string }) {
  const [span, setSpan] = useState(30);
  const [at, setAt] = useState<number | null>(null);
  const now = days.slice(-span);
  const before = days.slice(-2 * span, -span);
  const sum = (l: VisitDay[]) => l.reduce((n, d) => n + d.visitors, 0);
  const total = sum(now);
  const was = sum(before);
  // משווים רק אם ספרנו את כל התקופה הקודמת
  const delta = since && before[0] && since <= before[0].day && was ? Math.round(((total - was) / was) * 100) : null;
  const top = ceil(Math.max(...now.map((d) => d.visitors)));
  const hit = at === null ? null : now[at];

  return (
    <section className="pn-card pn-v" aria-labelledby="h-visits">
      <div className="pn-v__h">
        <h2 id="h-visits">כניסות לאתר</h2>
        <div className="pn-cut" role="group" aria-label="תקופה">
          {[7, 30].map((n) => (
            <button key={n} type="button" aria-pressed={span === n} onClick={() => (setSpan(n), setAt(null))}>
              {n} ימים
            </button>
          ))}
        </div>
      </div>
      <p className="pn-v__n">
        <b>{total.toLocaleString("he-IL")}</b> {total === 1 ? "גולש" : "גולשים"}
        {delta !== null && (
          <span className={delta >= 0 ? "is-up" : ""}>
            {delta === 0 ? `כמו ב-${span} הימים שלפני` : `${Math.abs(delta)}% ${delta > 0 ? "יותר" : "פחות"} מ-${span} הימים שלפני`}
          </span>
        )}
      </p>
      {!since || total === 0 ? (
        <p className="pn-v__none">{since ? "בתקופה הזאת עוד לא נכנסו לאתר." : "הספירה התחילה עכשיו. מהכניסה הבאה לאתר יופיע כאן כמה נכנסו בכל יום."}</p>
      ) : (
        <div className="pn-v__plot" onPointerLeave={() => setAt(null)}>
          <div className="pn-v__grid" aria-hidden>
            {[top, top / 2, 0].map((n) => (
              <i key={n}>
                <span>{n.toLocaleString("he-IL")}</span>
              </i>
            ))}
          </div>
          <ol className="pn-v__bars">
            {now.map((d, i) => (
              <li key={d.day}>
                <button
                  type="button"
                  className={at === i ? "is-on" : ""}
                  aria-label={`${label(d.day, { weekday: "long", day: "numeric", month: "long" })}: ${people(d.visitors)}, ${d.views} צפיות`}
                  onPointerEnter={() => setAt(i)}
                  onFocus={() => setAt(i)}
                  onBlur={() => setAt(null)}
                >
                  <span style={{ height: `${(d.visitors / top) * 100}%` }} />
                </button>
              </li>
            ))}
          </ol>
          {hit && (
            <div className="pn-v__tip" style={{ left: `clamp(64px, ${((at! + 0.5) / now.length) * 100}%, calc(100% - 64px))` }} aria-hidden>
              <b>{people(hit.visitors)}</b>
              <span>{label(hit.day, { weekday: "short", day: "numeric", month: "short" })}</span>
              <span>{hit.views === 1 ? "צפייה אחת" : `${hit.views} צפיות בעמודים`}</span>
            </div>
          )}
          <div className="pn-v__x" aria-hidden>
            <span>{label(now[0].day, { day: "numeric", month: "short" })}</span>
            <span>{label(now[Math.floor(now.length / 2)].day, { day: "numeric", month: "short" })}</span>
            <span>היום</span>
          </div>
        </div>
      )}
    </section>
  );
}
