import Story from "@/components/Story";
import Street from "@/components/Street";
import Progress from "@/components/Progress";
import LeadForm from "@/components/LeadForm";
import { Footer, Header } from "@/components/Frame";
import { Icon, type IconName } from "@/components/icons";
import { site } from "@/lib/site";
import { contactFrom } from "@/lib/contact";
import { getFaqs, getQuotes, getSteps, getStudies } from "@/lib/lists";
import HomeBlocks from "@/panel/blocks/HomeBlocks";
import { E, EImg } from "@/panel/edit/Content";
import { siteContent } from "@/panel/lib/site";

// Who is who, for search engines: Sean works for Madison SPECS, and Madison SPECS does the studies
const id = (part: string) => `${site.url}/#${part}`;
const ldFor = (c: Record<string, string>, faqs: { q: string; a: string }[]) => ({
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "Person", "@id": id("sean"), name: site.name, jobTitle: c["contact.role"], telephone: contactFrom(c).tel, email: c["contact.email"], sameAs: [c["contact.linkedin"]].filter(Boolean),
      worksFor: { "@id": id("madison") }, ...(site.url && { url: `${site.url}/` }), ...(site.url && c["sean.photo"] && { image: site.url + c["sean.photo"] }),
    },
    {
      "@type": "Organization", "@id": id("madison"), name: site.company, url: "https://www.madisonspecs.com/",
      address: { "@type": "PostalAddress", streetAddress: c["contact.street"], addressLocality: c["contact.city"], addressRegion: c["contact.state"], postalCode: c["contact.zip"], addressCountry: "US" },
    },
    {
      "@type": "Service", "@id": id("service"), name: "Cost segregation study", serviceType: "Cost segregation", description: "Engineer-led cost segregation studies for real estate investors.",
      provider: { "@id": id("madison") }, areaServed: { "@type": "Country", name: "United States" },
    },
    ...(site.url ? [{ "@type": "WebSite", "@id": id("website"), url: `${site.url}/`, name: `${site.name}, ${site.company}`, inLanguage: "en-US", about: { "@id": id("sean") } }] : []),
    { "@type": "FAQPage", mainEntity: faqs.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })) },
  ],
});

const stepIcons: IconName[] = ["building", "document", "pin", "pencil", "check"];

// the numbers sit on the drawing itself, so these stay in the code
const notes = [
  { n: 1, title: "Carpet", years: "5 years", x: 62, y: 66, side: "r", key: "k-5" },
  { n: 2, title: "Cabinets", years: "5 years", x: 79, y: 46, side: "r", key: "k-5" },
  { n: 3, title: "Seating", years: "5 years", x: 17, y: 51, side: "r", key: "k-5" },
  { n: 4, title: "Columns", years: "39 years", x: 5.6, y: 42, side: "l", key: "k-39" },
  { n: 5, title: "Stairs and lift", years: "39 years", x: 54, y: 24, side: "r", key: "k-39" },
] as const;

