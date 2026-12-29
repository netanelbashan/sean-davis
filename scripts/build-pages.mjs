// Builds the static copy for GitHub Pages into ./out
// node scripts/build-pages.mjs <domain>                    the real site, on its own domain, open to search engines
// node scripts/build-pages.mjs <repo-name> <github-user>   a preview at user.github.io/repo-name, hidden from them
import { spawnSync } from "node:child_process";
import { existsSync, writeFileSync } from "node:fs";

if (existsSync("panel")) { console.error("This version has a panel and needs a server, so it cannot go to GitHub Pages. Switch to main to build the live site."); process.exit(1); }

const [target, user] = process.argv.slice(2);
if (!target || (!user && !target.includes("."))) { console.error("usage: npm run build:pages -- <domain>  or  -- <repo-name> <github-user>"); process.exit(1); }
const env = user
  ? { PAGES_BASE: `/${target}`, NEXT_PUBLIC_PREVIEW_ORIGIN: `https://${user}.github.io`, NEXT_PUBLIC_SITE_URL: "" }
  : { PAGES_BASE: "", NEXT_PUBLIC_SITE_URL: `https://${target}` };
const run = spawnSync(process.execPath, ["node_modules/next/dist/bin/next", "build"], { stdio: "inherit", env: { ...process.env, PAGES: "1", ...env } });
if (run.status) process.exit(run.status);
writeFileSync("out/.nojekyll", ""); // without it GitHub hides the _next folder
if (!user) writeFileSync("out/CNAME", target); // tells GitHub which domain this is
console.log("ready: ./out");
