'use client';

import type { ReactNode } from 'react';
import { AffixInput, Field, inputClass } from '@/components/calculator/Field';
import type { FormState } from '@/lib/form';

const card = 'rounded-3xl border border-border-button-default bg-background-primary-default p-5';
const addButton =
  'rounded-lg border border-border-button-default bg-background-primary-default text-text-primary shadow-xs hover:border-border-button-hover hover:bg-background-primary-hover px-3 py-1 text-body-medium disabled:opacity-50';
const removeButton = 'text-sm font-medium text-error-ink underline-offset-2 hover:underline';

export interface EditorProps {
  form: FormState;
  errors: Record<string, string>;
  onChange: (patch: Partial<FormState>) => void;
}

export function Section({
  id,
  title,
  intro,
  action,
  children,
}: {
  id: string;
  title: string;
  intro?: ReactNode;
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className={card} aria-labelledby={`${id}-heading`}>
      <div className="flex items-baseline justify-between gap-3">
        <h2 id={`${id}-heading`} className="text-title-3-semibold text-text-primary">
          {title}
        </h2>
        {action}
      </div>
      {intro ? <p className="mt-1 text-sm text-muted">{intro}</p> : null}
      <div className="mt-4">{children}</div>
    </section>
  );
}

export function Text({
  label,
  name,
  value,
  onChange,
  error,
  hint,
  prefix,
  suffix,
  numeric,
}: {
  label: string;
  name: string;
  value: string;
  onChange: (v: string) => void;
  error?: string;
  hint?: string;
  prefix?: string;
  suffix?: string;
  numeric?: boolean;
}) {
  return (
    <Field label={label} hint={hint} error={error}>
      {(p) => (
        <AffixInput
          {...p}
          name={name}
          value={value}
          onChange={onChange}
          prefix={prefix}
          suffix={suffix}
          inputMode={numeric ? 'numeric' : 'decimal'}
        />
      )}
    </Field>
  );
}

export function DateInput({
  label,
  value,
  onChange,
  error,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  error?: string;
}) {
  return (
    <Field label={label} error={error}>
      {(p) => (
        <input
          id={p.id}
          type="date"
          aria-describedby={p.describedBy}
          aria-invalid={p.invalid || undefined}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className={inputClass(p.invalid)}
        />
      )}
    </Field>
  );
}

