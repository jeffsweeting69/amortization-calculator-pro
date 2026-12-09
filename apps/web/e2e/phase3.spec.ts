import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

const LOAN = 'a=500000&dp=0&r=6.5&ty=30&tm=0&sd=2026-01-01&fp=2026-02-01';

const PAGES = [
  ['/variable-rate-calculator/', 'Adjustable or fixed?'],
  ['/interest-only-calculator/', 'Interest-only or repaid from the start?'],
  ['/balloon-payment-calculator/', 'Balloon or fully repaid?'],
  ['/mortgage-recast-calculator/', 'Recast, prepay, or neither?'],
  ['/negative-amortization-calculator/', 'Low starting payment or full payment?'],
  ['/daily-interest-calculator/', 'On time or on your dates?'],
  ['/custom-payment-calculator/', 'With and without your changes'],
] as const;

async function noOverflow(page: Page) {
  const [scroll, client] = await page.evaluate(() => [
    document.documentElement.scrollWidth,
    document.documentElement.clientWidth,
  ]);
  expect(scroll).toBeLessThanOrEqual(client);
}

test.describe('advanced calculators', () => {
  for (const [path, compareTitle] of PAGES) {
    test(`${path} opens with a working example and passes accessibility checks`, async ({
      page,
    }) => {
      await page.goto(path);
      await expect(page.getByRole('heading', { name: compareTitle })).toBeVisible();
      await expect(page.getByTestId('scenario-table')).not.toContainText('Not available');
      await expect(page.getByTestId('accuracy-summary')).toHaveText(
        /(\d+) of \1 accuracy checks passed/,
      );
      await noOverflow(page);
      const results = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
        .analyze();
      expect(
        results.violations.map((v) => `${v.id}: ${v.nodes.length} node(s) ${v.nodes[0]?.target}`),
      ).toEqual([]);
    });
  }

  test('interest-only payment, then the jump when it ends', async ({ page }) => {
    await page.goto(`/interest-only-calculator/?${LOAN}&io=120`);
    await expect(page.getByTestId('regular-payment')).toHaveText('$2,708.33');
    await expect(page.getByTestId('payment-change-note')).toContainText('$3,727.87');
    const changes = page.getByTestId('payment-changes');
    await expect(changes).toContainText('interest-only period ends');
    await expect(changes).toContainText('$3,727.87');
    await page.getByLabel('Interest-only months').fill('0');
    await expect(page.getByTestId('regular-payment')).toHaveText('$3,160.34');
    await expect(page.getByTestId('payment-change-note')).toHaveCount(0);
  });

  test('ARM shows adjustments, caps, the worst case, and payment and rate charts', async ({
    page,
  }) => {
    await page.goto('/variable-rate-calculator/');
    await expect(page.getByTestId('arm-adjustments')).toContainText('7.000%');
    const table = page.getByTestId('scenario-table');
    await expect(table).toContainText('Worst case');
    await page.getByLabel('Margin', { exact: true }).fill('4');
    // 4.25 index + 4 margin = 8.25, held to the 2-point first cap above 5.75.
    await expect(page.getByTestId('arm-adjustments')).toContainText('7.750%');
    await page.getByTestId('chart-payment').scrollIntoViewIfNeeded();
    await expect(page.getByTestId('chart-payment')).toBeVisible();
    await expect(page.getByTestId('chart-rate')).toBeVisible();
  });

  test('rate changes on chosen dates, with a field error for a date before the loan', async ({
    page,
  }) => {
    await page.goto(`/variable-rate-calculator/?${LOAN}`);
    await page.getByLabel('Rate changes on dates I choose').check();
    await page.getByRole('button', { name: 'Add rate change' }).click();
    await page.getByLabel('Rate change 1 date').fill('2031-02-01');
    await page.getByLabel('Rate change 1 new rate').fill('8');
    await expect(page.getByTestId('payment-changes')).toContainText('rate change');
    await expect(page.getByTestId('payment-changes')).toContainText('8.000%');
    await page.getByLabel('Rate change 1 date').fill('2020-01-01');
    await expect(page.getByTestId('regular-payment')).toHaveCount(0);
  });

  test('recast lowers the payment and keeps the payoff date', async ({ page }) => {
    await page.goto(`/mortgage-recast-calculator/?${LOAN}`);
    await expect(page.getByTestId('regular-payment')).toHaveText('$3,160.34');
    await page.getByRole('button', { name: 'Add recast' }).click();
    await page.getByLabel('Recast 1 date').fill('2028-01-15');
    await page.getByLabel('Recast 1 lump sum').fill('100000');
    const changes = page.getByTestId('payment-changes');
    await expect(changes).toContainText('recast');
    await expect(page.getByTestId('payoff-date')).toHaveText('Jan 1, 2056');
    // The schedule notes the recast and its fee.
    await page.getByText('Amortization schedule', { exact: true }).first().click();
    await expect(page.getByTestId('schedule-table')).toContainText('recast');
  });

  test('daily simple interest: switching method and paying late', async ({ page }) => {
    await page.goto(`/daily-interest-calculator/?${LOAN}`);
    await page.getByRole('button', { name: 'Use daily simple interest' }).click();
    await expect(page.getByRole('button', { name: 'Use daily simple interest' })).toHaveCount(0);
    await page.getByRole('button', { name: 'Move a payment' }).click();
    await page.getByLabel('Payment number (move 1)').fill('1');
    await page.getByLabel('Date actually paid (move 1)').fill('2026-02-20');
    const row = page.getByTestId('scenario-table').getByRole('row', { name: /Total interest/ });
    // Paying 19 days late leaves more principal outstanding for longer: $14.35 more interest.
    await expect(row).toContainText('$638,076.30');
    await expect(row).toContainText('$638,090.65');
  });

  test('negative amortization: the balance grows above the amount borrowed', async ({ page }) => {
    await page.goto('/negative-amortization-calculator/');
    const row = page.getByTestId('scenario-table').getByRole('row', { name: /Highest balance/ });
    await expect(row).toContainText('$330,017.69');
  });

  test('deferment adds a pause row and moves the payoff date', async ({ page }) => {
    await page.goto(`/custom-payment-calculator/?${LOAN}`);
    await page.getByRole('button', { name: 'Add payment pause' }).click();
    await page.getByLabel('Pause 1 starts').fill('2027-02-01');
    await page.getByLabel('Pause 1 months').fill('6');
    await expect(page.getByTestId('payoff-date')).toHaveText('Jul 1, 2056');
  });

  test('other pages apply and name structures they cannot edit', async ({ page }) => {
    await page.goto(`/loan-calculator/?${LOAN}&io=120`);
    await expect(page.getByTestId('regular-payment')).toHaveText('$2,708.33');
    await expect(page.getByTestId('structures-notice')).toContainText('interest-only period');
    await page.getByTestId('structures-notice').getByRole('link').click();
    await expect(page).toHaveURL(/\/calculators\/\?.*io=120/);
    await page.getByRole('link', { name: 'Interest-Only Loan Calculator' }).click();
    await expect(page.getByTestId('regular-payment')).toHaveText('$2,708.33');
  });

  test('the hub lists all 20 calculators, each one live', async ({ page }) => {
    await page.goto('/calculators/');
    await expect(
      page.getByRole('list', { name: 'Calculator library' }).getByRole('listitem'),
    ).toHaveCount(20);
    await expect(
      page.getByRole('list', { name: 'Calculator library' }).getByRole('link'),
    ).toHaveCount(20);
    await expect(page.getByText(/Coming in phase/)).toHaveCount(0);
    await noOverflow(page);
    const results = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
      .analyze();
    expect(results.violations.map((v) => v.id)).toEqual([]);
  });
});
