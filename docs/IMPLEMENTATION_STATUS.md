# Implementation status

Last updated: 2026-12-09. Current phase: **1 complete, awaiting owner approval for Phase 2.**

## Phase 1: Foundation (complete)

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
- Per-period fees, extra payments and the interactive schedule table are Phase 2.
- No hosting or domain is set up yet; no Git remote exists.

### Recommended next phase

Phase 2, Amortization engine, after owner approval.
