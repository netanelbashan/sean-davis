import type { Metadata } from "next";
import { Footer, Header } from "@/components/Frame";
import { Arrow } from "@/components/icons";
import { contactFrom } from "@/lib/contact";
import { E } from "@/panel/edit/Content";
import { siteContent } from "@/panel/lib/site";

export const metadata: Metadata = { title: "Thank you", robots: { index: false } };

export default async function Thanks() {
  const { bookingUrl, tel } = contactFrom(await siteContent());
  return (
    <>
      <Header simple />
      <main id="main" className="plain paper">
        <E as="h1" className="giant" k="c:thanks.title" />
        <E as="p" className="lead" k="c:thanks.lead" multi />
        <E as="p" k="c:thanks.text" multi />
        {bookingUrl ? <a className="btn" href={bookingUrl}>Pick a time to talk<Arrow /></a> : <a className="btn" href={`tel:${tel}`}>Call Sean: <E k="c:contact.phone" /><Arrow /></a>}
      </main>
      <Footer />
    </>
  );
}
