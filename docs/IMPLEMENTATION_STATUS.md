# Implementation status

Last updated: 2026-12-09. Current phase: **1 complete, awaiting owner approval for Phase 2.**

## Phase 1: Foundation (complete, approved)

### Completed features

- pnpm monorepo, strict TypeScript, ESLint (engine barred from UI, DOM and network code), Prettier, GitHub Actions CI.
- Calculation engine `@acp/engine`:
  - Decimal money (34 digits); half-up, half-even, up and down rounding to the cent.
  - Dates in UTC with end-of-month anchoring; 7 payment frequencies.
  - Day counts 30/360 (US), Actual/365, Actual/360, Actual/Actual (ISDA), as exact fractions.
  - Accrual methods: standard fixed-rate, monthly 30/360, actual days.
  - Exact level-payment solver (all methods), balloon, grace period with capitalized interest, financed and closing fees, final-payment adjustment, early payoff when the rounded payment overpays, negative-amortization warning.
  - APR by Regulation Z, Appendix J actuarial method; amount financed and finance charge.
  - 10 invariant checks on every schedule; failing results are never displayed as numbers.
  - Methodology record (method, day count, rounding, assumptions, warnings) on every result.
- Web app (Next.js static export):
  - Design tokens and fonts from the spec; header with all primary navigation (unbuilt items marked "Soon", not linked); footer with secondary navigation and disclosures.
  - Universal loan calculator on `/` and `/loan-calculator/`: every spec input and output, instant recalculation, field-level validation, note rate vs computed vs quoted APR, first-payment breakdown, remaining-balance lookup, methodology and accuracy checks, full untruncated schedule with all 12 spec columns.
  - Loan saved in the page URL (bookmark or share, no account).
  - Sticky payment bar on small screens.
  - `/methodology/` page disclosing every formula and rule.

### Calculation methods implemented

Standard fixed-rate amortization (A), monthly interest accrual (C), actual-days accrual (D), balloon payment (G, final-payment balloon), grace period (part of I), irregular first periods (part of M). Remaining methods are scheduled in Phases 2 and 3.

### Tests executed and results (2026-12-09)

| Suite                                                                                                                 | Result                                  |
| --------------------------------------------------------------------------------------------------------------------- | --------------------------------------- |
| Engine golden cases: 26 schedules from the independent Python model, every row to the cent                            | Pass                                    |
| Published payments (200k 6% 30y = 1,199.10; 100k 5% 30y = 536.82; and 2 more)                                         | Pass                                    |
| Regulation Z Appendix J (c)(1) examples (i) to (v)                                                                    | Pass (9.69, 11.82, 10.34, 8.97, 14.96%) |
| Unit tests: money, dates, day counts, validation (14 rejection cases), results                                        | Pass                                    |
| Property tests: 400 generated loans per run (5,000 in a stress run), all invariants; determinism; input never mutated | Pass                                    |
| Web unit tests (form mapping, URL round trip)                                                                         | Pass                                    |
| Playwright e2e, desktop and mobile Chrome: 9 scenarios incl. axe WCAG 2.2 AA and no third-party requests              | 18 / 18 pass                            |
| ESLint, TypeScript (engine and web), production build                                                                 | Pass                                    |

### Known limitations

- Typing in the form before the page finishes loading (well under a second) can be overwritten when the page restores the loan from the URL.
- Static HTML shows the example loan until JavaScript loads; a shared link's own numbers appear right after.
- Standard method ignores odd days before the first period (disclosed on every result); use the 30/360 or actual-days method for loans that charge them.
- Per-period fees are not modeled yet (Phase 3).
- No hosting or domain is set up yet.

### Recommended next phase

Phase 2, Amortization engine (approved 2026-12-09; see below).

## Phase 2: Amortization engine (complete, approved)

### Completed features

- **Extra payments in the engine**: recurring extras (with every payment, or weekly to annually),
  start and end dates, yearly increases by amount or compounding percentage; one-time lump sums;
  a larger regular payment (payment override). Three application rules: with the scheduled
  payment, to principal on its date (separate row; actual-days splits the period), or held until
  the next payment. Extras are capped at the balance and end the loan early.
