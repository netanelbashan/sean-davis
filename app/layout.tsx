import type { Metadata, Viewport } from "next";
import { Instrument_Sans, Syne } from "next/font/google";
import Analytics from "@/components/Analytics";
import { site } from "@/lib/site";
import "./tokens.css";
import "./globals.css";

const syne = Syne({ subsets: ["latin"], weight: "700", variable: "--font-syne", display: "swap" });
const text = Instrument_Sans({ subsets: ["latin"], variable: "--font-text", display: "swap" });

const title = "Sean Davis · Cost Segregation Studies by Engineers | Madison SPECS";
const description = "Parts of your building can be written off in 5 or 15 years instead of 39. Get a free feasibility analysis from Sean Davis at Madison SPECS.";

export const metadata: Metadata = {
  metadataBase: new URL(site.url || process.env.NEXT_PUBLIC_PREVIEW_ORIGIN || "http://localhost:3000"),
  title: { default: title, template: "%s | Sean Davis, Madison SPECS" },
  description,
  alternates: site.url ? { canonical: "./" } : undefined,
  robots: site.url ? undefined : { index: false, follow: false }, // no domain yet: keep the draft out of search
  openGraph: { title: "We break down your building. You bring down your tax bill.", description, url: "./", type: "website", locale: "en_US", siteName: "Sean Davis, Madison SPECS" },
  twitter: { card: "summary_large_image" },
  formatDetection: { telephone: false },
};
export const viewport: Viewport = { themeColor: "#F2F4FA" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return <html lang="en" className={`${syne.variable} ${text.variable}`} data-scroll-behavior="smooth"><body>{children}<Analytics /></body></html>;
}
