# Competitive analysis

Status: launch review added (Phase 6, 2026-12-09); the Phase 1 framework follows it. The spec names Calculator.net, Bankrate, TransUnion,
NerdWallet, Omni Calculator, MortgageCalculator.org and the CFPB's educational tools. Their
functionality is research input only: no branding, wording, layouts or proprietary content is
copied.

A hands-on review of each tool is scheduled for Phase 6 (before launch), using the checklist
below. Until then this document records the product goals the spec sets against them and how
Phase 1 addresses each, without claims about any competitor's current features.

## What the spec asks us to match and exceed

| Benchmark in the spec                            | What it means for us                                     | Phase 1 status                                                                                      |
| ------------------------------------------------ | -------------------------------------------------------- | --------------------------------------------------------------------------------------------------- |
| Accessibility of Calculator.net                  | Calculator visible immediately, few clicks, plain inputs | Calculator is the home page; results update on every keystroke                                      |
| Educational value of NerdWallet                  | Explanations beside numbers, an education center         | Inline explanations and a methodology page; education center in Phase 5                             |
| Loan comparison of Bankrate                      | Side-by-side loans                                       | Phase 4 (up to four loans)                                                                          |
| Transparency encouraged by the CFPB              | Show methods and assumptions; APR vs note rate           | Every result lists its method, assumptions and 10 accuracy checks; APR per Regulation Z, Appendix J |
| Flexibility of specialized amortization software | Accrual methods, day counts, rounding, irregular dates   | 3 accrual methods, 4 day counts, 4 interest and 2 payment rounding rules, 7 frequencies             |

## Review checklist (Phase 6)

For each competitor, record with screenshots and the date reviewed:

1. Registration, email or paywall needed for any calculation, schedule or export?
2. Loan types and payment frequencies supported.
3. Interest methods, day counts and rounding disclosed or selectable?
4. APR computed, and is it distinguished from the note rate?
5. Full schedule shown without truncation; exports (PDF, Excel, CSV) and whether they are free.
6. Extra payments, comparison, refinance and what-if tools.
7. Mobile usability and accessibility (keyboard, screen reader, contrast).
8. Third-party trackers and lender referrals on calculator pages.
9. Accuracy spot checks against our golden cases.

## Our differentiators (by design)

- Everything free: no account, no email, no locked features, free exports.
- No loan data leaves the browser; no third-party requests.
- Results refuse to display if any accuracy check fails.
- Every number traceable to a disclosed method, tested against an independent reference.

## Where we stand at launch (Phase 6)

Pages fetched on 2026-12-09. These are page-level observations, not a hands-on test of every
input; the owner may want to repeat the checklist above by hand before launch.

| Tool                                   | What its amortization page shows                                                                                             | Where we go further                                                                                      |
| -------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| Calculator.net amortization calculator | Payment, schedule, graph and pie chart, optional extra payments, explanatory text, links to other calculators                | Interest methods and day counts, APR by Regulation Z, free PDF/Excel/CSV, comparison, refinance, tracker |
| Bankrate amortization calculator       | Payment and total cost from amount, rate, term and start date; extra payments; principal and interest only; educational text | All of the above plus taxes, insurance, PMI and escrow in the mortgage tools                             |
| NerdWallet                             | The amortization calculator URL we had returned "not found"; their calculators have moved                                    | Recheck by hand                                                                                          |
| CFPB tools                             | Education and disclosure focus, not a schedule calculator                                                                    | We link the method behind every number on the methodology page                                           |

Our position: everything free with no account, no third-party requests, every method disclosed,
results checked against an independent reference model, and full schedules and exports. Gaps
to consider after launch: lender rate data (we have none by design), and a social preview image.
