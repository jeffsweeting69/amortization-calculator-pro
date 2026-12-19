# Financial calculation specification

Version 0.1.0 (Phase 1). Every rule here is implemented in `packages/engine` and covered by tests.

## Inputs

| Field             | Meaning                                                               | Rules                                                |
| ----------------- | --------------------------------------------------------------------- | ---------------------------------------------------- |
| loanAmount        | Price or original amount                                              | > 0                                                  |
| downPayment       | Paid up front                                                         | < loanAmount                                         |
| annualRatePercent | Note (contract) rate                                                  | 0 to 100                                             |
| statedAprPercent  | APR the lender quoted                                                 | Optional; compared, never used in math               |
| termMonths        | Term                                                                  | 1 to 600                                             |
| startDate         | Consummation / funding date                                           | Valid date                                           |
| firstPaymentDate  | First due date                                                        | After start (or grace end), within 13 months of it   |
| frequency         | weekly, biweekly, semimonthly, monthly, quarterly, semiannual, annual | monthly-30-360 accrual needs a month-based frequency |
| originationFees   | Paid in cash at closing                                               | Less than the amount borrowed                        |
| closingCosts      | Third-party costs paid in cash at closing; not a finance charge       | Counted in total cost, never in APR                  |
| financedFees      | Added to the balance                                                  | >= 0                                                 |
| balloonAmount     | Due with the last payment                                             | Less than the balance                                |
| gracePeriodMonths | No payments; interest capitalized at the end                          | 0 to 120                                             |
| accrualMethod     | standard, monthly-30-360, actual-days                                 |                                                      |
| dayCount          | 30/360, actual/365, actual/360, actual/actual                         | Used by actual-days                                  |
| interestRounding  | half-up, half-even, up, down                                          | Applied to each period's interest                    |
| paymentRounding   | nearest, up                                                           | Applied to the level payment                         |

Number of payments n = round(termMonths x periodsPerYear / 12).

## Derived amounts

- Principal borrowed = loanAmount - downPayment.
- Opening balance = principal borrowed + financed fees.
- Capitalized interest (grace) = round(opening x rate x f), f = months/12 for the standard method,
  otherwise the method's fraction from start to grace end.
- Amortized balance P = opening balance + capitalized interest.

## Payment dates

- Month-based: the first payment's day of month each period; a first payment on the last day of a
  month stays on month-ends; short months clamp to their last day.
- Semimonthly: the first payment's day and the day 15 later (1st/16th, 15th/30th, 20th/5th).
- Weekly and biweekly: every 7 or 14 days.

## Interest per period

interest_k = round(B_{k-1} x rate x num_k / den_k, interestRounding), division performed last.

| Method         | num / den for period k                                             |
| -------------- | ------------------------------------------------------------------ |
| standard       | 1 / periodsPerYear (every period equal)                            |
| monthly-30-360 | US 30/360 days between due dates / 360                             |
| actual-days    | Day count between due dates (first period from start or grace end) |

30/360: a span of whole months on a monthly due-date series (Jan 31 -> Feb 28 -> Mar 31, Jan 29 ->
Feb 28 -> Mar 29) counts 30 days a month, so February is never a short period. Any other span
uses US 30/360: D1 = 31 -> 30; D2 = 31 and D1 >= 30 -> 30; last day of February treated as 30 when
paired with another last-of-February. Actual/Actual is ISDA: days in each calendar year divided
by that year's length.

## Level payment

With growth factors g_k = 1 + rate x num_k / den_k and balloon B, the unrounded payment A solves
R(A) = 0 where R(A) is the balance after n payments minus B. R is linear in A, so
A = (R(0)) / (R(0) - R(1)) exactly. For the standard method this equals
A = (P - B v^n) r / (1 - v^n), r = rate / periodsPerYear, v = 1 / (1 + r); A = (P - B) / n at 0%.
The payment is rounded to the cent (half-up, or up).

## Schedule

