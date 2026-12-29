// The lists Sean can add to, remove from and reorder in the panel. Server only.
import { siteItems } from "@/panel/lib/site";
import { str } from "@/panel/lib/content";
import { asMoney } from "./lead";

const list = async (slug: string) => (await siteItems(slug)).map((i) => ({ id: i.id, title: str(i.data.title), s: (k: string) => str(i.data[k]) }));
const amount = (v: string) => Number(asMoney(v).replace(/[^\d.]/g, "")) || 0; // "$8,469,000", "8469000" and "8.4M" all work

/** Real studies from the Madison SPECS brochure. Dollars are first-year bonus depreciation, not tax saved. */
export const getStudies = async () => (await list("studies")).map((i) => ({ id: i.id, type: i.title, city: i.s("city"), priceText: i.s("price"), price: amount(i.s("price")), first: amount(i.s("first")), shape: i.s("shape") }));
export type Study = Awaited<ReturnType<typeof getStudies>>[number];

export const getSteps = async () => (await list("steps")).map((i) => ({ id: i.id, title: i.title, text: i.s("text") }));
export const getQuotes = async () => (await list("reviews")).map((i) => ({ id: i.id, name: i.title, text: i.s("text"), role: i.s("role"), city: i.s("city") }));
export const getFaqs = async () => (await list("questions")).map((i) => ({ id: i.id, q: i.title, a: i.s("answer") }));
