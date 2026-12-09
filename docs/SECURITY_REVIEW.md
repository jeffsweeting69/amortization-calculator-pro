# Security review

Reviewed 2026-12-09 for Phase 6. Scope: the static site in `apps/web/out`, the engine and report
packages, and the build and CI pipeline.

## Threat model

- The site is a static export: HTML, CSS, JavaScript and fonts. There is no server code, no
  database, no API, no login and no file upload to any server.
- All loan data stays in the browser: in the page URL (so a loan can be bookmarked or shared),
  and, only when the visitor saves something, in IndexedDB on that device.
- The site makes no third-party requests (no analytics, fonts, ads or CDNs). An end-to-end test
  fails if any page requests another origin.
- Main risks for a site like this: script injection through a crafted link or backup file,
  framing (clickjacking), a compromised dependency, and data left on a shared computer.

## Controls

| Risk                             | Control                                                                                                                                                                                                                                                                                                 | Evidence                                                                                                        |
| -------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------- |
| Script injection through the URL | Every URL value is parsed into typed form state, capped at 80 characters per field and limited in count (10 recurring extras, 240 lump sums); the engine validates all input with zod before calculating. React escapes all text. No `eval`, no `innerHTML` except JSON-LD                              | `lib/urlState.ts`, `lib/form.ts`, engine `validate` tests (rejection cases)                                     |
| Injection through JSON-LD        | Structured data is serialized with `<` escaped as `<`, so a value cannot close the script tag                                                                                                                                                                                                           | `components/seo/JsonLd.tsx`                                                                                     |
| Malicious backup file            | Files over 5 MB are refused; the file is parsed as JSON and validated with a zod schema (string length caps, at most 1,000 scenarios, 100 trackers, 1,200 payments each); invalid files change nothing                                                                                                  | `lib/storage.ts`, `storage.test.ts`                                                                             |
| Injected or third-party scripts  | Content Security Policy in a `<meta>` tag on every page: `default-src 'self'`, scripts only from the site plus SHA-256 hashes of the inline scripts Next.js emits (no `unsafe-inline` or `unsafe-eval` for scripts), `object-src 'none'`, `base-uri 'self'`, `form-action 'self'`, `connect-src 'self'` | `scripts/csp.mjs` runs after every build; e2e checks each of the 49 pages has the policy and logs no violations |
| Clickjacking                     | `frame-ancestors 'none'` and `X-Frame-Options: DENY`. A meta tag cannot set these, so they are in `public/_headers` for the host to send                                                                                                                                                                | `public/_headers` (must be applied by the host, see the launch checklist)                                       |
| Other headers                    | `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy` (camera, microphone, geolocation, payment and others off), `Cross-Origin-Opener-Policy: same-origin`, HSTS                                                                                  | `public/_headers`                                                                                               |
| Vulnerable dependencies          | `pnpm audit` (production and all dependencies): no known vulnerabilities on 2026-12-09. Lockfile committed; CI installs with `--frozen-lockfile`                                                                                                                                                        | Run `pnpm audit` before each release                                                                            |
| Data on shared computers         | Nothing is stored unless the visitor saves it. The saved-scenarios page has "Delete everything", and the privacy page explains how to clear site data                                                                                                                                                   | `/scenarios/`, `/privacy/`                                                                                      |

## Known limits

- `style-src` allows `'unsafe-inline'`, because the chart library sets inline styles. Styles
  cannot run script, so the risk is limited to page defacement through an injection that the
  script policy already blocks.
- The policy is in a meta tag, so it applies once the HTML is parsed. Sending the same policy as
  an HTTP header from the host is stronger; the header file includes `frame-ancestors` only, so
  that the hashes stay in one place. If the chosen host makes it easy, copy the full policy from
  any page's meta tag into the header after each build.
- Anyone with a shared link sees that loan's figures; links hold no names or account numbers
  unless a visitor types them into a scenario name.
- HSTS should only be served once HTTPS works on the final domain.
