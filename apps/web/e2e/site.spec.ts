/**
 * Phase 6 site-wide checks on every public page: security policy, accessibility, mobile layout,
 * metadata, and privacy (no requests to other hosts).
 */
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { ALL_ROUTES } from '../src/lib/routes';

function watch(page: Page) {
  const problems: string[] = [];
  page.on('console', (m) => {
    if (m.type() === 'error' || /Content Security Policy/i.test(m.text()))
      problems.push(`${m.text()} ${m.location().url}`);
  });
  page.on('pageerror', (e) => problems.push(e.message));
  page.on('request', (r) => {
    const u = new URL(r.url());
    if (
      !['127.0.0.1', 'localhost'].includes(u.hostname) &&
      !['data:', 'blob:'].includes(u.protocol)
    )
      problems.push(`external request: ${r.url()}`);
  });
  return problems;
}

test.describe('every page', () => {
  for (const path of ALL_ROUTES) {
    test(`${path}: no errors or policy violations, accessible, fits the screen`, async ({
      page,
    }) => {
      const problems = watch(page);
      await page.goto(path);
      await page.waitForLoadState('networkidle');
      await expect(page.locator('h1')).toHaveCount(1);
      expect(await page.locator('html').getAttribute('lang')).toBe('en-US');
      const csp = await page
        .locator('meta[http-equiv="Content-Security-Policy"]')
        .getAttribute('content');
      expect(csp).toContain("default-src 'self'");
      const [scroll, client] = await page.evaluate(() => [
        document.documentElement.scrollWidth,
        document.documentElement.clientWidth,
      ]);
      expect(scroll).toBeLessThanOrEqual(client);
      const results = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
        .analyze();
      expect(
        results.violations.map((v) => `${v.id}: ${v.nodes.length} node(s) ${v.nodes[0]?.target}`),
      ).toEqual([]);
      expect(problems).toEqual([]);
    });
  }
});

test.describe('site metadata', () => {
  test.skip(({ isMobile }) => isMobile, 'same HTML on every device');
  test('every page has its own title and description', async ({ request }) => {
    const titles = new Map<string, string>();
    const descriptions = new Map<string, string>();
    for (const path of ALL_ROUTES) {
      const html = await (await request.get(path)).text();
      const title = html.match(/<title>([^<]+)<\/title>/)?.[1];
      const description = html.match(/<meta name="description" content="([^"]+)"/)?.[1];
      expect(title, path).toBeTruthy();
      expect(description, path).toBeTruthy();
      expect(description!.length, `${path} description length`).toBeLessThanOrEqual(170);
      expect(titles.get(title!), `${path} repeats the title of`).toBeUndefined();
      expect(descriptions.get(description!), `${path} repeats the description of`).toBeUndefined();
      titles.set(title!, path);
      descriptions.set(description!, path);
    }
  });

  test('the 8 search landing pages carry structured data and visible FAQs', async ({ page }) => {
    for (const path of [
      '/',
      '/loan-calculator/',
      '/mortgage-amortization-schedule/',
      '/auto-loan-calculator/',
      '/personal-loan-calculator/',
      '/extra-payment-calculator/',
      '/loan-comparison/',
      '/refinance-calculator/',
    ]) {
      await page.goto(path);
      const blocks = await page.locator('script[type="application/ld+json"]').allTextContents();
      const items = blocks.flatMap((b) => JSON.parse(b) as { '@type': string }[]);
      expect(items.map((i) => i['@type']), path).toEqual(['WebApplication', 'FAQPage']);
      const faq = items[1] as unknown as { mainEntity: { name: string }[] };
      for (const q of faq.mainEntity)
        await expect(page.getByText(q.name, { exact: true })).toBeAttached();
      await expect(page.getByTestId('landing-guide')).toBeVisible();
    }
  });

  test('robots.txt allows crawling', async ({ request }) => {
    expect(await (await request.get('/robots.txt')).text()).toMatch(/Allow: \//);
  });
});

test.describe('small screens and keyboard', () => {
  test.use({ viewport: { width: 320, height: 640 } });
  test.skip(({ isMobile }) => isMobile, 'runs once at 320 px');

  for (const path of ALL_ROUTES) {
    test(`${path} fits a 320 px screen`, async ({ page }) => {
      await page.goto(path);
      await page.waitForLoadState('networkidle');
      const [scroll, client] = await page.evaluate(() => [
        document.documentElement.scrollWidth,
        document.documentElement.clientWidth,
      ]);
      expect(scroll).toBeLessThanOrEqual(client);
    });
  }

  test('skip link and the menu work from the keyboard', async ({ page }) => {
    await page.goto('/loan-calculator/');
    await page.keyboard.press('Tab');
    const skip = page.getByRole('link', { name: 'Skip to content' });
    await expect(skip).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(page.locator('#main')).toBeFocused();
    const menu = page.getByRole('button', { name: 'Menu' });
    await menu.focus();
    await page.keyboard.press('Enter');
    await expect(menu).toHaveAttribute('aria-expanded', 'true');
    await expect(
      page
        .getByRole('navigation', { name: 'Primary' })
        .getByRole('link', { name: 'Education Center' }),
    ).toBeVisible();
  });
});

test('animations respect reduced motion', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/learn/what-is-amortization/');
  await page.getByRole('button', { name: 'Play' }).click();
  // With reduced motion the walk jumps in a few large steps instead of animating every payment.
  await expect(page.getByText(/Payment (6[01]|59) of 360/)).toBeVisible({ timeout: 3000 });
});
