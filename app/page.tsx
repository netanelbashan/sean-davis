import Story from "@/components/Story";
import Street from "@/components/Street";
import Progress from "@/components/Progress";
import LeadForm from "@/components/LeadForm";
import { Footer, Header } from "@/components/Frame";
import { Icon } from "@/components/icons";
import { faqs, file, quotes, site, steps } from "@/lib/site";

// Who is who, for search engines: Sean works for Madison SPECS, and Madison SPECS does the studies
const id = (part: string) => `${site.url}/#${part}`;
const ld = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "Person", "@id": id("sean"), name: site.name, jobTitle: site.role, telephone: site.tel, email: site.email, sameAs: [site.linkedin],
      worksFor: { "@id": id("madison") }, ...(site.url && { url: `${site.url}/` }), ...(site.url && site.photo && { image: site.url + site.photo }),
    },
    {
      "@type": "Organization", "@id": id("madison"), name: site.company, url: "https://www.madisonspecs.com/",
      address: { "@type": "PostalAddress", streetAddress: site.address.street, addressLocality: site.address.city, addressRegion: site.address.state, postalCode: site.address.zip, addressCountry: "US" },
    },
    {
      "@type": "Service", "@id": id("service"), name: "Cost segregation study", serviceType: "Cost segregation", description: "Engineer-led cost segregation studies for real estate investors.",
      provider: { "@id": id("madison") }, areaServed: { "@type": "Country", name: "United States" },
    },
    ...(site.url ? [{ "@type": "WebSite", "@id": id("website"), url: `${site.url}/`, name: `${site.name}, ${site.company}`, inLanguage: "en-US", about: { "@id": id("sean") } }] : []),
    { "@type": "FAQPage", mainEntity: faqs.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })) },
  ],
};

const notes = [
  { n: 1, title: "Carpet", years: "5 years", x: 62, y: 66, side: "r", key: "k-5" },
  { n: 2, title: "Cabinets", years: "5 years", x: 79, y: 46, side: "r", key: "k-5" },
  { n: 3, title: "Seating", years: "5 years", x: 17, y: 51, side: "r", key: "k-5" },
  { n: 4, title: "Columns", years: "39 years", x: 5.6, y: 42, side: "l", key: "k-39" },
  { n: 5, title: "Stairs and lift", years: "39 years", x: 54, y: 24, side: "r", key: "k-39" },
] as const;

export default function Home() {
  const [main, ...more] = quotes;
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld).replace(/</g, "\\u003c") }} />
      <Header />
      <main id="main">
        <Story />
        <Street />

        <section className="sean" id="sean" aria-labelledby="sean-title">
          <div className="frame">
            {site.photo
              // eslint-disable-next-line @next/next/no-img-element
              ? <img src={file(site.photo)} alt={`${site.name}, ${site.role}`} width={900} height={1125} loading="lazy" />
              : <p className="d" aria-hidden="true">SD</p>}
          </div>
          <div className="sean-text">
            <h2 id="sean-title">Hi, I&apos;m Sean.</h2>
            <p>I&apos;m a cost segregation specialist at Madison SPECS in Lakewood, New Jersey. Tell me what you bought and when, and I&apos;ll get you a free analysis of what a study could do for you.</p>
            <p>If it isn&apos;t worth it for your property, I&apos;ll tell you that too.</p>
            <p className="row">{site.bookingUrl && <a className="lnk" href={site.bookingUrl}>Pick a time to talk</a>}<a className="lnk" href={`mailto:${site.email}`}>{site.email}</a><a className="lnk" href={site.linkedin} target="_blank" rel="noopener noreferrer">LinkedIn<span className="sr"> (opens in a new tab)</span></a></p>
          </div>
          <a className="bigtel d" href={`tel:${site.tel}`}><span className="sr">Call Sean: </span>{site.phone}</a>
        </section>

        <section className="process" id="process" aria-labelledby="process-title">
          <div className="process-head">
            <h2 id="process-title">What happens after you write</h2>
            <p className="weeks"><span className="d">3 weeks</span>or less to your draft report</p>
          </div>
          <Progress className="track">
            <ol>{steps.map((s) => <li key={s.title}><Icon name={s.icon} /><div><h3>{s.title}</h3><p>{s.text}</p></div></li>)}</ol>
          </Progress>
        </section>

        <Progress as="section" className="close paper" id="why" labelledby="why-title">
          <h2 id="why-title" className="giant">We go through every space, inside and out.</h2>
          <div className="room">
            <div className="zoom">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={file("/drawings/floor.webp")} srcSet={`${file("/drawings/floor-s.webp")} 1000w, ${file("/drawings/floor.webp")} 2200w`} sizes="(max-width: 820px) 100vw, 80vw" alt="One office floor drawn from above. Carpet, desks and cabinets are solid blue; walls and columns are outlines." width={2200} height={1447} loading="lazy" />
              {notes.map((n) => <span key={n.n} className="pinpoint" data-side={n.side} data-key={n.key} style={{ left: `${n.x}%`, top: `${n.y}%` }} aria-hidden="true"><b>{n.n}</b><span className="note"><strong>{n.title}</strong>{n.years}</span></span>)}
            </div>
          </div>
          <ol className="legend">{notes.map((n) => <li key={n.n}><b>{n.n}</b><span>{n.title}</span><span><i className={n.key} />{n.years}</span></li>)}</ol>
          <div className="reasons">
            <div><h3>Engineers and accountants, on every study</h3><p>Not an estimate from a desk. Someone visits, measures and photographs the property.</p></div>
            <div><h3>If the IRS asks, we stand behind it</h3><p>Every study comes with full audit support, at no extra cost.</p></div>
            <div><h3>Your CPA stays in the loop</h3><p>They can review the draft with you before anything is final.</p></div>
          </div>
        </Progress>

        <section className="quote" id="clients" aria-labelledby="quote-title">
          <h2 id="quote-title" className="sr">What clients say about Madison SPECS</h2>
          <figure className="main"><blockquote className="d">“{main.text}”</blockquote><figcaption><b>{main.name}</b>{main.role}<br />{main.city}</figcaption></figure>
          <div className="more">{more.map((q) => <figure key={q.name}><blockquote className="d">“{q.text}”</blockquote><figcaption><b>{q.name}</b>{q.role}<br />{q.city}</figcaption></figure>)}</div>
          <p className="small">Clients of Madison SPECS, on working with the company.</p>
        </section>

        <section className="faq" id="faq" aria-labelledby="faq-title">
          <h2 id="faq-title">Questions investors ask first</h2>
          <dl>{faqs.map((f) => <div key={f.q}><dt className="d">{f.q}</dt><dd>{f.a}</dd></div>)}</dl>
        </section>

        <section className="ask paper" id="analysis" aria-labelledby="ask-title">
          <div className="ask-text">
            <h2 id="ask-title" className="giant">Start with a free analysis.</h2>
            <p className="lead">Tell me about the property. You&apos;ll get an estimate of what a study could give you, and a fixed price for doing it.</p>
            <p>Rather talk? {site.bookingUrl ? <><a className="lnk" href={site.bookingUrl}>Pick a time</a> or call </> : "Call me: "}<a className="lnk" href={`tel:${site.tel}`}>{site.phone}</a></p>
          </div>
          <LeadForm />
        </section>
      </main>
      <Footer />
    </>
  );
}
