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

export function localToday(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
}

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
  const ready = useRef(false);

  // On first load, restore a loan from the URL, or start the example loan today.
  useEffect(() => {
    const fromUrl = searchToForm(window.location.search);
    // eslint-disable-next-line react-hooks/set-state-in-effect -- one-time read of browser-only state after hydration
    setForm(fromUrl ?? example());
    ready.current = true;
  }, []); // eslint-disable-line react-hooks/exhaustive-deps -- runs once on load

  // Keep the URL in step with the form (no history entries, no network).
  useEffect(() => {
    if (!ready.current) return;
    const next = formToSearch(form);
    window.history.replaceState(null, '', `${window.location.pathname}?${next}`);
    setSearch(next);
  }, [form]);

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
  };
}
