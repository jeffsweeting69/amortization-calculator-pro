import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

const TOPICS = [
  'what-is-amortization',
  'how-lenders-calculate-interest',
  'principal-vs-interest',
  'why-early-payments-have-more-interest',
  'extra-principal-payments',
  'payment-frequency',
  'fixed-vs-variable-rates',
  'apr-vs-interest-rate',
  'refinancing-vs-recasting',
  'balloon-payments',
  'negative-amortization',
  'reading-an-amortization-schedule',
];

const LOAN = 'a=300000&dp=0&r=6.5&ty=30&tm=0&sd=2025-01-01&fp=2025-02-01';

async function check(page: Page) {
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
}

async function saveScenario(page: Page, query: string, name: string) {
  await page.goto(`/loan-calculator/?${query}`);
  await page.getByRole('button', { name: 'Save this scenario' }).click();
  await page.getByLabel('Scenario name').fill(name);
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(page.getByText('Saved in this browser')).toBeVisible();
}

test.describe('education center', () => {
  for (const slug of TOPICS) {
    test(`/learn/${slug}/ has a working demo and passes accessibility checks`, async ({ page }) => {
      const errors: string[] = [];
      page.on('pageerror', (e) => errors.push(e.message));
      await page.goto(`/learn/${slug}/`);
      await expect(page.getByTestId('demo')).toBeVisible();
      await expect(page.locator('[role=alert]:not(#__next-route-announcer__)')).toHaveCount(0);
      await check(page);
      expect(errors).toEqual([]);
    });
  }

  test('index, glossary and help pages', async ({ page }) => {
    await page.goto('/learn/');
    await expect(page.getByRole('list', { name: 'Guides' }).getByRole('link')).toHaveCount(12);
    await check(page);
    await page.goto('/learn/glossary/');
    await page.getByLabel('Find a term').fill('PMI');
    await expect(page.getByTestId('glossary').locator('dt')).toHaveText([
      'Loan-to-value ratio (LTV)',
      'Private mortgage insurance (PMI)',
    ]);
    await check(page);
    await page.goto('/help/');
    await check(page);
  });

  test('demos use the engine: extra payments and APR', async ({ page }) => {
    await page.goto('/learn/extra-principal-payments/');
    await page.getByLabel('Extra principal each payment').fill('0');
    await expect(page.getByTestId('extra-saved')).toHaveText('$0.00');
    await page.goto('/learn/apr-vs-interest-rate/');
    await page.getByLabel('Fees paid at closing').fill('0');
    await expect(page.getByTestId('apr-value')).toHaveText('6.500%');
  });
});

test.describe('saved scenarios', () => {
  test('save, survive a reload, compare, rename, duplicate and delete', async ({ page }) => {
    await saveScenario(page, LOAN, 'Thirty year');
    await saveScenario(
      page,
      'a=300000&dp=0&r=5.75&ty=15&tm=0&sd=2025-01-01&fp=2025-02-01',
      'Fifteen year',
    );
    await page.goto('/scenarios/');
    await page.reload();
    const list = page.getByTestId('scenario-list');
    await expect(list.getByRole('listitem')).toHaveCount(2);
    await page.getByLabel('Compare Thirty year').check();
    await page.getByLabel('Compare Fifteen year').check();
    const table = page.getByTestId('saved-compare');
    // Same figures as the single-loan calculator.
    await expect(table).toContainText('$1,896.20');
    await expect(table).toContainText('$2,491.23');
    await check(page);

    const item = page.getByRole('listitem', { name: 'Thirty year' });
    await item.getByRole('button', { name: 'Duplicate' }).click();
    await expect(list.getByRole('listitem')).toHaveCount(3);
    const copy = page.getByRole('listitem', { name: 'Thirty year (copy)' });
    await copy.getByRole('button', { name: 'Rename' }).click();
    await copy.getByLabel('Name').fill('Renamed');
    await copy.getByRole('button', { name: 'Save' }).click();
    await expect(page.getByRole('link', { name: 'Renamed' })).toBeVisible();
    const renamed = page.getByRole('listitem', { name: 'Renamed' });
    await renamed.getByRole('button', { name: 'Delete' }).click();
    await renamed.getByRole('button', { name: 'Confirm delete' }).click();
    await expect(list.getByRole('listitem')).toHaveCount(2);

    await page.getByRole('link', { name: 'Thirty year' }).click();
    await expect(page.getByTestId('regular-payment')).toHaveText('$1,896.20');
  });

  test('a backup file restores everything after storage is cleared', async ({ page }) => {
    await saveScenario(page, LOAN, 'Backed up');
    await page.goto('/scenarios/');
    const download = page.waitForEvent('download');
    await page.getByRole('button', { name: 'Download a backup file' }).click();
    const file = await (await download).path();
    await page.getByRole('button', { name: 'Delete everything stored in this browser' }).click();
    await page.getByRole('button', { name: 'Yes, delete everything' }).click();
    await expect(page.getByTestId('no-scenarios')).toBeVisible();
    await page.getByLabel('Import a backup file').setInputFiles(file);
    await expect(page.getByText('Imported 1 scenario(s)')).toBeVisible();
    await expect(page.getByRole('link', { name: 'Backed up' })).toBeVisible();
  });
});

test.describe('payment tracker', () => {
  test('tracks a loan from the calculator and keeps it after a reload', async ({ page }) => {
    await page.goto(`/loan-calculator/?${LOAN}`);
    await page.getByRole('link', { name: 'Track payments on this loan' }).click();
    await expect(page).toHaveURL(/\/tracker\/\?t=/);
    await page.getByRole('button', { name: 'Add the next scheduled payment' }).click();
    await page.getByRole('button', { name: 'Add the next scheduled payment' }).click();
    await page.getByRole('button', { name: 'Add the next scheduled payment' }).click();
    // Paying exactly as scheduled lands on the projected balance.
    await expect(page.getByTestId('estimated-balance')).toHaveText('$299,181.98');
    await expect(page.getByTestId('projected-difference')).toContainText(
      'Exactly on the projected',
    );
    await expect(page.getByTestId('no-confirmed')).toBeVisible();

    await page.getByLabel('Additional principal, payment 3').fill('500');
    await page.getByLabel('Amount paid, payment 3').fill('2396.20');
    await page.getByLabel('Lender-confirmed balance, payment 3').fill('298,700');
    await expect(page.getByTestId('estimated-balance')).toHaveText('$298,681.98');
    await expect(page.getByTestId('confirmed-balance')).toHaveText('$298,700.00');
    await expect(page.getByTestId('confirmed-panel')).toContainText(
      '$18.02 more than our estimate',
    );
    await expect(page.getByTestId('save-status')).toHaveText('Saved in this browser');
    await check(page);

    await page.reload();
    await expect(page.getByTestId('estimated-balance')).toHaveText('$298,681.98');
    await expect(page.getByTestId('confirmed-balance')).toHaveText('$298,700.00');
    await expect(page.getByLabel('Notes, payment 3')).toBeVisible();
  });

  test('reports invalid payments next to the field', async ({ page }) => {
    await page.goto('/tracker/');
    await page.getByRole('button', { name: 'Start tracking a loan' }).click();
    await page.getByRole('button', { name: 'Add a blank payment' }).click();
    await page.getByLabel('Amount paid, payment 1').fill('abc');
    await expect(page.getByText('Payment amount must be a number')).toBeVisible();
  });
});
