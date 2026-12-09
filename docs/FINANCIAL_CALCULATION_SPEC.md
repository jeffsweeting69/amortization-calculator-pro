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

US 30/360: D1 = 31 -> 30; D2 = 31 and D1 >= 30 -> 30; last day of February treated as 30 when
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
- Total of payments = sum of payments. Total loan cost = total of payments + fees paid at closing.
- Amount financed (Reg Z) = principal borrowed - fees paid at closing.
- Finance charge = total interest + all fees.

## APR (Regulation Z, Appendix J, actuarial method)

Unit-period = payment period. For each payment, whole unit-periods t and fraction f from the
start date are counted per Appendix J (b)(5): months measured back from the payment date, the
remainder in days / 30 (monthly), 30-day months / 15 (semimonthly), days / 30k (k-month
periods), days / 7 or 14 (weekly, biweekly), months / 12 or days / 365 (annual). Solve
amount financed = sum P_j / ((1 + f_j i)(1 + i)^t_j) for i by bisection; APR = i x unit-periods
per year, reported to 3 decimals. APR = 0 when payments do not exceed the amount financed.

## Invariants (checked on every result)

1. interest + principal + fees = total payment, and scheduled + additional = total.
2. beginning - principal = ending; ending carries to the next beginning.
3. Cumulative interest and principal equal the running sums.
4. The loan ends at exactly 0.00.
5. Sum of principal = opening balance + capitalized interest.
6. Additional principal never exceeds the balance plus interest due.
7. Final payment = beginning balance + interest + fees.
8. Every payment before the last equals the regular payment.
9. Every posted amount is a whole number of cents.
10. For full-term level loans without a balloon, the final payment differs from the regular
    payment by no more than two cents per period compounded at the loan's rate (the most
    rounding can accumulate).

## Not yet modeled (later phases)

Daily simple interest on actual payment dates, variable and adjustable rates, interest-only and
deferred periods beyond the grace period, negative-amortization caps, recasts, extra payments,
irregular custom schedules and per-period fees.
