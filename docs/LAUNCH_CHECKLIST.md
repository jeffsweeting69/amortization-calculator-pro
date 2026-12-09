# Launch checklist

Status on 2026-12-09: live on Vercel at https://amortization-calculator-pro.vercel.app (deploys from
`main`). securityheaders.com grades it A+. No domain yet, so the sitemap is empty and pages carry no
canonical links. Nothing has been bought. The remaining items need an owner decision.

## Decisions for the owner

1. **Hosting: Vercel (decided 2026-12-09).** `vercel.json` at the repo root and `apps/web/vercel.json` (whichever folder the Vercel project uses as its root) set the build,
   the output folder (`apps/web/out`), trailing slashes and the same security headers as
   `apps/web/public/_headers` (a unit test keeps the two in step). Vercel adds HTTPS and serves
   `404.html`. Still to decide: the plan (Hobby is free and for non-commercial use; the site has
   no ads or revenue today, so check this if that changes).
2. **Domain.** Choose and buy one. Then build with
   `NEXT_PUBLIC_SITE_URL=https://your-domain pnpm --filter @acp/web build` so pages get canonical
   and social links, and the sitemap lists all 50 pages. Without it the sitemap is empty.
3. **Analytics: none, or a privacy-friendly one.** The site has no tracking today and the privacy
   page says so. Adding any analytics means updating the privacy page, the CSP
   (`connect-src`, `script-src`) and the e2e test that forbids outside requests.
4. **Contact or feedback channel.** There is none. Options: an email address on the privacy and
   methodology pages, or a GitHub issues link.
5. **Legal review.** A terms of use page now exists at `/terms/` (added 2026-12-09, linked in
   the footer). Have it, the privacy page and the "estimates, not financial advice" disclaimer
   reviewed by a lawyer. Decide whether the terms should name the owner, a governing-law state
   and a contact address; they currently do not.
6. **Search engines.** After launch, verify the domain in Google Search Console and Bing
   Webmaster Tools and submit `/sitemap.xml`.
7. **Social preview image.** Pages have titles and descriptions for sharing, but no preview
   image. Optional.

## Steps once decided (about an hour)

1. In Vercel, import the GitHub repository (root directory: the repo root, so `vercel.json`
   applies). Set the environment variable `NEXT_PUBLIC_SITE_URL` for Production once the domain
   is known. Every push to `main` then deploys, and other branches get preview URLs.
2. Add the domain in the Vercel project, point its DNS at Vercel and wait for HTTPS.
3. Check the live site: response headers (securityheaders.com), a few calculators, an export of
   each type, `/robots.txt` and `/sitemap.xml`.
4. Optionally run the e2e suite against the live site: `BASE_URL=https://your-domain pnpm e2e`. The checks that forbid outside requests will flag any analytics added in step 3 of the decisions.
5. Submit the sitemap to search engines.
