'use client';

import { useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import {
  DEFAULT_FORM,
  formToSearch,
  searchToForm,
  todayDefaults,
  type FormState,
} from '@/lib/form';
import { computeScenario } from '@/lib/scenario';
import { localToday } from '@/lib/today';

const EXTRA_KEYS = ['wi'] as const;

export { localToday };

/**
 * Form state shared by every calculator page. The loan lives in the page URL, so moving between
 * pages with the query string keeps the same loan, and a calculation can be bookmarked or shared
 * with no account and no server. Everything is calculated in the browser.
 */
export function useLoanWorkspace(
  withPrepayments: boolean,
  preset?: (firstPaymentDate: string) => Partial<FormState>,
) {
  const example = () => {
    const base = { ...DEFAULT_FORM, ...todayDefaults(localToday()) };
    return preset ? { ...base, ...preset(base.firstPaymentDate) } : base;
  };
  const [form, setForm] = useState<FormState>(DEFAULT_FORM);
  const [search, setSearch] = useState('');
  // Page-specific state kept in the URL beside the loan (for example what-if scenarios).
  const [extras, setExtras] = useState<Record<string, string>>({});
  const ready = useRef(false);

  // On first load, restore a loan from the URL, or start the example loan today.
  useEffect(() => {
    const fromUrl = searchToForm(window.location.search);
    // eslint-disable-next-line react-hooks/set-state-in-effect -- one-time read of browser-only state after hydration
    setForm(fromUrl ?? example());
    const params = new URLSearchParams(window.location.search);
    setExtras(
      Object.fromEntries(EXTRA_KEYS.filter((k) => params.has(k)).map((k) => [k, params.get(k)!])),
    );
  }, []); // eslint-disable-line react-hooks/exhaustive-deps -- runs once on load

  // Keep the URL in step with the form (no history entries, no network).
  // Its first run sees the placeholder form from before the restore above, so it skips that run;
  // writing then would briefly put the default loan in the URL.
  useEffect(() => {
    if (!ready.current) {
      ready.current = true;
      return;
    }
    const next = formToSearch(form);
    const params = new URLSearchParams(next);
    for (const [k, v] of Object.entries(extras)) if (v) params.set(k, v);
    window.history.replaceState(null, '', `${window.location.pathname}?${params.toString()}`);
    setSearch(next);
  }, [form, extras]);

  const deferred = useDeferredValue(form);
  const scenario = useMemo(
    () => computeScenario(deferred, withPrepayments),
    [deferred, withPrepayments],
  );

  return {
    form,
    search,
    scenario,
    update: (patch: Partial<FormState>) => setForm((f) => ({ ...f, ...patch })),
    reset: () => setForm(example()),
    extras,
    setExtra: (key: (typeof EXTRA_KEYS)[number], value: string) =>
      setExtras((e) => ({ ...e, [key]: value })),
  };
}
