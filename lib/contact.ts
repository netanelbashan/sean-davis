// Contact details as they are now in the panel. Server: contactFrom(await siteContent()). Browser: useContact().
const digits = (v: string) => v.replace(/\D/g, "");

export function contactFrom(c: Record<string, string>) {
  const phone = c["contact.phone"], d = digits(phone);
  return { phone, tel: `+${d.length === 10 ? "1" : ""}${d}`, email: c["contact.email"], linkedin: c["contact.linkedin"], bookingUrl: c["contact.booking"] };
}