export function Choice<T extends string>({
  legend,
  name,
  value,
  options,
  onChange,
}: {
  legend: string;
  name: string;
  value: T;
  options: { value: T; label: string; hint?: string }[];
  onChange: (v: T) => void;
}) {
  return (
    <fieldset>
      <legend className="mb-2 text-sm font-medium">{legend}</legend>
      <div className="flex flex-col gap-2">
        {options.map((o) => (
          <label
            key={o.value}
            className={`flex cursor-pointer gap-3 rounded-2xl border p-3 text-sm ${value === o.value ? 'border-primary bg-primary/5' : 'border-border-button-default'}`}
          >
            <input
              type="radio"
              name={name}
              value={o.value}
              checked={value === o.value}
              onChange={() => onChange(o.value)}
              className="mt-0.5 accent-[var(--color-primary)]"
            />
            <span>
              <span className="font-medium">{o.label}</span>
              {o.hint ? <span className="block text-xs text-muted">{o.hint}</span> : null}
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

/** Generic editable list: rows of fields with add and remove. */
export function ListEditor<T>({
  items,
  render,
  onChange,
  make,
  addLabel,
  max,
  empty,
  itemLabel,
}: {
  items: T[];
  render: (item: T, i: number, set: (patch: Partial<T>) => void) => ReactNode;
  onChange: (items: T[]) => void;
  make: () => T;
  addLabel: string;
  max: number;
  empty: string;
  itemLabel: (i: number) => string;
}) {
  return (
    <div>
      {items.length === 0 ? <p className="text-sm text-muted">{empty}</p> : null}
      <ol className="flex flex-col gap-3">
        {items.map((item, i) => (
          <li key={i} className="rounded-2xl border border-border-button-default p-3">
            <div className="grid items-end gap-3 sm:grid-cols-2">
              {render(item, i, (patch) =>
                onChange(items.map((x, j) => (j === i ? { ...x, ...patch } : x))),
              )}
            </div>
            <button
              type="button"
              onClick={() => onChange(items.filter((_, j) => j !== i))}
              className={`mt-2 ${removeButton}`}
            >
              Remove {itemLabel(i)}
            </button>
          </li>
        ))}
      </ol>
      <button
        type="button"
        disabled={items.length >= max}
        onClick={() => onChange([...items, make()])}
        className={`mt-3 ${addButton}`}
      >
        {addLabel}
      </button>
    </div>
  );
}

/** Rate that changes on dates you choose, or an ARM with index, margin and caps. */
export function RateEditor({ form, errors, onChange }: EditorProps) {
  const e = (k: string) => errors[k];
  return (
    <Section
      id="rate"
      title="How the rate changes"
      intro="Future rates are not known. Enter the rates or index values you want to test; results are estimates."
    >
      <Choice
        legend="Rate type"
        name="rateMode"
        value={form.rateMode}
        onChange={(rateMode) => onChange({ rateMode })}
        options={[
          { value: 'fixed', label: 'Fixed rate', hint: 'The rate never changes.' },
          {
            value: 'changes',
            label: 'Rate changes on dates I choose',
            hint: 'For variable-rate loans, or to test what-if rates.',
          },
          {
            value: 'arm',
            label: 'Adjustable-rate mortgage (ARM)',
            hint: 'Fixed at first, then index plus margin, within caps.',
          },
        ]}
      />
      {form.rateMode === 'changes' ? (
        <div className="mt-4 flex flex-col gap-4">
          <ListEditor
            items={form.rateChanges}
            onChange={(rateChanges) => onChange({ rateChanges })}
            make={() => ({ date: form.firstPaymentDate, rate: form.rate })}
            addLabel="Add rate change"
            max={120}
            empty="No changes yet. Add the date a new rate starts and the rate."
            itemLabel={(i) => `rate change ${i + 1}`}
            render={(x, i, set) => (
              <>
                <DateInput
                  label={`Rate change ${i + 1} date`}
                  value={x.date}
                  onChange={(date) => set({ date })}
                  error={e(`rateChanges.${i}.date`)}
                />
                <Text
                  label={`Rate change ${i + 1} new rate`}
                  name={`rc-${i}`}
                  suffix="%"
                  value={x.rate}
                  onChange={(rate) => set({ rate })}
                  error={e(`rateChanges.${i}.ratePercent`)}
                />
              </>
            )}
          />
          <PaymentBehaviour form={form} onChange={onChange} />
        </div>
      ) : null}
      {form.rateMode === 'arm' ? (
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <p className="text-sm text-muted sm:col-span-2">
            The interest rate in Loan basics is the starting (teaser) rate. Payments must be
            monthly.
          </p>
          <Text
            label="Fixed period (months)"
            name="armFixedMonths"
            numeric
            value={form.armFixedMonths}
            onChange={(armFixedMonths) => onChange({ armFixedMonths })}
            error={e('armFixedMonths')}
            hint="60 for a 5/1 ARM"
          />
          <Text
            label="Adjusts every (months)"
            name="armAdjustMonths"
            numeric
            value={form.armAdjustMonths}
            onChange={(armAdjustMonths) => onChange({ armAdjustMonths })}
            error={e('armAdjustMonths')}
            hint="12 for a /1 ARM, 6 for /6"
          />
          <Text
            label="Index rate you assume"
            name="armIndex"
            suffix="%"
            value={form.armIndex}
            onChange={(armIndex) => onChange({ armIndex })}
            error={e('armIndex')}
            hint="For example SOFR or the 1-year Treasury"
          />
          <Text
            label="Margin"
            name="armMargin"
            suffix="%"
            value={form.armMargin}
            onChange={(armMargin) => onChange({ armMargin })}
            error={e('armMargin')}
            hint="From your loan documents"
          />
          <Text
            label="First adjustment cap"
            name="armInitialCap"
            suffix="%"
            value={form.armInitialCap}
            onChange={(armInitialCap) => onChange({ armInitialCap })}
            error={e('armInitialCap')}
          />
          <Text
            label="Later adjustment cap"
            name="armPeriodicCap"
            suffix="%"
            value={form.armPeriodicCap}
            onChange={(armPeriodicCap) => onChange({ armPeriodicCap })}
            error={e('armPeriodicCap')}
          />
          <Text
            label="Lifetime cap (above start rate)"
            name="armLifetimeCap"
            suffix="%"
            value={form.armLifetimeCap}
            onChange={(armLifetimeCap) => onChange({ armLifetimeCap })}
            error={e('armLifetimeCap')}
          />
          <Text
            label="Rate floor"
            name="armFloor"
            suffix="%"
            value={form.armFloor}
            onChange={(armFloor) => onChange({ armFloor })}
            error={e('armFloor')}
            hint="Optional. Defaults to the margin"
          />
          <Text
            label="Round new rates to"
            name="armStep"
            suffix="%"
            value={form.armStep}
            onChange={(armStep) => onChange({ armStep })}
            error={e('armStep')}
            hint="Usually 0.125; 0 for no rounding"
          />
          <div className="sm:col-span-2">
            <p className="mb-2 text-sm font-medium">Later index values you want to test</p>
            <ListEditor
              items={form.indexChanges}
              onChange={(indexChanges) => onChange({ indexChanges })}
              make={() => ({ date: form.firstPaymentDate, index: form.armIndex })}
              addLabel="Add index change"
              max={60}
              empty="None. The index stays at the value above."
              itemLabel={(i) => `index change ${i + 1}`}
              render={(x, i, set) => (
                <>
                  <DateInput
                    label={`Index change ${i + 1} date`}
                    value={x.date}
                    onChange={(date) => set({ date })}
                    error={e(`arm.indexChanges.${i}.date`)}
                  />
                  <Text
                    label={`Index change ${i + 1} value`}
                    name={`ic-${i}`}
                    suffix="%"
                    value={x.index}
                    onChange={(index) => set({ index })}
                    error={e(`arm.indexChanges.${i}.indexPercent`)}
                  />
                </>
              )}
            />
          </div>
        </div>
      ) : null}
      {form.rateMode !== 'fixed' ? (
        <div className="mt-4">
          <Text
            label="Compare with a fixed rate of"
            name="compareFixedRate"
            suffix="%"
            value={form.compareFixedRate}
            onChange={(compareFixedRate) => onChange({ compareFixedRate })}
            hint="Optional. Adds a fixed-rate loan to the comparison"
          />
        </div>
      ) : null}
    </Section>
  );
}

function PaymentBehaviour({ form, onChange }: Pick<EditorProps, 'form' | 'onChange'>) {
  return (
    <Choice
      legend="When the rate changes"
      name="rateChangePayment"
      value={form.rateChangePayment}
      onChange={(rateChangePayment) => onChange({ rateChangePayment })}
      options={[
        {
          value: 'recalculate',
          label: 'Recalculate the payment',
          hint: 'The loan still ends on time; the payment goes up or down.',
        },
        {
          value: 'keep',
          label: 'Keep the same payment',
          hint: 'The payoff date moves instead. A big rise can leave a large final payment.',
        },
      ]}
    />
  );
}

export function InterestOnlyEditor({ form, errors, onChange }: EditorProps) {
  return (
    <Section
      id="io"
      title="Interest-only period"
      intro="During this time the payment covers interest only and the balance does not go down. Afterwards the payment rises to repay the loan over the rest of the term."
    >
      <Text
        label="Interest-only months"
        name="interestOnlyMonths"
        numeric
        value={form.interestOnlyMonths}
        onChange={(interestOnlyMonths) => onChange({ interestOnlyMonths })}
        error={errors.interestOnlyMonths}
        hint="For example 120 for 10 years"
      />
    </Section>
  );
}

export function BalloonEditor({ form, errors, onChange }: EditorProps) {
  return (
    <Section
      id="balloon"
      title="Balloon loan"
      intro="The payment is set as if the loan ran for the amortization period, but the loan is due at the end of its term. Whatever is left is the balloon."
    >
      <div className="grid gap-3 sm:grid-cols-2">
        <Text
          label="Amortization period (years)"
          name="amortizationYears"
          numeric
          value={form.amortizationYears}
          onChange={(amortizationYears) => onChange({ amortizationYears, balloonAmount: '0' })}
          error={errors.amortizationYears}
          hint="Longer than the term, for example 30"
        />
        <p className="self-center text-sm text-muted">
          The balloon is due at the end of the loan term set in Loan basics (for example 7 years).
        </p>
      </div>
    </Section>
  );
}

export function NegAmEditor({ form, errors, onChange }: EditorProps) {
  return (
    <Section
      id="negam"
      title="Low starting payment"
      intro="Some loans let you pay less than the interest due. The unpaid interest is added to the balance, so you owe more over time (negative amortization)."
    >
      <Choice
        legend="Payment type"
        name="negAm"
        value={form.negAm}
        onChange={(negAm) => onChange({ negAm })}
        options={[
          { value: 'off', label: 'Fully amortizing payment' },
          {
            value: 'on',
            label: 'Start with a lower payment',
            hint: 'Payment option ARM or similar.',
          },
        ]}
      />
      {form.negAm === 'on' ? (
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <Text
            label="Starting payment"
            name="negAmStartPayment"
            prefix="$"
            value={form.negAmStartPayment}
            onChange={(negAmStartPayment) => onChange({ negAmStartPayment })}
            error={errors.negAmStartPayment}
          />
          <Text
            label="Yearly payment increase cap"
            name="negAmIncreaseCap"
            suffix="%"
            value={form.negAmIncreaseCap}
            onChange={(negAmIncreaseCap) => onChange({ negAmIncreaseCap })}
            error={errors.negAmIncreaseCap}
            hint="Often 7.5%"
          />
          <Text
            label="Balance cap"
            name="negAmBalanceCap"
            suffix="%"
            value={form.negAmBalanceCap}
            onChange={(negAmBalanceCap) => onChange({ negAmBalanceCap })}
            error={errors.negAmBalanceCap}
            hint="Of the original balance, often 110% to 125%"
          />
          <Text
            label="Recast every (months)"
            name="negAmRecastMonths"
            numeric
            value={form.negAmRecastMonths}
            onChange={(negAmRecastMonths) => onChange({ negAmRecastMonths })}
            error={errors.negAmRecastMonths}
            hint="Often 60"
          />
        </div>
      ) : null}
    </Section>
  );
}

export function RecastEditor({ form, errors, onChange }: EditorProps) {
  return (
    <Section
      id="recast"
      title="Recast lump sums"
      intro="Pay a lump sum toward principal, and your lender recalculates (recasts) the payment over the remaining term. The payoff date stays the same; the payment drops."
    >
      <ListEditor
        items={form.recasts}
        onChange={(recasts) => onChange({ recasts })}
        make={() => ({ date: form.firstPaymentDate, amount: '25000', fee: '250' })}
        addLabel="Add recast"
        max={10}
        empty="None yet. Add the lump sum, when you pay it and the lender's fee."
        itemLabel={(i) => `recast ${i + 1}`}
        render={(x, i, set) => (
          <>
            <DateInput
              label={`Recast ${i + 1} date`}
              value={x.date}
              onChange={(date) => set({ date })}
              error={errors[`recasts.${i}.date`]}
            />
            <Text
              label={`Recast ${i + 1} lump sum`}
              name={`rx-${i}`}
              prefix="$"
              value={x.amount}
              onChange={(amount) => set({ amount })}
              error={errors[`recasts.${i}.amount`]}
            />
            <Text
              label={`Recast ${i + 1} fee`}
              name={`rxf-${i}`}
              prefix="$"
              value={x.fee}
              onChange={(fee) => set({ fee })}
              error={errors[`recasts.${i}.fee`]}
              hint="Often $150 to $500"
            />
          </>
        )}
      />
    </Section>
  );
}

export function DeferralEditor({ form, errors, onChange }: EditorProps) {
  return (
    <Section
      id="deferral"
      title="Payment pauses (deferment or forbearance)"
      intro="No payments are due during a pause, and later payments move back. Interest is usually added to the balance at the end of the pause."
    >
      <ListEditor
        items={form.deferrals}
        onChange={(deferrals) => onChange({ deferrals })}
        make={() => ({
          startDate: form.firstPaymentDate,
          months: '6',
          interest: 'capitalize' as const,
        })}
        addLabel="Add payment pause"
        max={10}
        empty="None."
        itemLabel={(i) => `pause ${i + 1}`}
        render={(x, i, set) => (
          <>
            <DateInput
              label={`Pause ${i + 1} starts`}
              value={x.startDate}
              onChange={(startDate) => set({ startDate })}
              error={errors[`deferrals.${i}.startDate`]}
            />
            <Text
              label={`Pause ${i + 1} months`}
              name={`df-${i}`}
              numeric
              value={x.months}
              onChange={(months) => set({ months })}
              error={errors[`deferrals.${i}.months`]}
            />
            <Field label={`Pause ${i + 1} interest`}>
              {(p) => (
                <select
                  id={p.id}
                  value={x.interest}
                  onChange={(ev) => set({ interest: ev.target.value as 'capitalize' | 'waive' })}
                  className={inputClass(false)}
                >
                  <option value="capitalize">Added to the balance</option>
                  <option value="waive">Forgiven (subsidized)</option>
                </select>
              )}
            </Field>
          </>
        )}
      />
    </Section>
  );
}

export function StepsEditor({ form, errors, onChange }: EditorProps) {
  return (
    <Section
      id="steps"
      title="Custom payment amounts"
      intro="Set the payment from a given payment number on, for graduated or seasonal plans. If the payments do not repay the loan in time, the last one pays off the rest."
    >
      <ListEditor
        items={form.steps}
        onChange={(steps) => onChange({ steps })}
        make={() => ({
          fromPayment: String(
            (form.steps.length ? Number(form.steps.at(-1)!.fromPayment) + 12 : 1) || 1,
          ),
          amount: '1000',
        })}
        addLabel="Add payment change"
        max={60}
        empty="None. Payments are level."
        itemLabel={(i) => `payment change ${i + 1}`}
        render={(x, i, set) => (
          <>
            <Text
              label={`From payment number (change ${i + 1})`}
              name={`ps-${i}`}
              numeric
              value={x.fromPayment}
              onChange={(fromPayment) => set({ fromPayment })}
              error={errors[`paymentSteps.${i}.fromPayment`]}
            />
            <Text
              label={`Payment amount (change ${i + 1})`}
              name={`psa-${i}`}
              prefix="$"
              value={x.amount}
              onChange={(amount) => set({ amount })}
              error={errors[`paymentSteps.${i}.amount`]}
            />
          </>
        )}
      />
      {errors.paymentSteps ? (
        <p role="alert" className="mt-2 text-xs font-medium text-error-ink">
          {errors.paymentSteps}
        </p>
      ) : null}
    </Section>
  );
}

export function PaymentDatesEditor({ form, errors, onChange }: EditorProps) {
  return (
    <Section
      id="dates"
      title="Pay early or late"
      intro="With daily simple interest, interest is charged for the days since your last payment. Paying a few days late costs more interest; paying early saves some."
    >
      <ListEditor
        items={form.paymentDates}
        onChange={(paymentDates) => onChange({ paymentDates })}
        make={() => ({
          paymentNumber: String(form.paymentDates.length + 1),
          date: form.firstPaymentDate,
        })}
        addLabel="Move a payment"
        max={600}
        empty="All payments on their due dates."
        itemLabel={(i) => `moved payment ${i + 1}`}
        render={(x, i, set) => (
          <>
            <Text
              label={`Payment number (move ${i + 1})`}
              name={`pd-${i}`}
              numeric
              value={x.paymentNumber}
              onChange={(paymentNumber) => set({ paymentNumber })}
              error={errors[`paymentDateChanges.${i}.paymentNumber`]}
            />
            <DateInput
              label={`Date actually paid (move ${i + 1})`}
              value={x.date}
              onChange={(date) => set({ date })}
              error={errors[`paymentDateChanges.${i}.date`]}
            />
          </>
        )}
      />
      {errors.paymentDateChanges ? (
        <p role="alert" className="mt-2 text-xs font-medium text-error-ink">
          {errors.paymentDateChanges}
        </p>
      ) : null}
    </Section>
  );
}
