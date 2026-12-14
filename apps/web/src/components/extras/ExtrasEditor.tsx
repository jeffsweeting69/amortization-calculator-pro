'use client';

import {
  EXTRA_FREQUENCIES,
  FREQUENCIES,
  type ExtraApplication,
  type ExtraFrequency,
} from '@acp/engine';
import { AffixInput, Field, inputClass } from '@/components/calculator/Field';
import {
  newRecurringExtra,
  type FormState,
  type LumpSumForm,
  type PaymentStrategy,
  type RecurringExtraForm,
} from '@/lib/form';
import { formatMoney } from '@/lib/format';

const card = 'rounded-3xl border border-border-button-default bg-background-primary-default p-5';

const EXTRA_FREQUENCY_LABELS: Record<ExtraFrequency, string> = {
  'per-payment': 'With every payment',
  ...Object.fromEntries(Object.entries(FREQUENCIES).map(([k, v]) => [k, v.label])),
} as Record<ExtraFrequency, string>;

export const APPLICATION_LABELS: Record<ExtraApplication, { label: string; hint: string }> = {
  'with-scheduled-payment': {
    label: 'With the next scheduled payment',
    hint: 'Most common. Extra principal is credited together with the payment due on or after its date.',
  },
  'principal-on-date': {
    label: 'To principal on the day paid',
    hint: 'The lender credits the extra the day it arrives. With the actual-days method this also saves interest for the rest of that period.',
  },
  'held-until-next': {
    label: 'Held until the next payment',
    hint: 'Some servicers hold a separate extra payment and apply it at the next scheduled payment after it arrives.',
  },
};

const STRATEGIES: { value: PaymentStrategy; label: string; hint: string }[] = [
  { value: 'none', label: 'Monthly, as scheduled', hint: 'Pay the regular monthly payment.' },
  {
    value: 'accelerated-biweekly',
    label: 'Accelerated biweekly',
    hint: 'Half the monthly payment every two weeks: 26 half payments, about 13 monthly payments a year.',
  },
  {
    value: 'accelerated-weekly',
    label: 'Accelerated weekly',
    hint: 'A quarter of the monthly payment every week: 52 quarter payments, also about 13 a year.',
  },
];

interface Props {
  form: FormState;
  errors: Record<string, string>;
  onChange: (patch: Partial<FormState>) => void;
  acceleratedPayment: string | null;
  strategyNote: string | null;
  /** Hide the accelerated schedule choice (for example on the schedule page). */
  showStrategy?: boolean;
}

