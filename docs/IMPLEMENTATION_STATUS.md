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

## Phase 3: Advanced loan calculations (complete, approved)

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

## Phase 4: Financial analysis (complete, approved)

### Completed features

- **Engine analysis modules**: net position and break-even, loan comparison metrics, refinance
  analysis with alternatives, housing costs with PMI removal and automatic termination, term
  for a payment, extra payment for a target date, affordability, and debt payoff (avalanche,
  snowball, minimums only). All of them run loans through `calculateLoan`, so every figure
  matches the single-loan calculator.
- **Five standalone tools**, each with a worked example and its state in the URL:
  - Loan Comparison (`/loan-comparison/`): up to 4 loans with price, down payment, rate, stated
    APR, term, frequency, fees, financed fees and structure (fixed, interest-only, balloon);
    affordability shown apart from cost of borrowing; balance chart; optional income.
  - Refinance (`/refinance-calculator/`): starts from the remaining balance and term; payment
    difference, costs, break-even, lifetime savings, cumulative savings chart, and alternatives
    (shorter and longer terms, rate half a point either way); cash out, points, financed costs.
  - Loan Term (`/loan-term-calculator/`), Affordability (`/affordability-calculator/`), Debt
    Payoff (`/debt-payoff-calculator/`).
- **Eight analyses on the shared loan workspace** (the loan follows the user between them):
  Mortgage Calculator with taxes, insurance, PMI, HOA and other costs; Down Payment (3.5% to 25%
  side by side); Loan Interest; Loan Balance; APR; Payment Frequency; Target Payoff; and the
  What-If Lab (`/what-if/`: the seven quick tests from the spec, blank scenarios, duplicate,
  clear and delete, up to 12 scenarios kept in the link).
- **All 20 library calculators are live**; the hub has no "coming" items, and Loan Comparison,
  Refinance and Mortgage Calculator are in the main navigation.
- **Export columns (Phase 3 gap)**: PDF, Excel and CSV now add Rate, Unpaid interest and Notes
  columns when the loan uses them, and the PDF lists when and why the payment changes.
- Methodology page explains comparison, refinance break-even, PMI, target payoff, debt payoff
  and affordability.

### Calculation methods added

See `docs/FINANCIAL_CALCULATION_SPEC.md`, "Phase 4 analysis".

### Tests executed and results (2026-12-09)

| Check                                                                                                        | Result         |
| ------------------------------------------------------------------------------------------------------------ | -------------- |
| Engine unit, golden, APR and property tests                                                                  | 161 / 161 pass |
| Analysis golden cases from the independent Python model (refinance, PMI, term, target, affordability, debts) | 16 / 16 match  |
| Loan golden schedules (one new case, see below)                                                              | 72 / 72 match  |
| Comparison reconciles with single-loan runs; avalanche interest <= snowball over 40 random debt sets         | Pass           |
| Report builders (3 new tests for the optional export columns)                                                | 14 / 14 pass   |
| Web unit tests (what-if scenarios, refinance join, URL round trips)                                          | 36 / 36 pass   |
| Playwright e2e, desktop and mobile: 58 scenarios incl. axe WCAG 2.2 AA and no sideways scroll on every page  | 116 / 116 pass |
| ESLint, TypeScript, production build (28 routes)                                                             | Pass           |

Spot checks: refinancing $280,000 with 27 years left at 7.25% ($1,971.74) into a 30-year loan at
6.25% ($1,724.01) with $5,000 of costs breaks even in 22 months and saves $13,204.81 over its
life; the comparison's first loan ($320,000 at 6.5%) shows $2,022.62, the same as the main
calculator; the example debts are paid off in 27 months with avalanche ($2,508.30 interest)
against $2,679.58 with snowball and 56 months with minimums only.

### Issues found and fixed during testing

- The Python reference truncated toward zero with `//`; it now rounds up, matching the engine.
- The engine and the reference used different rules for the term needed for a payment; both now
  require the last payment to be no larger than the others.
- On phones, screen-reader-only labels inside the comparison table pushed the page sideways; the
  scrollable table regions now contain them.
- CI's randomized test found a Phase 3 edge case: with daily simple interest, an extra payment
  could clear the balance while a few cents of unpaid interest were still owed. Extra money now
  pays interest still owed before principal, in the engine and the Python reference, with a new
  golden case (`p3-daily-simple-extra-pays-unpaid`).
- A daily-interest export test used a term too short to carry unpaid interest; it now uses 30
  years.

### Known limitations

- Escrow account analysis (shortage and surplus) and tax deductions are not modeled.
- PMI follows the federal Homeowners Protection Act defaults; lenders may cancel earlier.
- Comparison break-even is shown only when all loans have the same payment frequency.
- The debt payoff order is fixed at the start; it does not re-sort as balances change.
- The current loan in a refinance is monthly, with a fixed rate.