For k = 1..n: interest as above; if k = n or B_{k-1} + interest <= A, the payment is
B_{k-1} + interest (final payment, includes any balloon) and the schedule ends; otherwise the
payment is A. Principal = payment - interest (negative principal = negative amortization,
reported as a warning). B_k = B_{k-1} - principal.

## Totals

- Total interest = sum of row interest + capitalized interest.
- Total of payments = sum of payments. Total loan cost = total of payments + fees and closing costs paid at closing.
- Amount financed (Reg Z) = principal borrowed - fees paid at closing. Third-party closing costs (title, appraisal, recording) are not finance charges and stay out of the APR.
- Finance charge = total interest + all fees.

## APR (Regulation Z, Appendix J, actuarial method)

Unit-period = payment period. For each payment, whole unit-periods t and fraction f from the
start date are counted per Appendix J (b)(5): months measured back from the payment date, the
remainder in days / 30 (monthly), 30-day months / 15 (semimonthly), days / 30k (k-month
periods), days / 7 or 14 (weekly, biweekly), months / 12 or days / 365 (annual). Solve
amount financed = sum P_j / ((1 + f_j i)(1 + i)^t_j) for i by bisection; APR = i x unit-periods
per year, reported to 3 decimals. APR = 0 when payments do not exceed the amount financed.

Prepaid interest (standard method only): the schedule charges every period the same interest, so
the odd days from the start (or grace end) to one period before the first payment are charged at
closing: round(opening balance x rate x days / 365). It is a prepaid finance charge: amount
financed = principal - fees paid at closing - prepaid interest, and the finance charge includes it.
The form keeps the first payment one regular period after the start date when the start date or
frequency changes, unless the user set a first payment date of their own.

## Extra payments

Extra payments are principal only. They never change the required payment; the loan simply ends
sooner. The voluntary payment amounts are:

- **Recurring extras**: an amount with a frequency (with every scheduled payment, or weekly to
  annually on their own dates), a start date and an optional end date. An extra can rise once a
  year on each anniversary of its start, by a fixed amount or a compounding percentage (at most 100%), rounded
  to the cent. Up to 10 recurring extras.
- **One-time lump sums**: a date and an amount. Up to 240.
- **Payment override**: a regular payment larger than the required payment. It must be at least
  the required payment; the difference is principal.

How an extra is applied (the user chooses, to match the servicer):

| Rule                       | Effect                                                                                                                                                                     |
| -------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| With the scheduled payment | Added to the first scheduled payment on or after its date (default).                                                                                                       |
| Principal on its date      | Posted on its own date as a separate row. Standard and 30/360 methods lower interest from the next period; actual-days splits the period, so interest falls from that day. |
| Held until next payment    | Held by the servicer and applied at the first scheduled payment after its date.                                                                                            |

Any extra is capped at the balance still owed (after that period's interest and fees), and the
loan ends with that payment. Extras dated after payoff are ignored.

**Accelerated biweekly / weekly** (web app, monthly loans only): the monthly required payment is
divided by 2 or 4, rounded up to the cent, and paid every two weeks or every week with the same
term. This gives 26 half payments or 52 quarter payments a year, about one extra monthly payment.
It is modeled as a biweekly or weekly loan with a payment override and compared with the monthly
loan as written.

**Comparison**: the loan as written (no extras, required payment, its own frequency) against the
changed loan: payoff dates, number of scheduled payments, total interest and interest saved, time
saved in whole months and days between payoff dates, total loan cost and cost saved, and extra
principal paid. **APR is always computed on the loan as written**, because extra payments are
voluntary and Regulation Z discloses the contract.

## Invariants (checked on every result)

1. interest + principal + fees = total payment, and scheduled + additional = total.
2. beginning - principal = ending; ending carries to the next beginning.
3. Cumulative interest and principal equal the running sums.
4. The loan ends at exactly 0.00.
5. Sum of principal = opening balance + capitalized interest.
6. Additional principal never exceeds the balance plus interest due.
7. The final payment clears the balance: it equals beginning balance + interest + fees and ends at 0.00.
8. Every scheduled payment before the last equals the regular payment (separate extra-payment rows are excluded).
9. Every posted amount is a whole number of cents.
10. For full-term level loans without a balloon or extras, the final payment differs from the
    regular payment by no more than two cents per period compounded at the loan's rate (the most
    rounding can accumulate).
