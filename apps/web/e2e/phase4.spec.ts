import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

const PAGES = [
  ['/mortgage-calculator/', 'housing'],
  ['/down-payment-calculator/', 'down-payment-table'],
  ['/loan-interest-calculator/', 'interest-panel'],
  ['/loan-balance-calculator/', 'regular-payment'],
  ['/apr-calculator/', 'apr-note'],
  ['/payment-frequency-calculator/', 'frequency-table'],
  ['/target-payoff-calculator/', 'target-result'],
  ['/what-if/', 'regular-payment'],
  ['/loan-comparison/', 'comparison-table'],
  ['/refinance-calculator/', 'refi-options'],
  ['/loan-term-calculator/', 'term-months'],
  ['/affordability-calculator/', 'max-price'],
  ['/debt-payoff-calculator/', 'debt-plans'],
] as const;

async function noOverflow(page: Page) {
  const [scroll, client] = await page.evaluate(() => [
    document.documentElement.scrollWidth,
    document.documentElement.clientWidth,
  ]);
  expect(scroll).toBeLessThanOrEqual(client);
}

async function axe(page: Page) {
  const results = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .analyze();
  expect(
    results.violations.map((v) => `${v.id}: ${v.nodes.length} node(s) ${v.nodes[0]?.target}`),
  ).toEqual([]);
}

test.describe('phase 4 calculators', () => {
  for (const [path, testId] of PAGES) {
    test(`${path} opens with a working example and passes accessibility checks`, async ({
      page,
    }) => {
      const errors: string[] = [];
      page.on('pageerror', (e) => errors.push(e.message));
      await page.goto(path);
      await expect(page.getByTestId(testId).first()).toBeVisible();
      await expect(page.locator('[role=alert]:not(#__next-route-announcer__)')).toHaveCount(0);
      await noOverflow(page);
      await axe(page);
      expect(errors).toEqual([]);
    });
  }

  test('refinance starts from the remaining balance and term', async ({ page }) => {
    await page.goto('/refinance-calculator/');
    // $280,000 left over 27 years at 7.25% needs $1,971.74; a new 30-year loan at 6.25% is $1,724.01.
    await expect(page.getByText('$1,971.74').first()).toBeVisible();
    await expect(page.getByText('$1,724.01').first()).toBeVisible();
    await expect(page.getByTestId('payment-difference')).toContainText('$247.73');
    await page.getByLabel('Current balance').fill('200000');
    await expect(page.getByText('$1,231.43').first()).toBeVisible();
    await expect(page).toHaveURL(/b=200000/);
  });

  test('the comparison reconciles with the single-loan calculator', async ({ page }) => {
    await page.goto('/loan-comparison/');
    const table = page.getByTestId('comparison-table');
    await expect(table).toContainText('$2,022.62');
    await page.getByRole('button', { name: 'Add a loan' }).click();
    await expect(table.locator('th[scope=col]')).toHaveCount(4);
    await expect(page.getByRole('button', { name: 'Add a loan' })).toHaveCount(0);
    await page.goto('/?a=400000&dp=80000&r=6.5&ty=30&tm=0&sd=2026-01-01&fp=2026-02-01');
    await expect(page.getByTestId('regular-payment')).toHaveText('$2,022.62');
  });

  test('what-if quick tests add scenarios and keep them in the link', async ({ page }) => {
    await page.goto('/what-if/');
    await page.getByRole('button', { name: 'Pay $100 more each month' }).click();
    await page.getByRole('button', { name: 'Refinance after 3 years' }).click();
    const table = page.getByTestId('whatif-table');
    await expect(table).toContainText('Pay $100 more each month');
    await expect(table).toContainText('Refinance after 3 years');
    await expect(page).toHaveURL(/wi=/);
    await page.reload();
    await expect(page.getByTestId('whatif-table')).toContainText('Refinance after 3 years');
    await page.getByRole('button', { name: 'Restore the original loan only' }).click();
    await expect(page.getByTestId('whatif-table')).toHaveCount(0);
  });

  test('mortgage center adds taxes, insurance, PMI and HOA to the payment', async ({ page }) => {
    await page.goto('/mortgage-calculator/');
    await expect(page.getByTestId('housing-total').first()).toContainText('$');
    await expect(page.getByTestId('housing')).toContainText('PMI');
  });

  test('target payoff finds the extra payment that meets the date', async ({ page }) => {
    await page.goto('/target-payoff-calculator/');
    await expect(page.getByTestId('target-extra')).toContainText('$');
  });

  test('debt payoff compares avalanche and snowball', async ({ page }) => {
    await page.goto('/debt-payoff-calculator/');
    await expect(page.getByTestId('debt-plans')).toContainText('Avalanche');
    await expect(page.getByTestId('debt-plans')).toContainText('Snowball');
    await expect(page.getByTestId('debt-free-date')).not.toBeEmpty();
  });
});
