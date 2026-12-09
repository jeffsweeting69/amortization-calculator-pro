import { describe, expect, it } from 'vitest';
import { calculatorTitle } from './pages';
import { LANDINGS } from './seo';

describe('page titles for saved scenarios', () => {
  it('every search landing page can save a scenario', () => {
    for (const l of Object.values(LANDINGS)) expect(calculatorTitle(l.path), l.path).toBeTruthy();
  });
});
