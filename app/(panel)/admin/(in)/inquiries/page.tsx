import { getInquiries } from "@/panel/lib/db";
import { ago } from "@/panel/lib/types";
import Inquiry from "./Inquiry";
import EmptyInquiries from "./Empty";

export const metadata = { title: "פניות" };

export default async function InquiriesPage() {
  const all = await getInquiries();
  const fresh = all.filter((o) => o.status === "new");
  const done = all.filter((o) => o.status === "done");
  return (
    <>
      <div className="pn-head">
        <div>
          <h1>פניות</h1>
          <p className="pn-head__sub">{fresh.length ? "עונים בלחיצה, והפנייה מסומנת כטופלה לבד." : "אין פניות שמחכות."}</p>
        </div>
      </div>
      {!all.length && <EmptyInquiries />}
      {fresh.length > 0 && (
        <ul className="pn-asks">
          {fresh.map((o) => (
            <Inquiry key={o.id} o={o} ago={ago(o.created_at)} />
          ))}
        </ul>
      )}
      {done.length > 0 && (
        <>
          <h2 className="pn-sub">טופלו</h2>
          <ul className="pn-asks">
            {done.map((o) => (
              <Inquiry key={o.id} o={o} ago={ago(o.created_at)} />
            ))}
          </ul>
        </>
      )}
    </>
  );
}
