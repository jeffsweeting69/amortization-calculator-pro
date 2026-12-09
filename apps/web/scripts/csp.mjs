/**
 * Adds a Content Security Policy to every exported page, as a <meta> tag, so it works on any
 * static host. Next.js writes small inline bootstrap scripts; each one is allowed by its SHA-256
 * hash instead of 'unsafe-inline'. Headers that a <meta> tag cannot set (frame-ancestors and
 * friends) are in public/_headers for hosts that read it; see docs/LAUNCH_CHECKLIST.md.
 */
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const OUT = new URL('../out/', import.meta.url).pathname;

export function policy(hashes) {
  return [
    "default-src 'self'",
    `script-src 'self' ${hashes.map((h) => `'sha256-${h}'`).join(' ')}`.trim(),
    // Charts and layout set style attributes; no external styles are loaded.
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob:",
    "font-src 'self'",
    "connect-src 'self'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "worker-src 'self' blob:",
    'upgrade-insecure-requests',
  ].join('; ');
}

const INLINE = /<script(?![^>]*\bsrc=)([^>]*)>([\s\S]*?)<\/script>/g;

export function addCsp(html) {
  const hashes = new Set();
  for (const m of html.matchAll(INLINE)) {
    const attrs = m[1];
    if (/type="application\/(ld\+)?json"/.test(attrs)) continue; // data, never executed
    hashes.add(createHash('sha256').update(m[2], 'utf8').digest('base64'));
  }
  const meta = `<meta http-equiv="Content-Security-Policy" content="${policy([...hashes])}"/>`;
  const withoutOld = html.replace(/<meta http-equiv="Content-Security-Policy"[^>]*\/?>/g, '');
  return withoutOld.replace(/<head>/, `<head>${meta}`);
}

function walk(dir) {
  return readdirSync(dir).flatMap((name) => {
    const full = join(dir, name);
    return statSync(full).isDirectory() ? walk(full) : full.endsWith('.html') ? [full] : [];
  });
}

if (process.argv[1] && import.meta.url.endsWith(process.argv[1].split('/').pop())) {
  let n = 0;
  for (const file of walk(OUT)) {
    const html = readFileSync(file, 'utf8');
    if (!html.includes('<head>')) continue;
    writeFileSync(file, addCsp(html));
    n++;
  }
  console.log(`Content Security Policy added to ${n} pages`);
}
