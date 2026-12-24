import type { MetadataRoute } from "next";
import { site } from "@/lib/site";
export const dynamic = "force-static";
// /thanks says noindex itself. Blocking it here would keep search engines from reading that.
export default function robots(): MetadataRoute.Robots {
  return site.url ? { rules: { userAgent: "*", allow: "/", disallow: "/api/" }, sitemap: `${site.url}/sitemap.xml` } : { rules: { userAgent: "*", disallow: "/" } };
}
