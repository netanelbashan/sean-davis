# Sean Davis · Madison SPECS

One-page site with a management panel. Next.js; the texts are kept in a Cloudflare D1 database.

- `npm run dev` to work on it, `npm run build` then `npm start` to run it for real.
- **Things Sean may change** (texts, phone, photo, studies, questions, quotes): in the panel, `/admin`. The starting texts are in `panel/site/fields.ts` and `panel-seed.json`.
- **First time on a computer**: `npm run panel:db`, then `node scripts/panel-user.mjs <email> <name> --local`. The password is written to `panel-users.local.md`, which stays out of git.
- **After changing which texts are editable**: `node scripts/panel-check.mjs`
- **Look and sizes**: `app/(site)/tokens.css` (copied from `../design-system/tokens.css`) and `app/(site)/globals.css`
- **The 3D building**: `lib/building.ts`. The scroll story that drives it: `components/Story.tsx`

## Running on Cloudflare
The panel needs a server, so this version runs as the Cloudflare Worker `sean-davis`, with the D1 database `sean-davis-us`.

- **Upload a change in the code**: `npm run deploy`. A new file in `migrations/` first needs `npm run panel:db:live`. Texts changed in the panel need no upload.
- **How the domain is connected**: Worker routes on `sdcostseg.com/*` and `www.sdcostseg.com/*`. They work while the DNS record of `sdcostseg.com` is proxied (orange cloud).
- **Going back to the old site**: turn the proxy off (grey cloud) on the root CNAME record. It still points to GitHub Pages, `netanelbashan.github.io`.
- `npm run build:pages` works only on `main`: do not run it here.

## The old site (GitHub Pages, from `main`)
`npm run build:pages -- sdcostseg.com` writes the site to `out/`, which goes on the `gh-pages` branch. The domain is at Cloudflare: its DNS points to GitHub Pages. To build a preview that search engines cannot see, use `npm run build:pages -- <repo-name> <github-user>` instead. GitHub Pages has no server, so the form is emailed by a small Cloudflare Worker at `forms.sdcostseg.com` (`worker/`), which accepts leads only from https://sdcostseg.com. On a preview address the form offers a call or an email instead.

- Publish it with `npm run deploy:mail`, after `npx wrangler@4.177.0 login`.
- Sean's address must be a verified destination address in the Cloudflare account (Email Service > Email Routing > Destination addresses). Cloudflare emails him a link to click. Until then the form tells visitors to call or email him.
- Open the page with `?test` to send a lead to the test inbox instead. That address is the Worker secret `TEST_TO`, and it must be verified too.

## Before going live
1. Copy `.env.example` to `.env.local` (or the host's settings) and fill it in. Without the two email values the form answers with an error and offers phone and email instead.
2. Add Sean's photo in the panel.
3. Have Madison review `app/(site)/privacy/page.tsx`.
4. On another host, set `NEXT_PUBLIC_SITE_URL`. Without it search engines are told to stay out.

## Visit statistics

Google Analytics, measurement ID in `lib/site.ts` (`gaId`), code in `components/Analytics.tsx`. It counts only on the real domain. Events: `phone_click`, `email_click`, and `generate_lead` when a form is delivered. Never send form contents to it. If the tracking changes, update `app/(site)/privacy/page.tsx`.
