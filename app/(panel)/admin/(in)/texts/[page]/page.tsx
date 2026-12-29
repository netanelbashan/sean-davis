import { notFound } from "next/navigation";
import { getContentMap } from "@/panel/lib/db";
import { PAGES, offFields } from "@/panel/site/fields";
import TextsForm from "./TextsForm";

type Props = { params: Promise<{ page: string }> };

export async function generateMetadata({ params }: Props) {
  const { page } = await params;
  return { title: Object.hasOwn(PAGES, page) ? PAGES[page].name : "עמוד" };
}

export default async function Texts({ params }: Props) {
  const { page } = await params;
  if (!Object.hasOwn(PAGES, page)) notFound();
  const map = await getContentMap();
  const fields = offFields(page).map(([name, f]) => ({ name, label: f.label, group: f.off!, kind: f.kind, max: f.max, value: map[name] ?? f.d }));
  return <TextsForm key={page} page={page} info={PAGES[page]} fields={fields} />;
}
