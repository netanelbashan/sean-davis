"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ago, type User } from "@/panel/lib/types";
import { addUser, changeMyPassword, removeUser, renameMe } from "@/panel/actions";
import { SureButton, useToast } from "@/panel/ui/shell";

export default function Users({ me, users }: { me: User; users: User[] }) {
  const router = useRouter();
  const toast = useToast();
  const [pending, start] = useTransition();
  const [add, setAdd] = useState({ name: "", email: "", password: "" });
  const [pw, setPw] = useState({ current: "", next: "" });
  const [name, setName] = useState(me.name);

  const run = (fn: () => Promise<{ ok: boolean; error?: string; value?: unknown }>, done: string, after?: () => void) =>
    start(async () => {
      const r = await fn();
      if (!r.ok) return toast({ text: r.error ?? "משהו השתבש", error: true });
      toast({ text: done });
      after?.();
      router.refresh();
    });

  return (
    <>
      <ul className="pn-rows">
        {users.map((u) => (
          <li key={u.id} className="pn-row">
            <div className="pn-row__main">
              <span className="pn-row__t">
                {u.name}
                {u.id === me.id && <span className="pn-hint" style={{ marginInlineStart: 8, fontWeight: 400 }}>(את/ה)</span>}
              </span>
              <span className="pn-row__s">
                <span dir="ltr">{u.email}</span>
                {u.last_login ? ` · נכנס/ה ${ago(u.last_login)}` : " · עוד לא נכנס/ה"}
              </span>
            </div>
            <div className="pn-row__do">{u.id !== me.id && <SureButton onSure={() => run(() => removeUser(u.id), "המנהל נמחק")} />}</div>
          </li>
        ))}
      </ul>

      <div className="pn-grid" style={{ marginTop: 16 }}>
        <form
          className="pn-card"
          onSubmit={(e) => {
            e.preventDefault();
            run(() => addUser(add), "המנהל נוסף. שלחו לו את המייל והסיסמה", () => setAdd({ name: "", email: "", password: "" }));
          }}
        >
          <div className="pn-card__h">
            <h2>להוסיף מנהל</h2>
          </div>
          <label className="pn-field">
            <span className="pn-label">שם</span>
            <input className="pn-input" required maxLength={60} value={add.name} onChange={(e) => setAdd({ ...add, name: e.target.value })} />
          </label>
          <label className="pn-field">
            <span className="pn-label">מייל</span>
            <input className="pn-input pn-input--ltr" type="email" required value={add.email} onChange={(e) => setAdd({ ...add, email: e.target.value })} />
          </label>
          <label className="pn-field">
            <span className="pn-label">
              סיסמה ראשונה <small>לפחות 10 תווים. אפשר להחליף אחר כך</small>
            </span>
            <input className="pn-input pn-input--ltr" type="text" autoComplete="off" required minLength={10} value={add.password} onChange={(e) => setAdd({ ...add, password: e.target.value })} />
          </label>
          <button className="pn-btn" style={{ marginTop: 14 }} disabled={pending}>
            להוסיף
          </button>
        </form>

        <div className="pn-card">
          <div className="pn-card__h">
            <h2>החשבון שלי</h2>
          </div>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              run(() => renameMe(name), "השם נשמר");
            }}
            style={{ display: "flex", gap: 8, alignItems: "flex-end" }}
          >
            <label className="pn-field" style={{ flex: 1 }}>
              <span className="pn-label">השם שלי</span>
              <input className="pn-input" required maxLength={60} value={name} onChange={(e) => setName(e.target.value)} />
            </label>
            <button className="pn-btn pn-btn--ghost" disabled={pending || name === me.name}>
              שמירה
            </button>
          </form>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              run(() => changeMyPassword(pw), "הסיסמה הוחלפה", () => setPw({ current: "", next: "" }));
            }}
            style={{ marginTop: 18, paddingTop: 18, borderTop: "1px solid var(--pn-line)" }}
          >
            <label className="pn-field">
              <span className="pn-label">הסיסמה הנוכחית</span>
              <input className="pn-input pn-input--ltr" type="password" autoComplete="current-password" required value={pw.current} onChange={(e) => setPw({ ...pw, current: e.target.value })} />
            </label>
            <label className="pn-field">
              <span className="pn-label">
                סיסמה חדשה <small>לפחות 10 תווים</small>
              </span>
              <input className="pn-input pn-input--ltr" type="password" autoComplete="new-password" required minLength={10} value={pw.next} onChange={(e) => setPw({ ...pw, next: e.target.value })} />
            </label>
            <button className="pn-btn pn-btn--ghost" style={{ marginTop: 14 }} disabled={pending}>
              להחליף סיסמה
            </button>
          </form>
        </div>
      </div>
    </>
  );
}
