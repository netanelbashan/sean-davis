import { redirect } from "next/navigation";
import { isAdvanced } from "@/panel/lib/mode";
import TypeForm from "../TypeForm";

export const metadata = { title: "סוג תוכן חדש" };

export default async function NewType() {
  if (!(await isAdvanced())) redirect("/admin/pages");
  return <TypeForm count={0} />;
}
