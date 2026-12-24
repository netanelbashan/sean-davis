import { readFileSync } from "node:fs";
import { join } from "node:path";
import Link from "next/link";
import { site } from "@/lib/site";
import CtaBar from "./CtaBar";

const logo = readFileSync(join(process.cwd(), "public/logo.svg"), "utf8");
export const Logo = () => <span className="logo" role="img" aria-label="Madison SPECS" dangerouslySetInnerHTML={{ __html: logo }} />;

export function Header({ simple = false }: { simple?: boolean }) {
  return (
    <>
      <a className="skip" href="#main">Skip to the content</a>
      <header className="top">
        <Link className="brand" href="/" aria-label="Sean Davis, Madison SPECS, home"><Logo /><span className="who">Sean Davis<span className="at">Madison SPECS</span></span></Link>
        {!simple && <nav aria-label="Main"><Link href="#how">How it works</Link><Link href="#results">Results</Link><Link href="#sean">About Sean</Link><Link href="#faq">Questions</Link></nav>}
        <a className="tel" href={`tel:${site.tel}`}><span className="tel-long">{site.phone}</span><span className="tel-short">Call Sean</span></a>
        {!simple && <Link className="btn small-btn" href="#analysis">Free analysis</Link>}
      </header>
      {!simple && <CtaBar />}
    </>
  );
}

export function Footer() {
  const a = site.address;
  return (
    <footer>
      <div className="foot-top">
        <Logo />
        <address><b>{site.name}</b>{site.role}<br /><a className="lnk" href={`tel:${site.tel}`}>{site.phone}</a><br /><a className="lnk" href={`mailto:${site.email}`}>{site.email}</a></address>
        <p><b>Office</b>{a.street}<br />{a.city}, {a.state} {a.zip}</p>
        <div><b>More from Madison</b><ul><li><a className="lnk" href="https://www.madisonspecs.com/">Madison SPECS</a></li><li><a className="lnk" href="https://www.madisontitle.com/">Madison Title</a></li><li><a className="lnk" href="https://www.madison1031.com/">Madison 1031</a></li><li><a className="lnk" href="https://www.lprd.com/">LeaseProbe and Real Diligence</a></li></ul></div>
      </div>
      <div className="foot-end"><p>Results vary by property. Nothing on this site is tax, legal or accounting advice; talk to your own advisor before you act.</p><p>© {new Date().getFullYear()} {site.name}, {site.company} · <Link className="lnk" href="/privacy">Privacy</Link></p></div>
    </footer>
  );
}
