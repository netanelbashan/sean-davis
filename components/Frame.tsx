"use client";
// In the browser too, because the panel's page builder draws them there. Texts and phone come from the panel.
import Link from "next/link";
import { site } from "@/lib/site";
import { E, useMenu } from "@/panel/edit/Content";
import CtaBar from "./CtaBar";
import { useContact } from "./useContact";

export const Logo = () => <span className="logo" role="img" aria-label="Madison SPECS"><svg viewBox="0 0 190.50 43.10" fill="currentColor" aria-hidden="true"><use href="/logo.svg#m" /></svg></span>;

export function Header({ simple = false }: { simple?: boolean }) {
  const { tel } = useContact(), more = useMenu(); // more: new kinds of pages opened in the panel
  return (
    <>
      <a className="skip" href="#main">Skip to the content</a>
      <header className="top">
        <Link className="brand" href="/" aria-label="Sean Davis, Madison SPECS, home"><Logo /><span className="who">Sean Davis<span className="at">Madison SPECS</span></span></Link>
        {!simple && <nav aria-label="Main"><Link href="#how">How it works</Link><Link href="#results">Results</Link><Link href="#sean">About Sean</Link><Link href="#faq">Questions</Link>{more.map((m) => <Link key={m.href} href={m.href}>{m.name}</Link>)}</nav>}
        {simple && more.length > 0 && <nav aria-label="Main">{more.map((m) => <Link key={m.href} href={m.href}>{m.name}</Link>)}</nav>}
        <a className="tel" href={`tel:${tel}`}><span className="tel-long"><E k="c:contact.phone" /></span><span className="tel-short">Call Sean</span></a>
        {!simple && <Link className="btn small-btn" href="#analysis"><E k="c:cta.short" /></Link>}
      </header>
      {!simple && <CtaBar />}
    </>
  );
}

export function Footer() {
  const { tel, email } = useContact();
  return (
    <footer>
      <div className="foot-top">
        <Logo />
        <address><b>{site.name}</b><E k="c:contact.role" /><br /><a className="lnk" href={`tel:${tel}`}><E k="c:contact.phone" /></a><br /><a className="lnk" href={`mailto:${email}`}><E k="c:contact.email" /></a></address>
        <p><b>Office</b><E k="c:contact.street" /><br /><E k="c:contact.city" />, <E k="c:contact.state" /> <E k="c:contact.zip" /></p>
        <div><b>More from Madison</b><ul><li><a className="lnk" href="https://www.madisonspecs.com/">Madison SPECS</a></li><li><a className="lnk" href="https://www.madisontitle.com/">Madison Title</a></li><li><a className="lnk" href="https://www.madison1031.com/">Madison 1031</a></li><li><a className="lnk" href="https://www.lprd.com/">LeaseProbe and Real Diligence</a></li></ul></div>
      </div>
      <div className="foot-end"><p>Results vary by property. Nothing on this site is tax, legal or accounting advice; talk to your own advisor before you act.</p><p>© {new Date().getFullYear()} {site.name}, {site.company} · <Link className="lnk" href="/privacy">Privacy</Link><br />Website by <a className="lnk" href="https://bashandigital.com/">Bashan Digital</a></p></div>
    </footer>
  );
}
