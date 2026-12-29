import { initOpenNextCloudflareForDev } from "@opennextjs/cloudflare";
import type { NextConfig } from "next";

// The site needs a server, because the panel keeps its texts in a database. It runs on Cloudflare (wrangler.jsonc).
const nextConfig: NextConfig = {
  poweredByHeader: false,
  devIndicators: false,
  turbopack: { root: __dirname },
  pageExtensions: ["tsx", "ts", "server.ts"],
  async redirects() {
    return [
      { source: "/:path*", has: [{ type: "host", value: "www.sdcostseg.com" }], destination: "https://sdcostseg.com/:path*", permanent: true },
      // GitHub Pages used to do this for us
      { source: "/:path*", has: [{ type: "host", value: "sdcostseg.com" }, { type: "header", key: "x-forwarded-proto", value: "http" }], destination: "https://sdcostseg.com/:path*", permanent: true },
    ];
  },
  async headers() {
    return [{
      source: "/:path*",
      headers: [
        { key: "Strict-Transport-Security", value: "max-age=31556952" },
        { key: "X-Content-Type-Options", value: "nosniff" },
        { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        { key: "X-Frame-Options", value: "SAMEORIGIN" }, // the panel shows the pages in a frame
        { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
      ],
    }];
  },
};

export default nextConfig;

// בפיתוח המסד רץ במחשב, באותה צורה כמו בקלאודפלייר
initOpenNextCloudflareForDev();
