import type { NextConfig } from "next";

// Two ways to build:
// - normal: a Node host (Vercel and similar). The form is emailed by app/api/lead/route.server.ts.
// - static: `npm run build:pages`, for GitHub Pages. There is no server, so files ending in .server.ts are left out
//   and the form is sent through our mail sender at Cloudflare (worker/).
const base = process.env.PAGES_BASE ?? "";
const isStatic = process.env.PAGES === "1";

const nextConfig: NextConfig = {
  poweredByHeader: false,
  devIndicators: false,
  turbopack: { root: __dirname },
  pageExtensions: isStatic ? ["tsx", "ts"] : ["tsx", "ts", "server.ts"],
  env: { NEXT_PUBLIC_BASE: base, NEXT_PUBLIC_STATIC: isStatic ? "1" : "" },
  ...(isStatic
    ? { output: "export" as const, basePath: base, trailingSlash: true, distDir: "out" }
    : {
        async headers() {
          return [{
            source: "/:path*",
            headers: [
              { key: "X-Content-Type-Options", value: "nosniff" },
              { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
              { key: "X-Frame-Options", value: "SAMEORIGIN" },
              { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
            ],
          }];
        },
      }),
};

export default nextConfig;
