import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

const EXAMPLE = '/?a=200000&dp=0&r=6&ty=30&tm=0&sd=2026-01-01&fp=2026-02-01';

/** Opens the example loan and waits until the page has restored it from the URL. */
async function openExample(page: Page) {
  await page.goto(EXAMPLE);
  await expect(page.getByTestId('regular-payment')).toHaveText('$1,199.10');
}

async function fill(page: Page, label: string | RegExp, value: string) {
  const input = page.getByLabel(label, { exact: typeof label === 'string' });
  await input.fill(value);
}

test('home page shows the calculator with no sign-up', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toContainText(
    'loan and amortization calculator',
  );
  await expect(page.getByTestId('regular-payment')).toBeVisible();
  await expect(page.getByText(/sign in|log in|register|subscribe/i)).toHaveCount(0);
});

test('calculates a known mortgage from a shared link', async ({ page }) => {
  await openExample(page);
  await expect(page.getByTestId('regular-payment')).toHaveText('$1,199.10');
  await expect(page.getByTestId('sticky-payment')).toHaveText('$1,199.10');
  await expect(page.getByTestId('first-interest')).toHaveText('$1,000.00');
  await expect(page.getByTestId('first-principal')).toHaveText('$199.10');
  await expect(page.getByTestId('payoff-date')).toHaveText('Jan 1, 2056');
  await expect(page.getByTestId('accuracy-summary')).toHaveText(
    /(\d+) of \1 accuracy checks passed/,
  );
});

test('recalculates instantly when inputs change and keeps the loan in the URL', async ({
  page,
}) => {
  await openExample(page);
  await fill(page, 'Interest rate (note rate)', '5');
  await fill(page, 'Loan amount or price', '100000');
  await expect(page.getByTestId('regular-payment')).toHaveText('$536.82');
  await expect(page).toHaveURL(/a=100000/);
  await page.reload();
  await expect(page.getByTestId('regular-payment')).toHaveText('$536.82');
});

test('shows field errors instead of numbers for invalid input', async ({ page }) => {
  await openExample(page);
  await fill(page, 'Down payment', '250000');
  await expect(
    page.getByText('Down payment must be less than the loan amount').first(),
  ).toBeVisible();
  await expect(page.getByTestId('regular-payment')).toHaveCount(0);
  await fill(page, 'Down payment', '0');
  await expect(page.getByTestId('regular-payment')).toHaveText('$1,199.10');
});

test('computed APR rises above the note rate with closing fees', async ({ page }) => {
  await openExample(page);
  await fill(page, 'Fees paid at closing', '4000');
  const apr = page.getByText('Computed APR').locator('..').locator('dd').first();
  await expect(apr).toHaveText(/6\.1\d\d%/);
});

test('full schedule lists every payment', async ({ page }) => {
  await openExample(page);
  await page.getByText('Amortization schedule (360 payments)').click();
  const rows = page.getByTestId('schedule-table').locator('tbody tr:has(td)');
  await expect(rows).toHaveCount(360);
  await expect(rows.last()).toContainText('$0.00');
});

test('makes no requests to other hosts', async ({ page }) => {
  const external: string[] = [];
  page.on('request', (req) => {
    const url = new URL(req.url());
    if (!['127.0.0.1', 'localhost'].includes(url.hostname) && url.protocol.startsWith('http'))
      external.push(req.url());
  });
  await openExample(page);
  await fill(page, 'Loan amount or price', '250000');
  await expect(page.getByTestId('regular-payment')).toBeVisible();
  expect(external).toEqual([]);
});

test('has no detectable accessibility violations (WCAG 2.2 AA)', async ({ page }) => {
  await openExample(page);
  await expect(page.getByTestId('regular-payment')).toBeVisible();
  const results = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .analyze();
  expect(results.violations.map((v) => `${v.id}: ${v.nodes.length} node(s)`)).toEqual([]);
});

test('methodology page explains the methods', async ({ page }) => {
  await page.goto('/methodology/');
  await expect(page.getByRole('heading', { name: 'How we calculate' })).toBeVisible();
  await expect(page.getByText('Regulation Z, Appendix J').first()).toBeVisible();
});

test('charts update when the loan changes', async ({ page }) => {
  await openExample(page);
  const chart = page.getByTestId('chart-balance');
  await expect(chart.locator('svg').first()).toBeVisible();
  await chart.getByText('Show the data as a table').click();
  const table = chart.getByRole('table');
  await expect(table).toContainText('2056');
  await fill(page, 'Years', '15');
  await expect(page.getByTestId('regular-payment')).not.toHaveText('$1,199.10');
  await expect(table).toContainText('2041');
  await expect(table).not.toContainText('2056');
});

test('a shared link never shows the default loan in the address bar while loading', async ({
  page,
}) => {
  await page.addInitScript(() => {
    const w = window as unknown as { __urls: string[] };
    w.__urls = [];
    const original = history.replaceState.bind(history);
    history.replaceState = (data, unused, url) => {
      if (url) w.__urls.push(String(url));
      return original(data, unused, url);
    };
  });
  await openExample(page);
  const urls = await page.evaluate(() => (window as unknown as { __urls: string[] }).__urls);
  expect(urls.length).toBeGreaterThan(0);
  for (const url of urls) expect(url).toContain('a=200000');
});
