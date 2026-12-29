import Link from "next/link";
import { getSetting, listNotes } from "@/panel/lib/db";
import NotesList from "./NotesList";

export const metadata = { title: "הערות" };

export default async function NotesPage() {
  const [notes, key] = await Promise.all([listNotes(), getSetting("anthropic_key")]);
  return (
    <>
      <div className="pn-head">
        <div>
          <h1>הערות</h1>
          <p className="pn-head__sub">
            בקשות לשינוי באתר: מה לשנות ואיפה. {key ? "קלוד מטפל בהן מיד." : <>קלוד יכול לטפל בהן בשבילכם - <Link href="/admin/claude">איך מחברים</Link>.</>}
          </p>
        </div>
      </div>
      <NotesList notes={notes} hasClaude={!!key} />
    </>
  );
}
