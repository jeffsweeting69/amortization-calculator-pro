import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';

const LOAN = 'a=200000&dp=0&r=6&ty=30&tm=0&sd=2026-01-01&fp=2026-02-01';
const WITH_EXTRA = `${LOAN}&re=100*per-payment*2026-02-01**none*0`;

async function open(page: Page, path: string, query = LOAN) {
  await page.goto(`${path}?${query}`);
  await expect(page.getByTestId('regular-payment')).toHaveText('$1,199.10');
}

test.describe('extra payment calculator', () => {
  test('adds a recurring extra and shows the savings', async ({ page }) => {
    await open(page, '/extra-payment-calculator/');
    await expect(page.getByTestId('comparison')).toHaveCount(0);
    await page.getByRole('button', { name: 'Add recurring extra' }).click();
    await page.getByLabel('Extra amount').fill('100');
    // Matches the engine test and the Python reference: 360 payments become 295.
    await expect(page.getByTestId('interest-saved')).toHaveText('$49,138.85');
    await expect(page.getByTestId('payments-eliminated')).toHaveText('65');
    await expect(page.getByTestId('time-saved')).toHaveText('5 years 5 months');
    await expect(page).toHaveURL(/re=100\*per-payment/);
  });

  test('adds a lump sum and removes it again', async ({ page }) => {
    await open(page, '/extra-payment-calculator/');
    await page.getByRole('button', { name: 'Add lump sum' }).click();
    await page.getByLabel('Lump sum 1 date').fill('2030-01-01');
    await page.getByLabel('Lump sum 1 amount').fill('10000');
    await expect(page.getByTestId('comparison')).toBeVisible();
    await page.getByRole('button', { name: 'Remove', exact: true }).click();
    await expect(page.getByTestId('comparison')).toHaveCount(0);
  });

  test('accelerated biweekly pays half the monthly payment every two weeks', async ({ page }) => {
    await open(page, '/extra-payment-calculator/');
    await page.getByLabel(/Accelerated biweekly/).check();
    await expect(page.getByTestId('accelerated-payment')).toContainText('$599.55');
    await expect(page.getByTestId('comparison')).toBeVisible();
    await expect(page.getByTestId('time-saved')).toContainText(/years/);
  });

  test('shows an error on the extra payment field, not numbers', async ({ page }) => {
    await open(page, '/extra-payment-calculator/', WITH_EXTRA);
    await page.getByLabel('Extra amount').fill('abc');
    await expect(page.getByText('Extra payment must be a number').first()).toBeVisible();
    await expect(page.getByTestId('regular-payment')).toHaveCount(0);
  });

  test('draws comparison charts with data tables', async ({ page }) => {
    await open(page, '/extra-payment-calculator/', WITH_EXTRA);
    for (const id of [
      'balance',
      'principal-interest',
      'cumulative-interest',
      'breakdown',
      'interest-savings',
      'payoff-timeline',
    ])
      await expect(page.getByTestId(`chart-${id}`).locator('svg').first()).toBeVisible();
    const chart = page.getByTestId('chart-payoff-timeline');
    await chart.getByText('Show the data as a table').click();
    await expect(chart.getByRole('table')).toContainText('Aug 1, 2050');
  });

  test('keeps the loan when moving to another page', async ({ page }) => {
    await open(page, '/extra-payment-calculator/', WITH_EXTRA);
    await page
      .getByRole('navigation', { name: 'Use this loan in' })
      .getByRole('link', { name: 'Amortization schedule' })
      .click();
    await expect(page).toHaveURL(/amortization-schedule\/\?.*re=100/);
    await expect(page.getByTestId('regular-payment')).toHaveText('$1,199.10');
    await expect(page.getByText('Amortization schedule (295 payments)')).toBeVisible();
  });
});