11. No payment is larger than the amount needed to pay the loan off.

## Phase 3 structures

The schedule builder is event-driven: a payment is recalculated only at a payment event
(rate change, interest-only start or end, deferment end, recast, yearly negative-amortization
adjustment, balance cap, or a payment step). A recalculation solves the level payment that
brings the balance to the target over the remaining amortization periods (0, or the balloon).

| Structure               | Rule                                                                                                                                                                                                                                                                                                                                                              |
| ----------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Daily simple interest   | interest_k = round(P x rate x days(last actual payment, this payment) / basis). Payment pays interest first; any shortfall is carried as unpaid interest (never capitalized, never earns interest). Extra payments and recast lump sums pay carried interest before principal. Individual payments can be moved to an actual date; later due dates do not move.   |
| Rate changes            | A change dated d applies from the first period starting on or after d. Standard and 30/360 use the rate at the period start; actual-day and daily methods split the period's interest at d. Payment is recalculated (default) or kept.                                                                                                                            |
| ARM                     | Change k takes effect on the due date of payment F + k x A (F fixed months, A adjustment months). Rate = round_step(index + margin, half-up), clamped to [prev - cap, prev + cap] (first or periodic cap), [floor, start + lifetime cap], and never below 0. Floor defaults to the margin. Monthly only.                                                          |
| Interest-only           | Payments 1..m (m = round(months x ppy / 12), at most n - 1) equal the interest; then the payment amortizes the balance over n - m periods.                                                                                                                                                                                                                        |
| Balloon (amortization)  | Payment solved over the amortization period; the last payment of the term pays the remaining balance.                                                                                                                                                                                                                                                             |
| Deferment / forbearance | No payments for the pause; later due dates shift by its length. A deferment row capitalizes the accrued interest (or waives it), then the payment is recalculated over the remaining periods.                                                                                                                                                                     |
| Payment steps           | From payment p, the scheduled payment is the amount given. The final payment clears what is left (warning when it is large).                                                                                                                                                                                                                                      |
| Negative amortization   | Payment starts at the given amount. Unpaid interest is added to principal. Checked in order each period: balance above cap% of the opening balance -> full payment; recast every R months -> full payment; each 12 months -> max(P x (1 - cap), min(full, P x (1 + cap))): the payment moves toward the full payment by at most the cap either way. Monthly only. |
| Recast                  | Lump sum applied with the scheduled payment on or after its date; the fee is recorded in fees; the payment is recalculated over the remaining term.                                                                                                                                                                                                               |

Combination rules are enforced by validation (for example: ARMs and negative amortization are
monthly only, negative amortization excludes daily interest, interest-only, steps and recasts;
daily interest cannot use 30/360; moved payment dates require daily interest).

Added invariants: payments change only at events, interest-only payments equal the interest,
unpaid interest reconciles, and every rate stays within its caps. Invariant 10 (final payment
close to regular) does not apply to schedules with these structures.

Reference: 31 Phase 3 golden cases (ids `p3-*`) from the independent Python model, every row to
the cent, plus a randomized property test over all structures.

## Phase 4 analysis

Every analysis runs loans through `calculateLoan`, so its figures are the single-loan figures.

