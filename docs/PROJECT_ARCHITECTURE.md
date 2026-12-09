# Project architecture

Amortization Calculator Pro is a static, browser-only web app. All financial math lives in one
pure TypeScript package that every screen, export and test shares. The host serves files only;
no loan data ever leaves the user's device.

Owner decisions (2026-12-09): US loans only (USD, Regulation Z APR), no user accounts, no ads.

## Layout

```text
packages/engine/        @acp/engine: all financial calculations (no UI, storage or network)
  src/money.ts          Decimal (34 significant digits), rounding to the cent
  src/dates.ts          ISO dates in UTC, month arithmetic with end-of-month anchors
  src/daycount.ts       30/360, Actual/365, Actual/360, Actual/Actual (as exact num/den)
  src/frequency.ts      weekly ... annual; payment-date generation
  src/extras.ts         expands recurring and one-time extra payments into dated events
  src/validation.ts     Zod schema: the only way input enters the engine
  src/timeline.ts       due dates with deferments shifting later payments
  src/rates.ts          rate changes, ARM adjustments with caps, rounding steps
  src/schedule.ts       accrual, payment solver, schedule builder, final-payment adjustment
  src/apr.ts            Regulation Z Appendix J actuarial APR
  src/invariants.ts     reconciliation checks run on every schedule
  src/calculate.ts      calculateLoan(): validate -> schedule -> totals -> APR -> checks;
                        compareResults() for original vs changed loans
  src/netPosition.ts    net position over time, break-even, cumulative savings
  src/compareLoans.ts   side-by-side metrics for up to 4 loans
  src/refinance.ts      analyzeRefinance(): current loan vs new loan and alternatives
  src/housing.ts        taxes, insurance, PMI (removal and automatic end), HOA
  src/solvers.ts        term for a payment, extra for a target date, affordability
  src/debts.ts          avalanche, snowball and minimums-only debt payoff
  src/tracker.ts        actual payments vs projected; confirmed balances kept apart
  test/                 golden, APR, unit and property tests
packages/reports/       @acp/reports: PDF (pdf-lib), Excel (own XLSX writer on fflate), CSV
reference/              independent Python reference model and its golden output
apps/web/               Next.js static site (App Router, output: 'export')
  src/app/              routes: /, /loan-calculator/, /amortization-schedule/,
                        /extra-payment-calculator/, /reports/, /methodology/, /calculators/,
                        and seven advanced calculators (variable rate, interest-only, balloon,
                        recast, negative amortization, daily interest, custom payments),
                        eight workspace analyses (mortgage, down payment, interest, balance,
                        APR, payment frequency, target payoff, /what-if/), and five standalone
                        tools (/loan-comparison/, /refinance-calculator/, /loan-term-calculator/,
                        /affordability-calculator/, /debt-payoff-calculator/),
                        /scenarios/, /tracker/, /learn/ (12 guides and /learn/glossary/), /help/
  src/components/       layout/, calculator/ (form, results, shared workspace),
                        extras/ (editor, comparison), advanced/ (structure editors, scenario
                        and payment-change tables), analysis/ (housing, what-if lab and other
                        workspace panels), tools/ (comparison, refinance, planners),
                        saved/ (save bar, saved scenarios), tracker/, learn/ (demos, glossary),
                        schedule/, charts/ (Recharts), reports/
  src/lib/              form and URL state, scenario (original vs changed), advanced
                        comparisons and examples, calculator catalogue, schedule
                        summaries, chart data, formatting, navigation
  e2e/                  Playwright tests (desktop + mobile, accessibility, privacy)
docs/                   the five planning documents
```

## Data flow

Form text -> `computeScenario` -> `calculateLoan` (Zod validation -> `buildSchedule` ->
`checkInvariants` -> APR) -> `LoanResult` (money as fixed 2-decimal strings) -> result panels.
When there are extra payments or an accelerated schedule, `computeScenario` also calculates the
loan as written and compares the two with `compareResults`.

The form, including extra payments, is mirrored into the page URL with `history.replaceState`,
so a calculation can be bookmarked or shared with no account and no server. The four calculator
pages share one workspace component and pass the query string between them, so the loan follows
the user. Lists are packed into short parameters (`re` for recurring extras, `ls` for lump sums;
items split by `_`, fields by `*`, characters URLs leave unescaped).

Charts and the report code load on demand (`next/dynamic` and `import('@acp/reports')`), so the
first view only carries the calculator. Downloads are built in the browser and saved with a Blob
URL; nothing is uploaded.

