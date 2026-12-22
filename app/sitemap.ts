import type { MetadataRoute } from "next";
import { noServer, site } from "@/lib/site";
export const dynamic = "force-static";
export default function sitemap(): MetadataRoute.Sitemap {
  return site.url ? [{ url: `${site.url}/` }, { url: `${site.url}/privacy${noServer ? "/" : ""}` }] : [];
}
