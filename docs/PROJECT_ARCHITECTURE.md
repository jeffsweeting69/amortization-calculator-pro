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
  src/validation.ts     Zod schema: the only way input enters the engine
  src/schedule.ts       accrual, payment solver, schedule builder, final-payment adjustment
  src/apr.ts            Regulation Z Appendix J actuarial APR
  src/invariants.ts     reconciliation checks run on every schedule
  src/calculate.ts      calculateLoan(): validate -> schedule -> totals -> APR -> checks
  test/                 golden, APR, unit and property tests
reference/              independent Python reference model and its golden output
apps/web/               Next.js static site (App Router, output: 'export')
  src/app/              routes: /, /loan-calculator/, /methodology/
  src/components/       layout/ (header, footer), calculator/ (form, results)
  src/lib/              form state, URL state, formatting, navigation
  e2e/                  Playwright tests (desktop + mobile, accessibility, privacy)
docs/                   the five planning documents
```

## Data flow

Form text -> `toEngineInput` -> `calculateLoan` (Zod validation -> `buildSchedule` ->
`checkInvariants` -> APR) -> `LoanResult` (money as fixed 2-decimal strings) -> result panels.
The form is mirrored into the page URL with `history.replaceState`, so a calculation can be
bookmarked or shared with no account and no server.

A result whose invariants fail is never displayed as numbers; the UI shows an error naming the
failed checks.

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

## Deviations from the plan document

- **No Web Worker yet.** A 30-year weekly schedule (1,560 rows) calculates in a few milliseconds, so
  Phase 1 calls the engine directly behind `useDeferredValue`. The worker arrives in Phase 2 with the
  interactive schedule table, if profiling shows it is needed.
- **No React Hook Form or Zustand yet.** One form and one loan fit in plain React state. They will be
  added when scenarios (Phase 4) need shared state.
- **Recharts, TanStack Table, pdf-lib and ExcelJS** are Phase 2 dependencies and are not installed yet.

## Quality gates

`pnpm check` runs lint, type check, unit tests and the production build. `pnpm e2e` runs the
Playwright suite against the static export. CI runs both on every push
(`.github/workflows/ci.yml`).
