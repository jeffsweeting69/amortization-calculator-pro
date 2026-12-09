import { MORE_CALCULATORS, SPEC_CALCULATORS } from './calculators';
import { TOPICS } from './learn';
import { LANDING_PATHS } from './seo';

const OTHER = [
  '/calculators/',
  '/reports/',
  '/methodology/',
  '/scenarios/',
  '/tracker/',
  '/learn/',
  '/learn/glossary/',
  '/help/',
  '/privacy/',
  '/terms/',
];

/** Every public page, for the sitemap and the site-wide tests. */
export const ALL_ROUTES: string[] = [
  ...new Set([
    ...LANDING_PATHS,
    ...[...SPEC_CALCULATORS, ...MORE_CALCULATORS].flatMap((c) => (c.href ? [c.href] : [])),
    ...TOPICS.map((t) => `/learn/${t.slug}/`),
    ...OTHER,
  ]),
].sort();
