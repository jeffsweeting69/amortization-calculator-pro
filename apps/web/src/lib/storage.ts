/**
 * Saved scenarios and payment trackers, kept in this browser's IndexedDB.
 * Nothing is sent anywhere. A backup file (JSON) moves data between browsers or devices.
 */
import { z } from 'zod';

export const DB_NAME = 'amortization-calculator-pro';
const DB_VERSION = 1;
export const STORES = ['scenarios', 'trackers'] as const;
export type StoreName = (typeof STORES)[number];

const text = (max: number) => z.string().max(max);
const iso = z.string().regex(/^\d{4}-\d{2}-\d{2}T/, 'Expected a timestamp');

export const savedScenarioSchema = z.object({
  id: text(64).min(1),
  name: text(120).min(1),
  /** Page the scenario belongs to, such as /loan-calculator/. */
  path: text(200).regex(/^\/[a-z0-9\-/]*$/, 'Expected a site path'),
  /** The page's query string, without the leading "?". */
  query: text(8000),
  /** The page's title when saved, for display. */
  page: text(120).default(''),
  notes: text(1000).default(''),
  createdAt: iso,
  updatedAt: iso,
});

const optional = z.string().max(40).optional();

export const trackedPaymentSchema = z.object({
  date: text(10),
  amount: text(40),
  principal: optional,
  interest: optional,
  fees: optional,
  extraPrincipal: optional,
  confirmedBalance: optional,
  notes: text(500).default(''),
});

export const savedTrackerSchema = z.object({
  id: text(64).min(1),
  name: text(120).min(1),
  /** Loan as a calculator query string (same format as the loan calculator's address). */
  loanQuery: text(8000),
  payments: z.array(trackedPaymentSchema).max(1200),
  createdAt: iso,
  updatedAt: iso,
});

export type SavedScenario = z.infer<typeof savedScenarioSchema>;
export type SavedTracker = z.infer<typeof savedTrackerSchema>;
export type TrackedPayment = z.infer<typeof trackedPaymentSchema>;

export const BACKUP_FORMAT = 'amortization-calculator-pro-backup';

export const backupSchema = z.object({
  format: z.literal(BACKUP_FORMAT),
  version: z.literal(1),
  exportedAt: iso,
  scenarios: z.array(savedScenarioSchema).max(1000),
  trackers: z.array(savedTrackerSchema).max(100),
});
export type Backup = z.infer<typeof backupSchema>;

export function newId(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) return crypto.randomUUID();
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

export function storageAvailable(): boolean {
  return typeof indexedDB !== 'undefined';
}

let dbPromise: Promise<IDBDatabase> | null = null;

function openDb(): Promise<IDBDatabase> {
  if (!storageAvailable()) return Promise.reject(new Error('This browser cannot store data.'));
  dbPromise ??= new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      for (const s of STORES)
        if (!req.result.objectStoreNames.contains(s))
          req.result.createObjectStore(s, { keyPath: 'id' });
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => {
      dbPromise = null;
      reject(req.error ?? new Error('Could not open storage'));
    };
  });
  return dbPromise;
}

/** For tests: forget the open connection. */
export function resetStorageConnection() {
  void dbPromise?.then((db) => db.close());
  dbPromise = null;
}

function run<T>(
  store: StoreName,
  mode: IDBTransactionMode,
  fn: (s: IDBObjectStore) => IDBRequest<T> | void,
) {
  return openDb().then(
    (db) =>
      new Promise<T>((resolve, reject) => {
        const tx = db.transaction(store, mode);
        const req = fn(tx.objectStore(store));
        tx.oncomplete = () => resolve(req ? req.result : (undefined as T));
        tx.onerror = () => reject(tx.error ?? new Error('Storage error'));
        tx.onabort = () => reject(tx.error ?? new Error('Storage was interrupted'));
      }),
  );
}

const byUpdated = <T extends { updatedAt: string }>(a: T, b: T) =>
  b.updatedAt.localeCompare(a.updatedAt);

export async function listScenarios(): Promise<SavedScenario[]> {
  const all = await run<unknown[]>('scenarios', 'readonly', (s) => s.getAll());
  return all
    .flatMap((x) => {
      const p = savedScenarioSchema.safeParse(x);
      return p.success ? [p.data] : [];
    })
    .sort(byUpdated);
}

export async function listTrackers(): Promise<SavedTracker[]> {
  const all = await run<unknown[]>('trackers', 'readonly', (s) => s.getAll());
  return all
    .flatMap((x) => {
      const p = savedTrackerSchema.safeParse(x);
      return p.success ? [p.data] : [];
    })
    .sort(byUpdated);
}

export async function getTracker(id: string): Promise<SavedTracker | null> {
  const x = await run<unknown>('trackers', 'readonly', (s) => s.get(id));
  const p = savedTrackerSchema.safeParse(x);
  return p.success ? p.data : null;
}

export async function putScenario(s: SavedScenario): Promise<SavedScenario> {
  const v = savedScenarioSchema.parse(s);
  await run('scenarios', 'readwrite', (st) => st.put(v));
  return v;
}

export async function putTracker(t: SavedTracker): Promise<SavedTracker> {
  const v = savedTrackerSchema.parse(t);
  await run('trackers', 'readwrite', (st) => st.put(v));
  return v;
}

export function deleteItem(store: StoreName, id: string): Promise<void> {
  return run(store, 'readwrite', (s) => {
    s.delete(id);
  });
}

export function clearAll(): Promise<void[]> {
  return Promise.all(
    STORES.map((st) =>
      run<void>(st, 'readwrite', (s) => {
        s.clear();
      }),
    ),
  );
}

export async function exportBackup(now = new Date()): Promise<Backup> {
  return {
    format: BACKUP_FORMAT,
    version: 1,
    exportedAt: now.toISOString(),
    scenarios: await listScenarios(),
    trackers: await listTrackers(),
  };
}

export type ImportResult =
  { ok: true; scenarios: number; trackers: number } | { ok: false; message: string };

/**
 * Adds the backup's items. An item whose id is already stored is replaced only when the
 * backup's copy is newer, so importing the same file twice changes nothing.
 */
export async function importBackup(json: string): Promise<ImportResult> {
  let raw: unknown;
  try {
    raw = JSON.parse(json);
  } catch {
    return {
      ok: false,
      message: 'This file is not a backup from this site (it is not valid JSON).',
    };
  }
  const parsed = backupSchema.safeParse(raw);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    return {
      ok: false,
      message: `This file is not a valid backup from this site${issue ? ` (${issue.path.join('.') || 'file'}: ${issue.message})` : ''}.`,
    };
  }
  const have = new Map<string, string>();
  for (const s of await listScenarios()) have.set(`s:${s.id}`, s.updatedAt);
  for (const t of await listTrackers()) have.set(`t:${t.id}`, t.updatedAt);
  let scenarios = 0;
  let trackers = 0;
  for (const s of parsed.data.scenarios) {
    const cur = have.get(`s:${s.id}`);
    if (!cur || cur < s.updatedAt) {
      await putScenario(s);
      scenarios++;
    }
  }
  for (const t of parsed.data.trackers) {
    const cur = have.get(`t:${t.id}`);
    if (!cur || cur < t.updatedAt) {
      await putTracker(t);
      trackers++;
    }
  }
  return { ok: true, scenarios, trackers };
}

export function downloadJson(data: unknown, filename: string) {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