export default async function Home() {
  const [c, studies, steps, quotes, faqs] = await Promise.all([siteContent(), getStudies(), getSteps(), getQuotes(), getFaqs()]);
  const [main, ...more] = quotes, { tel, email, linkedin, bookingUrl } = contactFrom(c), photo = c["sean.photo"];
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ldFor(c, faqs)).replace(/</g, "\\u003c") }} />
      <Header />
      {/* each area can be moved or hidden in the panel. Names: panel/site/build.ts */}
      <HomeBlocks zones={{
        homestory: <Story />,
        homeresults: <Street studies={studies} />,

        homesean: <section className="sean" id="sean" aria-labelledby="sean-title">
          <div className="frame">
            {!photo && <p className="d" aria-hidden="true">SD</p>}
            <EImg k="c:sean.photo" alt={`${site.name}, ${c["contact.role"]}`} label="תמונה של שון" width={900} height={1125} loading="lazy" />
          </div>
          <div className="sean-text">
            <E as="h2" id="sean-title" k="c:sean.title" />
            <E as="p" k="c:sean.text" multi />
            <E as="p" k="c:sean.more" multi />
            <p className="row">{bookingUrl && <a className="lnk" href={bookingUrl}>Pick a time to talk</a>}<a className="lnk" href={`mailto:${email}`}><E k="c:contact.email" /></a>{linkedin && <a className="lnk" href={linkedin} target="_blank" rel="noopener noreferrer">LinkedIn<span className="sr"> (opens in a new tab)</span></a>}</p>
          </div>
          <a className="bigtel d" href={`tel:${tel}`}><span className="sr">Call Sean: </span><E k="c:contact.phone" /></a>
        </section>,

        homeprocess: <section className="process" id="process" aria-labelledby="process-title">
          <div className="process-head">
            <E as="h2" id="process-title" k="c:process.title" />
            <p className="weeks"><E as="span" className="d" k="c:process.big" /><E k="c:process.note" /></p>
          </div>
          <Progress className="track">
            <ol>{steps.map((s, i) => <li key={s.id}><Icon name={stepIcons[i % stepIcons.length]} /><div><E as="h3" k={`item:${s.id}:title`} v={s.title} /><E as="p" k={`item:${s.id}:text`} v={s.text} multi label="הסבר" /></div></li>)}</ol>
          </Progress>
        </section>,

        homewhy: <Progress as="section" className="close paper" id="why" labelledby="why-title">
          <E as="h2" id="why-title" className="giant" k="c:why.title" />
          <div className="room">
            <div className="zoom">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/drawings/floor.webp" srcSet="/drawings/floor-s.webp 1000w, /drawings/floor.webp 2200w" sizes="(max-width: 820px) 100vw, 80vw" alt="One office floor drawn from above. Carpet, desks and cabinets are solid blue; walls and columns are outlines." width={2200} height={1447} loading="lazy" />
              {notes.map((n) => <span key={n.n} className="pinpoint" data-side={n.side} data-key={n.key} style={{ left: `${n.x}%`, top: `${n.y}%` }} aria-hidden="true"><b>{n.n}</b><span className="note"><strong>{n.title}</strong>{n.years}</span></span>)}
            </div>
          </div>
          <ol className="legend">{notes.map((n) => <li key={n.n}><b>{n.n}</b><span>{n.title}</span><span><i className={n.key} />{n.years}</span></li>)}</ol>
          <div className="reasons">
            <div><E as="h3" k="c:why.r1.title" /><E as="p" k="c:why.r1.text" multi /></div>
            <div><E as="h3" k="c:why.r2.title" /><E as="p" k="c:why.r2.text" multi /></div>
            <div><E as="h3" k="c:why.r3.title" /><E as="p" k="c:why.r3.text" multi /></div>
          </div>
        </Progress>,

        homequotes: !main ? null : <section className="quote" id="clients" aria-labelledby="quote-title">
          <h2 id="quote-title" className="sr">What clients say about Madison SPECS</h2>
          <figure className="main"><blockquote className="d">“<E k={`item:${main.id}:text`} v={main.text} multi />”</blockquote><figcaption><E as="b" k={`item:${main.id}:title`} v={main.name} /><E k={`item:${main.id}:role`} v={main.role} label="תפקיד וחברה" /><br /><E k={`item:${main.id}:city`} v={main.city} label="עיר ומדינה" /></figcaption></figure>
          <div className="more">{more.map((q) => <figure key={q.id}><blockquote className="d">“<E k={`item:${q.id}:text`} v={q.text} multi />”</blockquote><figcaption><E as="b" k={`item:${q.id}:title`} v={q.name} /><E k={`item:${q.id}:role`} v={q.role} label="תפקיד וחברה" /><br /><E k={`item:${q.id}:city`} v={q.city} label="עיר ומדינה" /></figcaption></figure>)}</div>
          <p className="small">Clients of Madison SPECS, on working with the company.</p>
        </section>,

        homefaq: <section className="faq" id="faq" aria-labelledby="faq-title">
          <E as="h2" id="faq-title" k="c:faq.title" />
          <dl>{faqs.map((f) => <div key={f.id}><dt className="d"><E k={`item:${f.id}:title`} v={f.q} /></dt><E as="dd" k={`item:${f.id}:answer`} v={f.a} multi label="תשובה" /></div>)}</dl>
        </section>,

        homeform: <section className="ask paper" id="analysis" aria-labelledby="ask-title">
          <div className="ask-text">
            <E as="h2" id="ask-title" className="giant" k="c:ask.title" />
            <E as="p" className="lead" k="c:ask.lead" multi />
            <p><E k="c:ask.talk" /> {bookingUrl ? <><a className="lnk" href={bookingUrl}>Pick a time</a> or call </> : "Call me: "}<a className="lnk" href={`tel:${tel}`}><E k="c:contact.phone" /></a></p>
          </div>
          <LeadForm />
        </section>,
      }} />
      <Footer />
    </>
  );
}
