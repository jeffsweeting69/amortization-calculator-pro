# Launch checklist

Status on 2026-12-09: the site is built, tested and ready to host. Nothing has been deployed and
nothing has been bought. The items below need an owner decision before going live.

## Decisions for the owner

1. **Hosting.** Any static host works (for example Cloudflare Pages, Netlify, Vercel, GitHub
   Pages, or S3 with CloudFront). Needs: HTTPS, custom domain, and custom response headers so
   `apps/web/public/_headers` takes effect (Cloudflare Pages and Netlify read that file as is;
   others need the same headers in their own config). GitHub Pages cannot set headers, so it
   would lose the clickjacking protection.
2. **Domain.** Choose and buy one. Then build with
   `NEXT_PUBLIC_SITE_URL=https://your-domain pnpm --filter @acp/web build` so pages get canonical
   and social links, and the sitemap lists all 49 pages. Without it the sitemap is empty.
3. **Analytics: none, or a privacy-friendly one.** The site has no tracking today and the privacy
   page says so. Adding any analytics means updating the privacy page, the CSP
   (`connect-src`, `script-src`) and the e2e test that forbids outside requests.
4. **Contact or feedback channel.** There is none. Options: an email address on the privacy and
   methodology pages, or a GitHub issues link.
5. **Legal review.** Have the privacy page, the "estimates, not financial advice" disclaimer and
   the absence of terms of use reviewed. Decide whether a terms page is needed.
6. **Search engines.** After launch, verify the domain in Google Search Console and Bing
   Webmaster Tools and submit `/sitemap.xml`.
7. **Social preview image.** Pages have titles and descriptions for sharing, but no preview
   image. Optional.

## Steps once decided (about an hour)

1. Connect the GitHub repository to the host, build command
   `pnpm install --frozen-lockfile && pnpm --filter @acp/web build`, output `apps/web/out`,
   environment variable `NEXT_PUBLIC_SITE_URL`.
2. Point the domain's DNS at the host and wait for HTTPS.
3. Check the live site: response headers (securityheaders.com), a few calculators, an export of
   each type, `/robots.txt` and `/sitemap.xml`.
4. Optionally run the e2e suite against the live site: `BASE_URL=https://your-domain pnpm e2e`. The checks that forbid outside requests will flag any analytics added in step 3 of the decisions.
5. Submit the sitemap to search engines.
