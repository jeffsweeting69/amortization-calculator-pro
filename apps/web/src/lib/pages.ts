import { MORE_CALCULATORS, SPEC_CALCULATORS } from './calculators';
import { LANDINGS } from './seo';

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
for (const l of Object.values(LANDINGS))
  if (!TITLES.has(l.path)) TITLES.set(l.path, l.h1.charAt(0).toUpperCase() + l.h1.slice(1));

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
