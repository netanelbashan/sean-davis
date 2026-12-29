"use client";
import Link from "next/link";
import { useActionState } from "react";
import { login, type FormState } from "@/panel/actions";

/* כניסה עם מייל וסיסמה. אין מסך הקמה: את המשתמשים יוצר scripts/panel-user.mjs */
export default function LoginForm() {
  const [state, action, pending] = useActionState<FormState, FormData>(login, {});
  return (
    <form action={action}>
      <label className="pn-field">
        <span className="pn-label">מייל</span>
        <input className="pn-input pn-input--ltr" name="email" type="email" autoComplete="email" required autoFocus />
      </label>
      <label className="pn-field">
        <span className="pn-label">סיסמה</span>
        <input className="pn-input pn-input--ltr" name="password" type="password" autoComplete="current-password" required />
      </label>
      <Link href="/admin/forgot" className="pn-login__forgot">
        שכחתי סיסמה
      </Link>
      {state.error && (
        <p className="pn-error" role="alert">
          {state.error}
        </p>
      )}
      <button className="pn-btn" disabled={pending}>
        {pending ? "רגע..." : "כניסה"}
      </button>
    </form>
  );
}