A result whose invariants fail is never displayed as numbers; the UI shows an error naming the
failed checks.

## Browser storage (Phase 5)

Saved scenarios and payment trackers live in IndexedDB (`lib/storage.ts`, database
`amortization-calculator-pro`, stores `scenarios` and `trackers`). A scenario is the page path
plus its query string, so reopening it is just navigating there. Every record is validated with
Zod when read and written. A backup is a JSON file (`format`, `version: 1`, both lists) that the
user downloads and imports; an import adds new items and replaces an existing one only when the
file's copy is newer. Nothing is sent over the network. Accounts and cross-device sync stay out
of scope by owner decision; the backup file covers moving data.

## Production layer (Phase 6)

- **Routes.** `lib/routes.ts` lists all 49 pages; a unit test checks it against the `app`
  folder, and the e2e site checks, sitemap and launch checks all read it.
- **Metadata.** `lib/site.ts` builds each page's title, description, canonical link and social
  tags (`pageMetadata`). Canonical and social URLs, and the sitemap, appear only when
  `NEXT_PUBLIC_SITE_URL` is set at build time, so no placeholder domain ships.
- **SEO landing pages.** `lib/seo.ts` holds the copy for the 8 landing pages (intro, guide
  sections, FAQs, related links, an example loan). `components/seo/Landing.tsx` wraps each
  calculator with that copy and emits WebApplication and FAQPage structured data.
- **Security.** `scripts/csp.mjs` runs after `next build` and adds a Content Security Policy
  meta tag with hashes of each page's inline scripts. `public/_headers` holds the headers a
  meta tag cannot set. See [SECURITY_REVIEW.md](SECURITY_REVIEW.md).
- **Lazy charts.** Recharts loads on demand through `components/charts/lazy.tsx`, and the save
  bar imports storage only when used, which keeps text pages near 180 KB of JavaScript.

## Key decisions

| Decision                                                                        | Reason                                                                                      |
| ------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------- |
| Engine is a separate package with lint rules banning React, Next, DOM and fetch | Keeps math testable and reusable; enforces "no calculation logic in components"             |
| decimal.js, money as strings at the boundary                                    | Exact cents; safe to put in URLs, workers and exports later                                 |
| Interest computed as balance x rate x num / den, dividing last                  | Exact half-cent ties round the same way every time                                          |
| Level payment solved exactly from the period growth factors                     | One solver for every accrual method; equals the closed-form annuity for the standard method |
| APR iteration in double precision                                               | It solves a rate, not a money amount; accurate to 1e-12 and reproduces Appendix J           |
| Static export, no backend                                                       | Free hosting, nothing to breach, matches the privacy requirement                            |
| Self-hosted fonts (@fontsource)                                                 | No third-party font requests                                                                |
| Next.js telemetry disabled in scripts                                           | No data sent by the build tooling either                                                    |
| Own minimal XLSX writer (fflate) instead of ExcelJS                             | About 6 KB instead of about 1 MB; deterministic bytes; numbers and dates stay real cells    |
| Chart palette from the validated dataviz reference (blue, orange, gray dashed)  | Passes colorblind separation checks; orange's low contrast is covered by data tables        |

## Deviations from the plan document

- **No Web Worker yet.** The heaviest Phase 2 case measured (30-year weekly loan with a weekly
  extra, a lump sum and actual-days interest: 1,350 rows plus its comparison and APR) takes about
  84 ms, and runs behind `useDeferredValue`. A worker is worth adding if Phase 3 methods push this
  past about 150 ms.
- **No React Hook Form or Zustand.** Phase 4 scenarios did not need shared state after all: each
  standalone tool keeps its own state in the URL through a small `useUrlState` hook, and what-if
  scenarios are a packed URL parameter (`wi`) beside the workspace loan. This keeps every result
  shareable with no account or storage.
- **No TanStack Table.** The schedule needs grouping, filtering, search and sorting over at most a
  few thousand rows; a small typed helper (`lib/schedule.ts`, unit tested) does this with no
  dependency.
- **No ExcelJS.** Replaced by the small XLSX writer in `@acp/reports` (see above).

## Quality gates

`pnpm check` runs lint, type check, unit tests and the production build. `pnpm e2e` runs the
Playwright suite against the static export. On a machine whose Chromium was not installed by this
project's Playwright, set `PLAYWRIGHT_EXECUTABLE` to the browser binary. CI runs both on every push
(`.github/workflows/ci.yml`).