- **Original vs changed comparison**: payoff dates, payments, interest saved, time saved, loan cost.
  APR is always computed on the loan as written.
- **Extra Payment Calculator** (`/extra-payment-calculator/`): recurring and lump-sum editors,
  application rule, accelerated biweekly and weekly payments, comparison panel, explainer on
  accelerated payments vs extra principal.
- **Interactive amortization schedule** (`/amortization-schedule/`, also on every calculator
  page): every row rendered, collapsible years, year filter, search by number, date or amount,
  sort by any column, totals by year or by month, shading for extra payments and the final
  payment, print view that prints the whole schedule alone.
- **Charts** (Recharts): balance over time (original vs changed), principal and interest by year,
  cumulative interest, where payments go, interest savings and payoff timeline. Each has a hover
  card (date, principal, interest, balance, cumulative interest), keyboard navigation, and a data
  table.
- **Reports** (`/reports/`, plus download buttons on every calculator page): PDF report, Excel
  workbook (Summary, Amortization, Extra Payments, Scenario Comparison, Assumptions) and CSV
  schedule. Built in the browser, loaded on demand, nothing uploaded. Every file states the method
  and that figures are modeled estimates. CSV neutralizes text that could run as a formula.
- Extra payments are kept in the URL, and links between the four calculator pages carry the loan.
- Navigation: Amortization Schedule, Extra Payment Calculator and Reports & Downloads are live.

### Calculation methods added

Extra-payment rules and accelerated schedules are specified in
`docs/FINANCIAL_CALCULATION_SPEC.md` ("Extra payments"), with invariants 7, 8 and 11 extended for them.

### Tests executed and results (2026-12-09)

| Check                                                                                                        | Result         |
| ------------------------------------------------------------------------------------------------------------ | -------------- |
| Engine unit, golden, APR and property tests                                                                  | 103 / 103 pass |
| Golden schedules from the independent Python model (40 cases, every row to the cent; 14 with extra payments) | 40 / 40 match  |
| Golden file regenerated from the Python model and compared                                                   | Identical      |
| Stress run: 3,000 random loans with extras through all 11 invariants                                         | 0 failures     |
| Report builders (CSV totals and escaping, workbook sheets and sums, PDF pages, reproducible bytes)           | 11 / 11 pass   |
| Exports opened with independent tools (openpyxl for the workbook, pdftotext for the PDF)                     | Totals match   |
| Web unit tests (URL state, scenarios, accelerated payments, schedule summaries, chart data)                  | 19 / 19 pass   |
| Playwright e2e, desktop and mobile: 23 scenarios incl. downloads, print, axe WCAG 2.2 AA on all new pages    | 46 / 46 pass   |
| ESLint, TypeScript, production build                                                                         | Pass           |

Reference figure used across tests: $200,000 at 6% for 30 years ($1,199.10 a month) with $100 a
month extra ends after 295 payments instead of 360 and saves $49,138.85 in interest, 5 years 5
months sooner.

### Issues found and fixed during testing

- On phones, the wide schedule table stretched the page to 1,021 px; the layout now holds the
  screen width (caught by the mobile e2e run).
- Charts were hidden from screen readers while still keyboard-focusable (axe); they are now
  exposed, with the data table as the text alternative.
- Shared links escaped the list separator; separators changed to characters URLs keep as-is.

### Known limitations

- Accelerated strategies apply to monthly loans only (the page explains this for other frequencies).
- Charts summarize by month; the schedule and data tables have every payment.
- The PDF uses the standard Helvetica font, so names with characters outside Western European
  text are simplified in the PDF (the workbook and CSV keep them).
- No Web Worker: the heaviest case measured takes about 84 ms (see the architecture doc).

### Recommended next phase

Phase 3, Advanced loan calculations, after approval.

## Phase 3: Advanced loan calculations (complete, awaiting approval)

### Completed features