test.describe('amortization schedule', () => {
  test('groups by year, filters, searches and sorts', async ({ page }) => {
    await open(page, '/amortization-schedule/');
    const table = page.getByTestId('schedule-table');
    const rows = table.locator('tbody tr:has(td)');
    await expect(rows).toHaveCount(360);

    await page.getByRole('button', { name: 'Collapse all' }).click();
    await expect(rows).toHaveCount(0);
    await page.getByRole('button', { name: /^2027/ }).click();
    await expect(rows).toHaveCount(12);
    await page.getByRole('button', { name: 'Expand all' }).click();

    await page.getByLabel('Year', { exact: true }).selectOption('2030');
    await expect(rows).toHaveCount(12);
    await page.getByLabel('Year', { exact: true }).selectOption('all');

    await page.getByLabel('Find a payment').fill('#120');
    await expect(rows).toHaveCount(1);
    await expect(rows.first()).toContainText('2036-01-01');
    await page.getByLabel('Find a payment').fill('');

    await page.getByRole('button', { name: /^Interest/ }).click();
    await page.getByRole('button', { name: /^Interest/ }).click();
    await expect(table.locator('th[aria-sort=descending]')).toContainText('Interest');
    await expect(rows.first()).toContainText('$1,000.00');
  });

  test('summarizes by year and by month', async ({ page }) => {
    await open(page, '/amortization-schedule/');
    await page.getByRole('button', { name: 'By year' }).click();
    const rows = page.getByTestId('summary-table').locator('tbody tr');
    await expect(rows).toHaveCount(31);
    await expect(rows.first()).toContainText('2026');
    await page.getByRole('button', { name: 'By month' }).click();
    await expect(rows).toHaveCount(360);
  });

  test('highlights extra payments and the final payment', async ({ page }) => {
    await open(page, '/amortization-schedule/', `${LOAN}&ls=2030-01-01*10000`);
    const rows = page.getByTestId('schedule-table').locator('tbody tr:has(td)');
    await expect(rows.filter({ hasText: '$10,000.00' })).toHaveClass(/bg-warning/);
    await expect(rows.last()).toHaveClass(/bg-secondary/);
  });

  test('print view shows every row and hides the controls', async ({ page }) => {
    await open(page, '/amortization-schedule/');
    await page.getByRole('button', { name: 'Collapse all' }).click();
    await page.evaluate(() => {
      window.print = () => document.body.setAttribute('data-printed', 'yes');
    });
    await page.getByRole('button', { name: 'Print schedule' }).click();
    await expect(page.locator('body')).toHaveAttribute('data-printed', 'yes');
    await page.emulateMedia({ media: 'print' });
    await expect(page.getByTestId('schedule-table').locator('tbody tr:has(td)')).toHaveCount(360);
    await expect(page.getByRole('button', { name: 'Expand all' })).toBeHidden();
  });
});

test.describe('reports', () => {
  test('downloads PDF, Excel and CSV built in the browser', async ({ page }) => {
    const external: string[] = [];
    page.on('request', (req) => {
      const url = new URL(req.url());
      if (!['127.0.0.1', 'localhost'].includes(url.hostname) && url.protocol.startsWith('http'))
        external.push(req.url());
    });
    await open(page, '/reports/', WITH_EXTRA);
    const files: Record<string, Buffer> = {};
    for (const f of ['pdf', 'xlsx', 'csv']) {
      const [download] = await Promise.all([
        page.waitForEvent('download'),
        page.getByTestId(`export-${f}`).click(),
      ]);
      expect(download.suggestedFilename()).toBe(`loan-amortization.${f}`);
      files[f] = readFileSync((await download.path())!);
    }
    expect(files.pdf!.subarray(0, 5).toString()).toBe('%PDF-');
    expect(files.xlsx!.subarray(0, 2).toString()).toBe('PK');
    const csv = files.csv!.toString('utf8');
    expect(csv).toContain('Modeled estimate, not lender data');
    expect(csv.trim().split('\r\n').length).toBe(295 + 5);
    expect(external).toEqual([]);
  });
});

test.describe('accessibility of new pages', () => {
  for (const path of ['/amortization-schedule/', '/extra-payment-calculator/', '/reports/']) {
    test(`${path} has no detectable violations`, async ({ page }) => {
      await open(page, path, WITH_EXTRA);
      await page.waitForTimeout(300);
      const results = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
        .analyze();
      expect(
        results.violations.map((v) => `${v.id}: ${v.nodes.length} node(s) ${v.nodes[0]?.target}`),
      ).toEqual([]);
    });
  }
});
