// Everything Sean may want to change, in one place.
// "pending" marks what we are still waiting for. Nothing pending is ever shown as fact.

export const site = {
  name: "Sean Davis",
  role: "Cost Segregation Specialist",
  company: "Madison SPECS",
  phone: "732-298-9003",
  tel: "+17322989003",
  email: "SeanDavis@madisonspecs.com",
  address: { street: "1125 Ocean Ave", city: "Lakewood", state: "NJ", zip: "08701" },
  linkedin: "https://www.linkedin.com/in/sean-davis-09a5b0152/",
  /** Web3Forms keys, used only on the static site. Each one delivers to the inbox it was created with, and is safe to be public.
   *  formKey = Sean's inbox. Empty until he creates it: the form then offers a call or an email instead. */
  formKey: "" as string,
  /** Used only when the page is opened with ?test */
  testFormKey: "944b2a26-47c8-424a-9b03-712335d8ceef" as string,
  /** Calendly or similar. Empty = the page offers a phone call instead. */
  bookingUrl: process.env.NEXT_PUBLIC_BOOKING_URL ?? "",
  /** Set when the domain is known. Empty = search engines are told to stay out. */
  url: process.env.NEXT_PUBLIC_SITE_URL ?? "",
  /** Google Analytics measurement ID (public by nature). Empty = no measuring. */
  gaId: "G-JWRWXLBR06" as string,
  /** Path under /public, e.g. "/sean.jpg". Empty = his initials. */
  photo: "" as string,
} as const;

/** Adds the folder the site lives in, for files under /public (GitHub Pages serves it from /repo-name) */
export const file = (path: string) => `${process.env.NEXT_PUBLIC_BASE ?? ""}${path}`;
/** True on a host without a server: the form then goes out through Web3Forms (lib/send.ts) */
export const noServer = process.env.NEXT_PUBLIC_STATIC === "1";

export const CONSENT = "By sending this form you agree that Sean may call or email you about your property.";

/** Real studies from the Madison SPECS brochure. Dollars are first-year bonus depreciation, not tax saved. */
export const studies = [
  { type: "Office", city: "Warrenville, IL", price: 8_469_000, first: 1_200_000, label: "$1.2M", shape: "office" },
  { type: "Flex-use retail center", city: "Sterling, VA", price: 27_500_000, first: 3_500_000, label: "$3.5M", shape: "retail" },
  { type: "Multifamily", city: "Suitland, MD", price: 7_212_000, first: 1_500_000, label: "$1.5M", shape: "multifamily" },
  { type: "Skilled nursing facility", city: "Baldwin City, KS", price: 2_567_000, first: 616_000, label: "$616K", shape: "nursing" },
  { type: "Walgreens", city: "Federal Heights, CO", price: 7_143_000, first: 1_100_000, label: "$1.1M", shape: "store" },
] as const;
export type Study = (typeof studies)[number];

export const steps = [
  { icon: "building", title: "Free feasibility analysis", text: "You tell me about the property. I send back an estimate of what a study could give you." },
  { icon: "document", title: "Your documents", text: "If you go ahead, you send the paperwork, like your closing statement." },
  { icon: "pin", title: "Site visit", text: "One of our engineers comes to the property. We schedule it around you." },
  { icon: "pencil", title: "Draft report", text: "You get the draft in three weeks or less, and you and your CPA can review it." },
  { icon: "check", title: "Final study", text: "Once you approve the draft, we send the final study." },
] as const;

export const faqs = [
  { q: "What does a study cost?", a: "The price is fixed, and it depends on the size and type of the property and the scope of the work. You see it before you commit to anything." },
  { q: "Will this put me at risk of an audit?", a: "Cost segregation is an established method, and the IRS publishes its own guide to how a study should be done. Ours are done by engineers and accountants. If the IRS asks about yours, we stand behind it with full audit support, at no extra cost." },
  { q: "Doesn't my CPA already do this?", a: "Usually not. A study needs engineers as well as accountants, so most CPAs send it out. We work alongside yours." },
  { q: "I bought the building years ago. Is it too late?", a: "Often it isn't. Depreciation you missed can usually be claimed in one year, with Form 3115, without amending old tax returns." },
  { q: "What happens when I sell?", a: "Some of the depreciation you took may be taxed at the sale. That's called recapture. Many owners still come out ahead because they had the money to use in the meantime. Check your own numbers with your CPA." },
  { q: "What if a study isn't worth it for my property?", a: "Then we'll tell you. That's what the free analysis is for, and you find out before you've paid anything." },
] as const;

export const quotes = [
  { text: "They always do a fantastic job; on time and with amazing results.", name: "Michael Katz", role: "Managing Principal, Signature Properties", city: "Baltimore, MD" },
  { text: "The reports are comprehensive and very detailed.", name: "Christine Wallace", role: "Portfolio Controller, The Davis Companies", city: "Boston, MA" },
  { text: "They are our go\u2011to provider.", name: "Jonathan Ehrenfeld", role: "CEO, Blue Ocean", city: "Baltimore, MD" },
] as const;

export const propertyTypes = ["Multifamily", "Office", "Retail", "Industrial", "Hotel", "Nursing facility", "Other"] as const;
