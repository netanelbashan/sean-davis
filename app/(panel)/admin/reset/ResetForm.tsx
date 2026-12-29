"use client";
import { useActionState } from "react";
import { resetPassword, type FormState } from "@/panel/actions";

export default function ResetForm({ token }: { token: string }) {
  const [state, action, pending] = useActionState<FormState, FormData>(resetPassword, {});
  return (
    <form action={action}>
      <input type="hidden" name="t" value={token} />
      <label className="pn-field">
        <span className="pn-label">סיסמה חדשה</span>
        <input className="pn-input pn-input--ltr" name="password" type="password" autoComplete="new-password" required minLength={10} autoFocus />
        <span className="pn-hint">לפחות 10 תווים</span>
      </label>
      <label className="pn-field">
        <span className="pn-label">שוב, לאימות</span>
        <input className="pn-input pn-input--ltr" name="confirm" type="password" autoComplete="new-password" required minLength={10} />
      </label>
      {state.error && (
        <p className="pn-error" role="alert">
          {state.error}
        </p>
      )}
      <button className="pn-btn" disabled={pending}>
        {pending ? "רגע..." : "לשמור ולהיכנס"}
      </button>
    </form>
  );
}
