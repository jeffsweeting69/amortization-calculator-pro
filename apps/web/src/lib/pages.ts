import { MORE_CALCULATORS, SPEC_CALCULATORS } from './calculators';

/** Pages whose state is a single loan in the shared form (so they can be compared and tracked). */
const STANDALONE = new Set([
  '/loan-comparison/',
  '/refinance-calculator/',
  '/loan-term-calculator/',
  '/affordability-calculator/',
  '/debt-payoff-calculator/',
]);

const TITLES = new Map<string, string>([
  ['/', 'Loan Calculator'],
  ['/reports/', 'Reports & Downloads'],
]);
for (const c of [...SPEC_CALCULATORS, ...MORE_CALCULATORS])
  if (c.href && !TITLES.has(c.href)) TITLES.set(c.href, c.name);
// Search landing pages that are not in the catalogue (kept here so every page avoids loading their text).
for (const [path, title] of [
  ['/mortgage-amortization-schedule/', 'Mortgage amortization schedule'],
  ['/auto-loan-calculator/', 'Auto loan amortization calculator'],
  ['/personal-loan-calculator/', 'Personal loan calculator'],
] as const)
  if (!TITLES.has(path)) TITLES.set(path, title);

/** Calculator pages a scenario can be saved from, with their display names. */
export function calculatorTitle(path: string): string | null {
  return TITLES.get(path) ?? null;
}

/** True when the page's address holds one loan in the shared calculator format. */
export function isLoanWorkspace(path: string): boolean {
  return TITLES.has(path) && !STANDALONE.has(path);
}

export function normalizePath(path: string): string {
  return path.endsWith('/') ? path : `${path}/`;
}
