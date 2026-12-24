import type { Metadata } from "next";
import { Footer, Header } from "@/components/Frame";
import { noServer, site } from "@/lib/site";

const description = "What this site collects when you ask Sean Davis for a free cost segregation analysis, how it is used, and how to see, correct or delete it.";
export const metadata: Metadata = {
  title: "Privacy", description,
  openGraph: { title: "Privacy | Sean Davis, Madison SPECS", description, url: "./", type: "website", locale: "en_US", siteName: "Sean Davis, Madison SPECS", images: [{ url: "/opengraph-image.png", width: 1200, height: 630 }] }, // set here because a page with its own openGraph loses the shared image
};

// Draft. Madison's legal team should review it before the site goes live.
export default function Privacy() {
  return (
    <>
      <Header simple />
      <main id="main" className="plain">
        <h1 className="giant">Privacy</h1>
        <p className="lead">This site collects only what you type into the form, so Sean can answer you about your property.</p>
        <h2>What you send</h2>
        <p>Your name, phone number and email, and the property&apos;s type, address, purchase price and closing date.</p>
        <h2>What happens to it</h2>
        <ul><li>It is emailed to Sean Davis at Madison SPECS.</li><li>It is used to prepare your free analysis and to contact you about it.</li><li>It is not sold or shared for advertising.</li><li>The company that hosts this site and the service that delivers the email handle it on our behalf.</li>{noServer && <li>The email is delivered by Web3Forms (web3forms.com). It says it does not store what you send, but its server logs may hold personal details for up to about two months.</li>}</ul>
        <h2>Cookies and tracking</h2>
        <p>This site sets no advertising or analytics cookies.</p>
        <h2>Seeing or deleting your details</h2>
        <p>Write to <a className="lnk" href={`mailto:${site.email}`}>{site.email}</a> or call <a className="lnk" href={`tel:${site.tel}`}>{site.phone}</a>, and ask to see, correct or delete what you sent.</p>
      </main>
      <Footer />
    </>
  );
}
