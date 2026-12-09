import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const root = resolve(__dirname, '../../../..');

/** Parses the Netlify/Cloudflare `_headers` file into path -> header map. */
function parseHeadersFile(text: string) {
  const out: Record<string, Record<string, string>> = {};
  let path = '';
  for (const line of text.split('\n')) {
    if (!line.trim() || line.startsWith('#')) continue;
    if (!line.startsWith(' ')) {
      path = line.trim();
      out[path] = {};
    } else {
      const i = line.indexOf(':');
      out[path]![line.slice(0, i).trim()] = line.slice(i + 1).trim();
    }
  }
  return out;
}

describe('hosting config', () => {
  // The Vercel project may use the repo root or apps/web as its root directory; each has a config.
  it.each([
    ['vercel.json', 'apps/web/out'],
    ['apps/web/vercel.json', 'out'],
  ])('%s sends the same security headers as public/_headers', (config, output) => {
    const file = parseHeadersFile(readFileSync(resolve(root, 'apps/web/public/_headers'), 'utf8'));
    const vercel = JSON.parse(readFileSync(resolve(root, config), 'utf8')) as {
      outputDirectory: string;
      headers: { source: string; headers: { key: string; value: string }[] }[];
    };
    const fromVercel = Object.fromEntries(
      vercel.headers.map((h) => [
        h.source.replace('(.*)', '*'),
        Object.fromEntries(h.headers.map((x) => [x.key, x.value])),
      ]),
    );
    expect(fromVercel['/*']).toEqual(file['/*']);
    expect(fromVercel['/_next/static/*']).toEqual(file['/_next/static/*']);
    expect(vercel.outputDirectory).toBe(output);
  });
});