| Analysis           | Rule                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| ------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Net position       | position_k = cash paid at closing + payments 1..k + balance after k - cash received. Extra-payment rows fold into the next scheduled payment.                                                                                                                                                                                                                                                                                                                                                                                                              |
| Break-even         | First k where the challenger's position <= the baseline's; null if never. Lifetime savings = difference of the final positions.                                                                                                                                                                                                                                                                                                                                                                                                                            |
| Loan comparison    | Up to 4 loans. Payment, cash at closing, total interest, total fees, total cost, five-year cost (upfront + 60 payments + balance after 60 - amount financed), balance after five years, APR, payoff date, savings against the most expensive, break-even against loan 1 (only when all loans share a frequency).                                                                                                                                                                                                                                           |
| Refinance          | Current loan = remaining balance over remaining months at the current rate (or the payment given). New amount = balance + cash out + other financed (+ fees, closing costs and points when financed). Origination fees and points are finance charges; closing costs are not (cash: engine closingCosts; financed: part of the amount financed), so they stay out of the APR. Financed points = (base + fixed) / (1 - p) x p, so points are p of the whole new loan. Alternatives: shorter term (180 / 120 / term - 60), 360 months, and the rate +/- 0.5. |
| Housing costs      | Tax (percent of value or dollars a year) / 12, insurance / 12, HOA, other. PMI = loan x rate / 12 while LTV > 80%; removable on request at the first payment with actual balance <= 80% of value; ends automatically at min(first payment where the original scheduled balance <= 78%, midpoint). Total PMI = monthly x min(automatic end, n).                                                                                                                                                                                                             |
| Term for a payment | n = ceil(-ln(1 - P i / A) / ln(1 + i)); the loan is run with that payment and n goes up by one if the final payment would exceed it.                                                                                                                                                                                                                                                                                                                                                                                                                       |
| Target payoff      | Binary search on whole cents for a recurring per-payment extra whose payoff is on or before the date.                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| Affordability      | Budget = min(front% x income, back% x income - debts). Housing cost is linear in price; three candidates (with PMI, without PMI, exactly 80% LTV) are solved, the price floored to $100 and stepped down until the cost fits.                                                                                                                                                                                                                                                                                                                              |
| Debt payoff        | Monthly: interest = round-half-up(balance x rate / 1200); pay all minimums; the rest of the budget goes to debts in a fixed order. Avalanche: rate desc, then balance asc. Snowball: balance asc, then rate desc. Paid-off minimums roll forward.                                                                                                                                                                                                                                                                                                          |
| What-if lab        | Each scenario copies the loan and changes extras, rate, term, frequency, or refinances after N years (old rows up to the refinance date joined to a new loan).                                                                                                                                                                                                                                                                                                                                                                                             |

Reference: 16 analysis golden cases from `reference/analysis_model.py` (refinance, housing and PMI,
term, target payoff, affordability, debts), plus property tests (comparison reconciles with
single-loan runs; avalanche interest <= snowball over 40 random debt sets).

## Phase 5 payment tracker

Inputs: the loan (any `calculateLoan` input) and the payments made, each with date and amount,
and optionally principal, interest, fees, additional principal, notes and a lender-confirmed
balance. Payments are applied in date order (ties keep entry order).

| Item                     | Rule                                                                                                                                                                                                              |
| ------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Interest (not entered)   | round(balance x rate on that date x accrualFraction(previous payment date or start date, payment date)), using the loan's interest rounding. The rate is read from the projected schedule, so rate changes apply. |
| Principal (not entered)  | amount - interest - fees (includes any additional principal).                                                                                                                                                     |
| Principal (entered)      | principal + additional principal; a warning when principal + interest + fees + additional differs from the amount.                                                                                                |
| Estimated balance        | opening balance - principal of each payment; principal is capped at the balance.                                                                                                                                  |
| Projected balance        | balanceOnDate(projected schedule, payment date). Difference = estimated - projected (negative is ahead).                                                                                                          |
| Lender-confirmed balance | Shown as entered; confirmed - estimated is reported. Never used in the estimate.                                                                                                                                  |
| Payments remaining       | Run the estimated balance forward at the regular payment on the projected due dates and rates; the last due date clears what is left (with a note if it would exceed the payment by more than $1).                |
| Payments due by today    | Scheduled rows dated on or before the as-of date.                                                                                                                                                                 |

Check: entering the projected schedule's own payments (amount only) reproduces every projected
balance to the cent for the standard, 30/360 and daily simple methods (unit test).

## Not yet modeled (later phases)

Escrow account analysis (shortage and surplus), tax deductions, and lender-specific PMI
cancellation rules beyond the federal Homeowners Protection Act defaults.
