'use client';

import { calculateLoan, FREQUENCIES } from '@acp/engine';
import { formatMoney } from '@/lib/format';
import { useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import { LoanForm } from './LoanForm';
import {
  BalanceLookup,
  FirstPaymentBreakdown,
  Methodology,
  PaymentHero,
  RateComparison,
  ScheduleTable,
  SummaryGrid,
} from './Results';
import {
  DEFAULT_FORM,
  errorsByField,
  formToSearch,
  searchToForm,
  toEngineInput,
  todayDefaults,
  type FormState,
} from '@/lib/form';

function localToday(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
}

/**
 * The universal loan calculator. Every keystroke recalculates through the shared engine;
 * nothing is sent anywhere. The loan lives in the page URL so it can be bookmarked.
 */
export function LoanCalculator() {
  const [form, setForm] = useState<FormState>(DEFAULT_FORM);
  const ready = useRef(false);

  // On first load, restore a loan from the URL, or start the example loan today.
  useEffect(() => {
    const fromUrl = searchToForm(window.location.search);
    // eslint-disable-next-line react-hooks/set-state-in-effect -- one-time read of browser-only state after hydration
    setForm(fromUrl ?? { ...DEFAULT_FORM, ...todayDefaults(localToday()) });
    ready.current = true;
  }, []);

  // Keep the URL in step with the form (no history entries, no network).
  useEffect(() => {
    if (!ready.current) return;
    const search = formToSearch(form);
    window.history.replaceState(null, '', `${window.location.pathname}?${search}`);
  }, [form]);

  const deferred = useDeferredValue(form);
  const outcome = useMemo(() => calculateLoan(toEngineInput(deferred)), [deferred]);
  const errors = outcome.ok ? {} : errorsByField(outcome.errors);

  const update = (patch: Partial<FormState>) => setForm((f) => ({ ...f, ...patch }));

  return (
    <div className="grid gap-6 pb-16 lg:grid-cols-[minmax(0,26rem)_minmax(0,1fr)] lg:pb-0">
      <div className="no-print">
        <LoanForm form={form} errors={errors} onChange={update} />
        <button
          type="button"
          onClick={() => setForm({ ...DEFAULT_FORM, ...todayDefaults(localToday()) })}
          className="mt-3 text-sm font-medium text-primary underline-offset-2 hover:underline"
        >
          Reset to example loan
        </button>
      </div>
      <div id="results" className="flex scroll-mt-4 flex-col gap-5" aria-label="Results">
        {!outcome.ok ? (
          <div
            role="status"
            className="rounded-xl border border-error bg-error/5 p-5 text-sm text-error-ink"
          >
            <p className="font-semibold">Check the highlighted fields to see your results.</p>
            <ul className="mt-2 list-disc pl-5">
              {outcome.errors.map((e) => (
                <li key={`${e.field}-${e.message}`}>{e.message}</li>
              ))}
            </ul>
          </div>
        ) : !outcome.result.valid ? (
          <div
            role="alert"
            className="rounded-xl border border-error bg-error/5 p-5 text-sm text-error-ink"
          >
            <p className="font-semibold">
              We could not verify this calculation, so we are not showing numbers for it.
            </p>
            <p className="mt-1">
              This is a defect in our calculator, not in your inputs. Failed checks:
            </p>
            <ul className="mt-2 list-disc pl-5">
              {outcome.result.invariants
                .filter((c) => !c.passed)
                .map((c) => (
                  <li key={c.id}>{c.description}</li>
                ))}
            </ul>
          </div>
        ) : (
          <>
            <PaymentHero result={outcome.result} />
            <SummaryGrid result={outcome.result} />
            <FirstPaymentBreakdown result={outcome.result} />
            <RateComparison result={outcome.result} />
            <BalanceLookup key={outcome.result.summary.numberOfPayments} result={outcome.result} />
            <Methodology result={outcome.result} />
            <ScheduleTable result={outcome.result} />
            {/* On small screens the results sit below the form, so keep the payment in view. */}
            <div className="no-print fixed inset-x-0 bottom-0 z-40 border-t border-border bg-surface/95 px-4 py-2 shadow-lg backdrop-blur lg:hidden">
              <div className="mx-auto flex max-w-7xl items-center justify-between gap-3">
                <p className="text-sm">
                  <span className="text-muted">
                    {FREQUENCIES[outcome.result.input.frequency].label} payment{' '}
                  </span>
                  <span className="num font-medium" data-testid="sticky-payment">
                    {formatMoney(outcome.result.summary.regularPayment)}
                  </span>
                </p>
                <a
                  href="#results"
                  className="rounded-md bg-primary px-3 py-1.5 text-sm font-medium text-white"
                >
                  See results
                </a>
              </div>
            </div>
            <p className="text-xs text-muted">
              Estimates only, not lender data or financial advice. Calculated in your browser;
              nothing you enter leaves this device.
            </p>
          </>
        )}
      </div>
    </div>
  );
}
