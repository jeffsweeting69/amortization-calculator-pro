import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import {
  clearAll,
  deleteItem,
  exportBackup,
  getTracker,
  importBackup,
  listScenarios,
  listTrackers,
  putScenario,
  putTracker,
  resetStorageConnection,
  type SavedScenario,
  type SavedTracker,
} from './storage';

const scenario = (id: string, updatedAt = '2026-12-01T10:00:00.000Z'): SavedScenario => ({
  id,
  name: `Scenario ${id}`,
  path: '/loan-calculator/',
  query: 'a=300000&r=6.5&ty=30',
  page: 'Loan Calculator',
  notes: '',
  createdAt: '2026-12-01T10:00:00.000Z',
  updatedAt,
});

const tracker = (id: string): SavedTracker => ({
  id,
  name: 'My mortgage',
  loanQuery: 'a=300000&r=6.5&ty=30&sd=2026-01-01&fp=2026-02-01',
  payments: [
    { date: '2026-02-01', amount: '1896.20', notes: 'Autopay', confirmedBalance: '299728.80' },
  ],
  createdAt: '2026-12-01T10:00:00.000Z',
  updatedAt: '2026-12-01T10:00:00.000Z',
});

beforeEach(async () => {
  await clearAll();
});

describe('browser storage', () => {
  it('saves, lists newest first, and deletes scenarios', async () => {
    await putScenario(scenario('a', '2026-12-01T10:00:00.000Z'));
    await putScenario(scenario('b', '2026-12-02T10:00:00.000Z'));
    expect((await listScenarios()).map((s) => s.id)).toEqual(['b', 'a']);
    await deleteItem('scenarios', 'b');
    expect((await listScenarios()).map((s) => s.id)).toEqual(['a']);
  });

  it('keeps data across a new connection (a page reload)', async () => {
    await putTracker(tracker('t1'));
    resetStorageConnection();
    expect(await getTracker('t1')).toEqual(tracker('t1'));
    expect(await listTrackers()).toHaveLength(1);
  });

  it('rejects invalid records', async () => {
    await expect(
      putScenario({ ...scenario('x'), path: 'https://evil.example/' }),
    ).rejects.toThrow();
    expect(await listScenarios()).toEqual([]);
  });

  it('round-trips a backup file and does not duplicate on a second import', async () => {
    await putScenario(scenario('a'));
    await putTracker(tracker('t1'));
    const file = JSON.stringify(await exportBackup(new Date('2026-12-09T00:00:00Z')));
    await clearAll();
    expect(await importBackup(file)).toEqual({ ok: true, scenarios: 1, trackers: 1 });
    expect(await importBackup(file)).toEqual({ ok: true, scenarios: 0, trackers: 0 });
    expect(await listScenarios()).toEqual([scenario('a')]);
    expect(await listTrackers()).toEqual([tracker('t1')]);
  });

  it('replaces an item only with a newer copy', async () => {
    await putScenario({ ...scenario('a', '2026-12-05T00:00:00.000Z'), name: 'Local' });
    const older = { ...(await exportBackup()), scenarios: [{ ...scenario('a'), name: 'Old' }] };
    expect(await importBackup(JSON.stringify(older))).toMatchObject({ scenarios: 0 });
    const newer = {
      ...older,
      scenarios: [{ ...scenario('a', '2026-12-06T00:00:00.000Z'), name: 'New' }],
    };
    expect(await importBackup(JSON.stringify(newer))).toMatchObject({ scenarios: 1 });
    expect((await listScenarios())[0]!.name).toBe('New');
  });

  it('explains files that are not backups', async () => {
    const bad = await importBackup('not json');
    expect(bad.ok).toBe(false);
    const wrong = await importBackup(JSON.stringify({ format: 'something-else' }));
    expect(!wrong.ok && wrong.message).toMatch(/not a valid backup/);
  });
});
