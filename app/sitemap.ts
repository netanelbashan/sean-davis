import type { MetadataRoute } from "next";
import { site } from "@/lib/site";
import { panelUrls } from "@/panel/lib/sitemap";
export const dynamic = "force-dynamic"; // pages opened in the panel are added at once
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  return site.url ? [`${site.url}/`, `${site.url}/privacy`, ...(await panelUrls())].map((url) => ({ url })) : [];
}
