// One set of rules for a lead, used by the form in the browser and checked again on the server.
import { propertyTypes } from "./site";

export const fields = ["type", "address", "price", "closing", "name", "phone", "email"] as const;
export type Field = (typeof fields)[number];
export type Lead = Record<Field, string>;
export type Errors = Partial<Record<Field, string>>;
export const NOT_CLOSED = "Not closed yet";
export const propertyFields: Field[] = ["type", "address", "price", "closing"];
export const personFields: Field[] = ["name", "phone", "email"];

const digits = (v: string) => v.replace(/\D/g, "");
export const usPhone = (v: string) => { const d = digits(v); return d.length === 11 && d[0] === "1" ? d.slice(1) : d; };

const amount = (v: string) => Number(v.replace(/[^\d.]/g, "")) || 0;

const rules: Record<Field, (v: string) => string> = {
  type: (v) => ((propertyTypes as readonly string[]).includes(v) ? "" : "Choose the closest type."),
  address: (v) => (v.trim().length < 5 ? "Where is the property?" : ""),
  price: (v) => { const n = amount(v); return n >= 1000 ? "" : n > 0 ? "Type the whole price, or a short one like 2.5M." : "A rough number is fine."; },
  closing: (v) => {
    if (v === NOT_CLOSED) return "";
    const m = v.match(/^(\d\d)\/(\d\d)\/(\d{4})$/);
    if (!m) return "Use month, day, year: 06/30/2024.";
    const d = new Date(+m[3], +m[1] - 1, +m[2]);
    return d.getMonth() !== +m[1] - 1 || +m[3] < 1950 || +m[3] > 2100 ? "That date doesn't exist. Check the month and day." : "";
  },
  name: (v) => (v.trim() ? "" : "What should Sean call you?"),
  phone: (v) => { const n = usPhone(v).length; return n === 10 ? "" : !n ? "Sean needs a number to call." : n === 9 ? "One digit is missing." : "A US number has 10 digits."; },
  email: (v) => (/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.trim()) ? "" : "Check the email. It should look like you@company.com."),
};

export const checkField = (f: Field, v: string) => rules[f](v);
export const checkAll = (lead: Lead, list: readonly Field[] = fields): Errors => Object.fromEntries(list.map((f) => [f, rules[f](lead[f] ?? "")] as const).filter(([, e]) => e));

// Formats while typing. 2.5M and 750k become the full number; a second "m" (as in "million") changes nothing.
export const asMoney = (v: string) => {
  const m = v.replace(/^[^\d.]+/, "").replace(/,/g, "").match(/^(\d{0,12})(\.\d{0,3})?\d*\s*([km])?/i);
  if (!m || (!m[1] && !m[2])) return "";
  const n = Number(m[1] + (m[2] ?? "")) || 0;
  if (m[3] && n > 0 && n < 10_000) return "$" + Math.round(n * (m[3].toLowerCase() === "k" ? 1e3 : 1e6)).toLocaleString("en-US");
  return "$" + Number(m[1] || 0).toLocaleString("en-US") + (m[2] ?? "");
};
// Formats while typing: 6/3/2024 becomes 06/03/2024. A pasted 2024-06-03 is turned around.
export const asDate = (v: string) => {
  let p = v.split(/\D+/); if (p.length === 3 && p[0].length === 4) p = [p[1], p[2], p[0]];
  const d = p.map((x, i) => (i < 2 && i < p.length - 1 && x.length === 1 ? "0" + x : x)).join("").slice(0, 8);
  if (/\D$/.test(v) && (d.length === 2 || d.length === 4)) return d.length === 2 ? d + "/" : `${d.slice(0, 2)}/${d.slice(2)}/`;
  return d.length > 4 ? `${d.slice(0, 2)}/${d.slice(2, 4)}/${d.slice(4)}` : d.length > 2 ? `${d.slice(0, 2)}/${d.slice(2)}` : d;
};
/** When the visitor leaves a field: cents go, and 06/30/24 gets its full year */
export const tidy = (f: Field, v: string) =>
  f === "price" && amount(v) >= 1000 ? asMoney(v).replace(/\.\d*$/, "")
  : f === "closing" ? v.replace(/^(\d\d\/\d\d\/)(\d\d)$/, (_, a, y) => a + (+y > 50 ? "19" : "20") + y)
  : v;

export const labels: Record<Field, string> = { name: "Name", phone: "Phone", email: "Email", type: "Property type", address: "Property address", price: "Purchase price", closing: "Closing date" };
export const asText = (l: Lead) => (["name", "phone", "email", "type", "address", "price", "closing"] as Field[]).map((f) => `${labels[f]}: ${l[f]}`).join("\n");
export const subject = (l: Lead) => `[Website lead] ${l.name} · ${l.type} · ${l.address}`.replace(/[\r\n]+/g, " ").slice(0, 180);
