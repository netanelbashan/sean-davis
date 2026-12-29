import type { Metadata } from "next";
import Link from "next/link";
import { Footer, Header } from "@/components/Frame";
import { Arrow } from "@/components/icons";

export const metadata: Metadata = { title: "Page not found" };

export default function NotFound() {
  return (
    <>
      <Header simple />
      <main id="main" className="plain paper"><h1 className="giant">This page isn&apos;t in the plans.</h1><p className="lead">The address may be old or mistyped.</p><Link className="btn" href="/">Go to the home page<Arrow /></Link></main>
      <Footer />
    </>
  );
}
