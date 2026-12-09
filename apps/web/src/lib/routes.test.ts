import { readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { ALL_ROUTES } from './routes';
import { TOPICS } from './learn';

function pages(dir: string, prefix = '/'): string[] {
  const out: string[] = [];
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) {
      if (name === '[slug]') out.push(...TOPICS.map((t) => `${prefix}${t.slug}/`));
      else out.push(...pages(full, `${prefix}${name}/`));
    } else if (name === 'page.tsx') out.push(prefix);
  }
  return out;
}

describe('route list', () => {
  it('lists every page in the app, and nothing else', () => {
    expect(ALL_ROUTES).toEqual(pages(join(__dirname, '../app')).sort());
  });
});
