import type { Metadata } from "next";
import { Footer, Header } from "@/components/Frame";
import { contactFrom } from "@/lib/contact";
import { E } from "@/panel/edit/Content";
import { siteContent } from "@/panel/lib/site";

const description = "What this site collects when you ask Sean Davis for a free cost segregation analysis, how it is used, and how to see, correct or delete it.";
export const metadata: Metadata = {
  title: "Privacy", description,
  openGraph: { title: "Privacy | Sean Davis, Madison SPECS", description, url: "./", type: "website", locale: "en_US", siteName: "Sean Davis, Madison SPECS", images: [{ url: "/opengraph-image.png", width: 1200, height: 630 }] }, // set here because a page with its own openGraph loses the shared image
};

// Draft. Madison's legal team should review it before the site goes live.
export default async function Privacy() {
  const { tel, email } = contactFrom(await siteContent());
  return (
    <>
      <Header simple />
      <main id="main" className="plain">
        <h1 className="giant">Privacy</h1>
        <p className="lead">This site collects what you type into the form, so Sean can answer you about your property, and basic visit statistics. Like any site, its hosting companies also see your IP address.</p>
        <h2>What you send</h2>
        <p>Your name, phone number and email, and the property&apos;s type, address, purchase price and closing date.</p>
        <h2>What happens to it</h2>
        <ul><li>It is emailed to Sean Davis at Madison SPECS.</li><li>A copy is saved in this site&apos;s own database, where Sean and the people who manage the site for him can see it, until it is deleted.</li><li>It is used to prepare your free analysis and to contact you about it.</li><li>It is not sold or shared for advertising.</li><li>The company that hosts this site and the service that delivers the email handle it on our behalf.</li><li>The site, its database and the delivery of the form run on Cloudflare, which keeps a copy of the email for about a week and delivery records for about a month.</li></ul>
        <h2>Cookies and tracking</h2>
        <p>This site uses Google Analytics to see how many people visit, how they found the site, which pages they open, what kind of device they use and roughly where they are. It sets cookies to do that, except for visitors from the European Economic Area, the UK and Switzerland. There are no advertising cookies.</p>
        <p>The site also keeps its own daily count of visits, the pages opened and the sites visitors came from. It uses no cookies and does not store IP addresses.</p>
        <p>What you type into the form is never sent to Google Analytics.</p>
        <p>To stay out of the statistics, turn on Global Privacy Control in your browser or install <a className="inline" href="https://tools.google.com/dlpage/gaoptout" target="_blank" rel="noopener noreferrer">Google&apos;s opt-out add-on<span className="sr"> (opens in a new tab)</span></a>. Google explains <a className="inline" href="https://policies.google.com/technologies/partner-sites" target="_blank" rel="noopener noreferrer">how it uses this information<span className="sr"> (opens in a new tab)</span></a>.</p>
        <h2>Seeing or deleting your details</h2>
        <p>Write to <a className="lnk" href={`mailto:${email}`}><E k="c:contact.email" /></a> or call <a className="lnk" href={`tel:${tel}`}><E k="c:contact.phone" /></a>, and ask to see, correct or delete what you sent.</p>
      </main>
      <Footer />
    </>
  );
}
