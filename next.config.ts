import { initOpenNextCloudflareForDev } from "@opennextjs/cloudflare";
import type { NextConfig } from "next";

// The site needs a server, because the panel keeps its texts in a database. It runs on Cloudflare (wrangler.jsonc).
const nextConfig: NextConfig = {
  poweredByHeader: false,
  devIndicators: false,
  turbopack: { root: __dirname },
  pageExtensions: ["tsx", "ts", "server.ts"],
  async headers() {
    return [{
      source: "/:path*",
      headers: [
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
