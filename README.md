# Sean Davis · Madison SPECS

One-page site. Next.js, no database, no cookies.

- `npm run dev` to work on it, `npm run build` then `npm start` to run it for real.
- **Things Sean may change** (phone, photo, studies, questions, quotes): `lib/site.ts`
- **Look and sizes**: `app/tokens.css` (copied from `../design-system/tokens.css`) and `app/globals.css`
- **The 3D building**: `lib/building.ts`. The scroll story that drives it: `components/Story.tsx`

## The live site: https://sdcostseg.com (GitHub Pages)
`npm run build:pages -- sdcostseg.com` writes the site to `out/`, which goes on the `gh-pages` branch. The domain is at Cloudflare: its DNS points to GitHub Pages. To build a preview that search engines cannot see, use `npm run build:pages -- <repo-name> <github-user>` instead. GitHub Pages has no server, so the form is emailed by a small Cloudflare Worker at `forms.sdcostseg.com` (`worker/`), which accepts leads only from https://sdcostseg.com. On a preview address the form offers a call or an email instead.

- Publish it with `npm run deploy:mail`, after `npx wrangler login`.
- Sean's address must be a verified destination address in the Cloudflare account (Email Service > Email Routing > Destination addresses). Cloudflare emails him a link to click. Until then the form tells visitors to call or email him.
- Open the page with `?test` to send a lead to the test inbox instead. That address is the Worker secret `TEST_TO`, and it must be verified too.

## Before going live
1. Copy `.env.example` to `.env.local` (or the host's settings) and fill it in. Without the two email values the form answers with an error and offers phone and email instead.
2. Put Sean's photo in `public/` and set `photo` in `lib/site.ts`.
3. Have Madison review `app/privacy/page.tsx`.
4. On another host, set `NEXT_PUBLIC_SITE_URL`. Without it search engines are told to stay out.

## Visit statistics

Google Analytics, measurement ID in `lib/site.ts` (`gaId`), code in `components/Analytics.tsx`. It counts only on the real domain. Events: `phone_click`, `email_click`, and `generate_lead` when a form is delivered. Never send form contents to it. If the tracking changes, update `app/privacy/page.tsx`.
