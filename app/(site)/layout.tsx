import PanelProvider from "@/panel/PanelProvider";
import type { Metadata, Viewport } from "next";
import { Instrument_Sans, Syne } from "next/font/google";
import Analytics from "@/components/Analytics";
import { site } from "@/lib/site";
import { siteContent } from "@/panel/lib/site";
import "./tokens.css";
import "./globals.css";

const syne = Syne({ subsets: ["latin"], weight: "700", variable: "--font-syne", display: "swap" });
const text = Instrument_Sans({ subsets: ["latin"], variable: "--font-text", display: "swap" });

export async function generateMetadata(): Promise<Metadata> {
  const c = await siteContent(), description = c["meta.home.description"];
  return {
  metadataBase: new URL(site.url || process.env.NEXT_PUBLIC_PREVIEW_ORIGIN || "http://localhost:3000"),
  title: { default: c["meta.home.title"], template: "%s | Sean Davis, Madison SPECS" },
  description,
  alternates: site.url ? { canonical: "./" } : undefined,
  robots: site.url ? undefined : { index: false, follow: false }, // no domain yet: keep the draft out of search
  openGraph: { title: `${c["hero.title"]} ${c["hero.second"]}`, description, url: "./", type: "website", locale: "en_US", siteName: "Sean Davis, Madison SPECS" },
  twitter: { card: "summary_large_image" },
  formatDetection: { telephone: false },
  };
}
export const viewport: Viewport = { themeColor: "#F2F4FA" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return <html lang="en" className={`${syne.variable} ${text.variable}`} data-scroll-behavior="smooth"><body>
        <PanelProvider>{children}<Analytics />
        </PanelProvider>
      </body></html>;
}