export function ExtrasEditor({
  form,
  errors,
  onChange,
  acceleratedPayment,
  strategyNote,
  showStrategy = true,
}: Props) {
  const setRecurring = (i: number, patch: Partial<RecurringExtraForm>) =>
    onChange({ recurring: form.recurring.map((x, j) => (j === i ? { ...x, ...patch } : x)) });
  const setLump = (i: number, patch: Partial<LumpSumForm>) =>
    onChange({ lumpSums: form.lumpSums.map((x, j) => (j === i ? { ...x, ...patch } : x)) });

  return (
    <div className="flex flex-col gap-5">
      {showStrategy ? (
        <section className={card} aria-labelledby="strategy-heading">
          <h2 id="strategy-heading" className="text-title-3-semibold text-text-primary">
            Payment schedule
          </h2>
          <fieldset className="mt-3">
            <legend className="sr-only">How often you pay</legend>
            <div className="flex flex-col gap-2">
              {STRATEGIES.map((s) => (
                <label
                  key={s.value}
                  className={`flex cursor-pointer gap-3 rounded-2xl border p-3 text-sm ${form.strategy === s.value ? 'border-primary bg-primary/5' : 'border-border-button-default'}`}
                >
                  <input
                    type="radio"
                    name="strategy"
                    value={s.value}
                    checked={form.strategy === s.value}
                    onChange={() => onChange({ strategy: s.value })}
                    className="mt-0.5 accent-[var(--color-primary)]"
                  />
                  <span>
                    <span className="font-medium">{s.label}</span>
                    <span className="block text-xs text-muted">{s.hint}</span>
                  </span>
                </label>
              ))}
            </div>
          </fieldset>
          {acceleratedPayment ? (
            <p className="mt-3 text-sm" data-testid="accelerated-payment">
              You would pay{' '}
              <span className="num font-medium">{formatMoney(acceleratedPayment)}</span>{' '}
              {form.strategy === 'accelerated-weekly' ? 'every week' : 'every two weeks'}.
            </p>
          ) : null}
          {strategyNote ? (
            <p role="status" className="mt-3 text-sm text-warning-ink">
              {strategyNote}
            </p>
          ) : null}
        </section>
      ) : null}

      <section className={card} aria-labelledby="recurring-heading">
        <div className="flex items-baseline justify-between gap-3">
          <h2 id="recurring-heading" className="text-title-3-semibold text-text-primary">
            Recurring extra payments
          </h2>
          <button
            type="button"
            disabled={form.recurring.length >= 10}
            onClick={() =>
              onChange({ recurring: [...form.recurring, newRecurringExtra(form.firstPaymentDate)] })
            }
            className="rounded-lg border border-border-button-default bg-background-primary-default text-text-primary shadow-xs hover:border-border-button-hover hover:bg-background-primary-hover px-3 py-1 text-body-medium disabled:opacity-50"
          >
            Add recurring extra
          </button>
        </div>
        {form.recurring.length === 0 ? (
          <p className="mt-2 text-sm text-muted">
            None yet. Add an amount you can pay on top of the regular payment, such as $100 a month.
          </p>
        ) : null}
        <ol className="mt-3 flex flex-col gap-4">
          {form.recurring.map((x, i) => {
            const err = (k: string) => errors[`recurringExtras.${i}.${k}`];
            return (
              <li key={i} className="rounded-2xl border border-border-button-default p-4">
                <fieldset>
                  <legend className="mb-3 flex w-full items-center justify-between text-sm font-medium">
                    Recurring extra {i + 1}
                  </legend>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <Field label="Extra amount" error={err('amount')}>
                      {(p) => (
                        <AffixInput
                          {...p}
                          name={`recurring-${i}-amount`}
                          prefix="$"
                          value={x.amount}
                          onChange={(v) => setRecurring(i, { amount: v })}
                        />
                      )}
                    </Field>
                    <Field label="How often" error={err('frequency')}>
                      {(p) => (
                        <select
                          id={p.id}
                          aria-describedby={p.describedBy}
                          value={x.frequency}
                          onChange={(e) =>
                            setRecurring(i, { frequency: e.target.value as ExtraFrequency })
                          }
                          className={inputClass(p.invalid)}
                        >
                          {EXTRA_FREQUENCIES.map((f) => (
                            <option key={f} value={f}>
                              {EXTRA_FREQUENCY_LABELS[f]}
                            </option>
                          ))}
                        </select>
                      )}
                    </Field>
                    <Field label="Start date" error={err('startDate')}>
                      {(p) => (
                        <input
                          id={p.id}
                          type="date"
                          aria-describedby={p.describedBy}
                          aria-invalid={p.invalid || undefined}
                          value={x.startDate}
                          onChange={(e) => setRecurring(i, { startDate: e.target.value })}
                          className={inputClass(p.invalid)}
                        />
                      )}
                    </Field>
                    <Field
                      label="End date"
                      hint="Optional. Leave blank to pay until payoff"
                      error={err('endDate')}
                    >
                      {(p) => (
                        <input
                          id={p.id}
                          type="date"
                          aria-describedby={p.describedBy}
                          aria-invalid={p.invalid || undefined}
                          value={x.endDate}
                          onChange={(e) => setRecurring(i, { endDate: e.target.value })}
                          className={inputClass(p.invalid)}
                        />
                      )}
                    </Field>
                    <Field label="Raise it each year" error={err('increaseKind')}>
                      {(p) => (
                        <select
                          id={p.id}
                          aria-describedby={p.describedBy}
                          value={x.increaseKind}
                          onChange={(e) =>
                            setRecurring(i, {
                              increaseKind: e.target.value as RecurringExtraForm['increaseKind'],
                            })
                          }
                          className={inputClass(p.invalid)}
                        >
                          <option value="none">No increase</option>
                          <option value="amount">By a dollar amount</option>
                          <option value="percent">By a percentage</option>
                        </select>
                      )}
                    </Field>
                    {x.increaseKind !== 'none' ? (
                      <Field label="Yearly increase" error={err('increaseValue')}>
                        {(p) => (
                          <AffixInput
                            {...p}
                            name={`recurring-${i}-increase`}
                            prefix={x.increaseKind === 'amount' ? '$' : undefined}
                            suffix={x.increaseKind === 'percent' ? '%' : undefined}
                            value={x.increaseValue}
                            onChange={(v) => setRecurring(i, { increaseValue: v })}
                          />
                        )}
                      </Field>
                    ) : null}
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      onChange({ recurring: form.recurring.filter((_, j) => j !== i) })
                    }
                    className="mt-3 text-sm font-medium text-error-ink underline-offset-2 hover:underline"
                  >
                    Remove recurring extra {i + 1}
                  </button>
                </fieldset>
              </li>
            );
          })}
        </ol>
      </section>

      <section className={card} aria-labelledby="lump-heading">
        <div className="flex items-baseline justify-between gap-3">
          <h2 id="lump-heading" className="text-title-3-semibold text-text-primary">
            One-time lump sums
          </h2>
          <button
            type="button"
            disabled={form.lumpSums.length >= 240}
            onClick={() =>
              onChange({
                lumpSums: [...form.lumpSums, { date: form.firstPaymentDate, amount: '1000' }],
              })
            }
            className="rounded-lg border border-border-button-default bg-background-primary-default text-text-primary shadow-xs hover:border-border-button-hover hover:bg-background-primary-hover px-3 py-1 text-body-medium disabled:opacity-50"
          >
            Add lump sum
          </button>
        </div>
        {form.lumpSums.length === 0 ? (
          <p className="mt-2 text-sm text-muted">
            None yet. Add a bonus, tax refund or other one-off payment toward principal.
          </p>
        ) : null}
        <ol className="mt-3 flex flex-col gap-3">
          {form.lumpSums.map((x, i) => (
            <li key={i} className="grid items-end gap-3 sm:grid-cols-[1fr_1fr_auto]">
              <Field label={`Lump sum ${i + 1} date`} error={errors[`oneTimeExtras.${i}.date`]}>
                {(p) => (
                  <input
                    id={p.id}
                    type="date"
                    aria-describedby={p.describedBy}
                    aria-invalid={p.invalid || undefined}
                    value={x.date}
                    onChange={(e) => setLump(i, { date: e.target.value })}
                    className={inputClass(p.invalid)}
                  />
                )}
              </Field>
              <Field label={`Lump sum ${i + 1} amount`} error={errors[`oneTimeExtras.${i}.amount`]}>
                {(p) => (
                  <AffixInput
                    {...p}
                    name={`lump-${i}-amount`}
                    prefix="$"
                    value={x.amount}
                    onChange={(v) => setLump(i, { amount: v })}
                  />
                )}
              </Field>
              <button
                type="button"
                onClick={() => onChange({ lumpSums: form.lumpSums.filter((_, j) => j !== i) })}
                className="mb-2 text-sm font-medium text-error-ink underline-offset-2 hover:underline"
              >
                Remove
              </button>
            </li>
          ))}
        </ol>
      </section>

      <section className={card} aria-labelledby="apply-heading">
        <h2 id="apply-heading" className="text-title-3-semibold text-text-primary">
          How your lender applies extra payments
        </h2>
        <p className="mt-1 text-sm text-muted">
          Check your loan servicer&apos;s policy. It changes when the extra starts saving interest.
        </p>
        <fieldset className="mt-3">
          <legend className="sr-only">Extra payment application</legend>
          <div className="flex flex-col gap-2">
            {(Object.keys(APPLICATION_LABELS) as ExtraApplication[]).map((k) => (
              <label
                key={k}
                className={`flex cursor-pointer gap-3 rounded-2xl border p-3 text-sm ${form.extraApplication === k ? 'border-primary bg-primary/5' : 'border-border-button-default'}`}
              >
                <input
                  type="radio"
                  name="extraApplication"
                  value={k}
                  checked={form.extraApplication === k}
                  onChange={() => onChange({ extraApplication: k })}
                  className="mt-0.5 accent-[var(--color-primary)]"
                />
                <span>
                  <span className="font-medium">{APPLICATION_LABELS[k].label}</span>
                  <span className="block text-xs text-muted">{APPLICATION_LABELS[k].hint}</span>
                </span>
              </label>
            ))}
          </div>
        </fieldset>
      </section>
    </div>
  );
}
