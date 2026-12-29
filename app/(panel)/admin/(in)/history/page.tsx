import HistoryPage from "./HistoryPage";

export const metadata = { title: "היסטוריה" };

export default async function Page({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const { tab } = await searchParams;
  return (
    <>
      <div className="pn-head">
        <div>
          <h1>היסטוריה וגיבויים</h1>
          <p className="pn-head__sub">מה היה ומה יש. אפשר לחזור לכל רגע, וגרסה עם כוכב נשמרת לתמיד.</p>
        </div>
      </div>
      <HistoryPage first={tab === "backups" ? "backups" : "all"} />
    </>
  );
}
