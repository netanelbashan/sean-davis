import { redirect } from "next/navigation";
import { isAdmin } from "@/panel/lib/auth";
import AuthCard from "../AuthCard";
import LoginForm from "./LoginForm";

export const dynamic = "force-dynamic";
export const metadata = { title: "כניסה" };

export default async function LoginPage() {
  if (await isAdmin()) redirect("/admin");
  return (
    <AuthCard title="כניסה לפאנל" lead="עריכת האתר, התמונות והפניות.">
      <LoginForm />
    </AuthCard>
  );
}