- **Engine structures**: daily simple interest on actual payment dates (early and late
  payments, unpaid interest carried), rate changes on chosen dates (recalculate or keep the
  payment), ARMs (fixed period, adjustment interval, index path, margin, first / periodic /
  lifetime caps, floor, rounding step), interest-only periods, balloon loans set by an
  amortization period, deferment and forbearance (interest capitalized or forgiven, later due
  dates shifted), custom payment steps, negative amortization (payment cap, balance cap, recast
  resets), and recasts with fees. Every structure goes through validation with clear combination
  rules, and every result names its method and assumptions.
- **Seven calculators**, each opening with a worked example and a side-by-side comparison of
  separately checked engine runs:
  - Variable Rate and ARM (`/variable-rate-calculator/`): rate never changes, your path, worst
    case the caps allow, and an optional fixed-rate alternative.
  - Interest-Only (`/interest-only-calculator/`), Balloon (`/balloon-payment-calculator/`),
    Mortgage Recast (`/mortgage-recast-calculator/`: no lump sum, prepay without recast, recast).
  - Negative Amortization (`/negative-amortization-calculator/`), Daily Simple Interest
    (`/daily-interest-calculator/`), Deferment and Custom Payments (`/custom-payment-calculator/`).
- **Results**: payment changes table (when and why), ARM adjustments table (index, index + margin,
  allowed range, new rate), payment and rate over time as two separate charts with data tables,
  schedule columns for rate, unpaid interest and notes (shown only when used), and deferment rows.
- **Advanced Calculators hub** (`/calculators/`): all 20 calculators in spec section 12, with
  links that carry the current loan; the 11 that need Phase 4 work are marked "Coming in phase 4".
  Navigation link is live.
- The structures live in the URL like everything else. Pages without an editor for a structure
  still apply it and say so, with a link to the calculator that edits it.
- Methodology page explains each structure.

### Calculation methods added

See `docs/FINANCIAL_CALCULATION_SPEC.md`, "Phase 3 structures", including the new invariants.

### Tests executed and results (2026-12-09)

| Check                                                                                                           | Result         |
| --------------------------------------------------------------------------------------------------------------- | -------------- |
| Engine unit, golden, APR and property tests                                                                     | 135 / 135 pass |
| Golden schedules from the independent Python model (71 cases, 31 new Phase 3 cases, every row to the cent)      | 71 / 71 match  |
| Python model: rewritten general runner reproduces all 40 Phase 2 cases exactly                                  | Identical      |
| Golden file regenerated from the Python model and compared                                                      | Identical      |
| Randomized stress run: 3,000 generated Phase 3 loans (2,495 valid inputs) through all invariants                | 0 failures     |
| Report builders                                                                                                 | 11 / 11 pass   |
| Web unit tests (URL round trip for every structure, each calculator's example and comparisons, error mapping)   | 32 / 32 pass   |
| Playwright e2e, desktop and mobile: 39 scenarios incl. axe WCAG 2.2 AA and no sideways scroll on every new page | 78 / 78 pass   |
| ESLint, TypeScript, production build                                                                            | Pass           |

Spot checks: $500,000 at 6.5% with 10 years interest-only pays $2,708.33, then $3,727.87; the
example 5/1 ARM (5.75% start, 2/1/5 caps) reaches its 10.75% lifetime cap in the worst case;
paying the first payment 19 days late on a $500,000 daily-interest loan costs $14.35 more interest.

### Issues found and fixed during testing

- Wide comparison tables on phones were not keyboard-scrollable (axe); they are now focusable
  regions.
- The negative amortization example's starting payment covered the interest, so the balance did
  not grow; the example now starts below the interest.
- Payment chart axis labels rounded to the same "$2k"; they now show whole dollars.

### Known limitations

- ARMs and negative amortization are monthly only; daily interest cannot be combined with
  deferments.
- Future rates are inputs, not forecasts; the worst case assumes every adjustment hits its cap.
- PDF, Excel and CSV exports include every row and the method, but do not yet have rate,
  unpaid-interest and notes columns.
- 11 of the 20 library calculators are Phase 4 work and are marked as coming.

### Recommended next phase

Phase 4, Financial analysis, after approval.
