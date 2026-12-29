import { listUsers } from "@/panel/lib/db";
import { requireAdmin } from "@/panel/lib/auth";
import Users from "./Users";

export const metadata = { title: "מנהלים" };

export default async function UsersPage() {
  const [me, users] = await Promise.all([requireAdmin(), listUsers()]);
  return (
    <>
      <div className="pn-head">
        <div>
          <h1>מנהלים</h1>
          <p className="pn-head__sub">כל מי שיכול לערוך את האתר. לכולם אותן הרשאות. כל שינוי נרשם בהיסטוריה עם השם של מי שעשה אותו.</p>
        </div>
      </div>
      <Users me={me} users={users} />
    </>
  );
}
