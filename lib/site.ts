// The facts behind the site. Contact details, texts and the photo start here and are changed in the panel (/admin).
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
  /** Where the form is emailed from on the real domain: our mail sender at Cloudflare (worker/) */
  mailer: "https://forms.sdcostseg.com",
  /** Calendly or similar. Empty = the page offers a phone call instead. */
  bookingUrl: process.env.NEXT_PUBLIC_BOOKING_URL ?? "",
  /** The real domain, in the uploaded build only. Empty = search engines are told to stay out. */
  url: process.env.NEXT_PUBLIC_SITE_URL ?? (process.env.NODE_ENV === "production" ? "https://sdcostseg.com" : ""),
  /** Google Analytics measurement ID (public by nature). Empty = no measuring. */
  gaId: "G-JWRWXLBR06" as string,
  /** Path under /public, e.g. "/sean.jpg". Empty = his initials. */
  photo: "" as string,
} as const;

/** True on the real domain: the form is then emailed by our mail sender. Elsewhere it goes to a local test file (lib/send.ts) */
export const live = Boolean(site.url);

export const CONSENT = "By sending this form you agree that Sean may call or email you about your property.";

// The studies, steps, questions and quotes are lists in the panel now. lib/lists.ts reads them; panel-seed.json is how they started.

export const propertyTypes = ["Multifamily", "Office", "Retail", "Industrial", "Hotel", "Nursing facility", "Other"] as const;
