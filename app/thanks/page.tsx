import type { Metadata } from "next";
import { Footer, Header } from "@/components/Frame";
import { Arrow } from "@/components/icons";
import { site } from "@/lib/site";

export const metadata: Metadata = { title: "Thank you", robots: { index: false } };

export default function Thanks() {
  return (
    <>
      <Header simple />
      <main id="main" className="plain paper">
        <h1 className="giant">Got it. Thank you.</h1>
        <p className="lead">Sean has your details and will be in touch about your property.</p>
        <p>One thing that helps: keep your closing statement handy. It has most of what the analysis needs.</p>
        {site.bookingUrl ? <a className="btn" href={site.bookingUrl}>Pick a time to talk<Arrow /></a> : <a className="btn" href={`tel:${site.tel}`}>Call Sean: {site.phone}<Arrow /></a>}
      </main>
      <Footer />
    </>
  );
}
