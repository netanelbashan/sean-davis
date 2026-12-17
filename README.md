# Sean Davis · Madison SPECS

One-page site. Next.js, no database, no cookies.

- `npm run dev` to work on it, `npm run build` then `npm start` to run it for real.
- **Things Sean may change** (phone, photo, studies, questions, quotes): `lib/site.ts`
- **Look and sizes**: `app/tokens.css` (copied from `../design-system/tokens.css`) and `app/globals.css`
- **The 3D building**: `lib/building.ts`. The scroll story that drives it: `components/Story.tsx`

## GitHub Pages (the preview)
`npm run build:pages -- sean-davis netanelbashan` writes a static copy to `out/`, which goes on the `gh-pages` branch. GitHub Pages has no server, so there the form is emailed through Web3Forms (`lib/send.ts`). Each inbox has its own key, created at web3forms.com with that email address: put Sean's in `formKey` in `lib/site.ts`. Until then the form tells visitors to call or email him. Open the page with `?test` to send a lead to the inbox of `testFormKey` instead. Search engines are told to stay out of the preview.

## Before going live
1. Copy `.env.example` to `.env.local` (or the host's settings) and fill it in. Without the two email values the form answers with an error and offers phone and email instead.
2. Put Sean's photo in `public/` and set `photo` in `lib/site.ts`.
3. Have Madison review `app/privacy/page.tsx`.
4. Set `NEXT_PUBLIC_SITE_URL`. Until then search engines are told to stay out.
