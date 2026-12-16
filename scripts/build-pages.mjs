// Builds the static copy for GitHub Pages into ./out
// node scripts/build-pages.mjs <repo-name> <github-user>
import { spawnSync } from "node:child_process";
import { writeFileSync } from "node:fs";

const [repo, user] = process.argv.slice(2);
if (!repo || !user) { console.error("usage: npm run build:pages -- <repo-name> <github-user>"); process.exit(1); }
const run = spawnSync(process.execPath, ["node_modules/next/dist/bin/next", "build"], {
  stdio: "inherit", env: { ...process.env, PAGES_BASE: `/${repo}`, NEXT_PUBLIC_PREVIEW_ORIGIN: `https://${user}.github.io` },
});
if (run.status) process.exit(run.status);
writeFileSync("out/.nojekyll", ""); // without it GitHub hides the _next folder
console.log("ready: ./out");