### Recommended next phase

Phase 5, Tracking and education, after approval.

## Phase 5: Tracking and education (complete, awaiting approval)

### Completed features

- **Payment tracker** (`/tracker/`): enter each payment's date, amount, principal, interest,
  fees, additional principal, notes and a lender-confirmed balance. Shows payments completed
  (and how many were due by today), payments remaining, estimated payoff date, principal paid
  down, interest paid (with the estimated part called out), the estimated balance against the
  projected schedule, and a balance chart with a full table. Lender-confirmed balances sit in
  their own panel and are never used to calculate the estimate. Helpers add the next scheduled
  payment or fill in scheduled payments up to today. Several loans can be tracked.
- **Saved scenarios** (`/scenarios/`): "Save this scenario" at the top of every calculator page
  (28 pages) stores the page and its inputs under a name. Open, rename, add notes, duplicate,
  delete (with confirmation), and compare two to four saved loans side by side using the same
  engine. "Track payments on this loan" starts a tracker from any loan calculator.
- **Local storage and backups**: IndexedDB in the browser, nothing uploaded. Download a backup
  file and import it on another browser or device; importing twice does not duplicate. One
  button deletes everything stored, after confirmation.
- **Education center** (`/learn/`): 12 guides covering every topic in spec section 16, each with
  an interactive example running on the calculation engine (including an animated walk through
  a loan that respects reduced-motion settings), links to the matching calculators, and a
  searchable glossary of 42 terms (`/learn/glossary/`).
- **Help and tutorials** (`/help/`): six short how-tos (calculate, share, save and compare,
  track, print and download, move data with a backup).
- Navigation: Education Center, Saved Scenarios, Payment Tracker and Help are now live; nothing
  is marked "soon".
- Methodology page explains the tracker's estimate and how stored data is kept.

### Calculation methods added

See `docs/FINANCIAL_CALCULATION_SPEC.md`, "Phase 5 payment tracker".

### Tests executed and results (2026-12-09)

| Check                                                                                                                       | Result         |
| --------------------------------------------------------------------------------------------------------------------------- | -------------- |
| Engine unit, golden, APR and property tests (8 new tracker tests)                                                           | 169 / 169 pass |
| Tracker reconciliation: entering the projected payments reproduces every projected balance (standard, 30/360, daily simple) | Pass           |
| Golden files regenerated from both Python models and compared                                                               | Identical      |
| Report builders                                                                                                             | 14 / 14 pass   |
| Web unit tests (6 new storage tests: save, list, reload, validation, backup round trip, newer-wins import)                  | 42 / 42 pass   |
| Playwright e2e, desktop and mobile: 76 scenarios incl. axe WCAG 2.2 AA and no sideways scroll on every new page             | 152 / 152 pass |
| ESLint, TypeScript, production build (44 pages)                                                                             | Pass           |

Exit check: "Lender-confirmed and modeled balances kept apart; data survives reload."

- Kept apart: a unit test shows the estimated balances are identical with and without a
  confirmed balance; the e2e test enters a confirmed $298,700.00 next to an estimated
  $298,681.98 and both are shown separately with the $18.02 difference.
- Survives reload: the e2e tests reload the tracker and the saved scenarios page and find the
  same payments, balances and scenarios; a backup file restores everything after storage is
  cleared.

Spot checks: three scheduled payments on $300,000 at 6.5% leave $299,181.98, exactly the
projected balance; adding $500 of principal to the third leaves $298,681.98. Comparing a saved
30-year loan at 6.5% and a 15-year loan at 5.75% shows $1,896.20 and $2,491.23, the same as the
loan calculator.

### Issues found and fixed during testing

- The year-by-year chart in a guide was hidden from screen readers while its chart area could
  still take keyboard focus (axe); it is now exposed, with a data table beside it.
- The variable-rate guide read the payment before the new rate took effect; it now reads the
  first payment at the new rate.
- The tracker's chart legend had no marker for lender-confirmed balances.

### Known limitations

- Saved data lives in one browser on one device by design (no accounts); use a backup file to
  move it. Clearing site data deletes it.
- The tracker edits the basic loan terms; other settings (interest method, frequency, rate
  changes) come from the calculator the tracker was started from.
- A payment that does not cover the interest reduces principal by a negative amount (the
  estimate grows), rather than carrying unpaid interest separately.
- Escrow (taxes and insurance in the payment) is not tracked; enter it as fees if it is part of
  the amount.

### Recommended next phase

Phase 6, Production readiness, after approval.
