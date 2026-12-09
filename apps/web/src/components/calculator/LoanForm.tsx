'use client';

import { FREQUENCIES, LOAN_TYPES, type Frequency, type LoanType } from '@acp/engine';
import { AffixInput, Field, inputClass } from './Field';
import { LOAN_TYPE_PRESETS, type FormState } from '@/lib/form';

interface LoanFormProps {
  form: FormState;
  errors: Partial<Record<keyof FormState, string>>;
  onChange: (patch: Partial<FormState>) => void;
}

const card = 'rounded-xl border border-border bg-surface p-5 shadow-xs';

export function LoanForm({ form, errors, onChange }: LoanFormProps) {
  const set =
    <K extends keyof FormState>(key: K) =>
    (value: FormState[K]) =>
      onChange({ [key]: value } as Partial<FormState>);

  const money = (key: keyof FormState, label: string, hint?: string) => (
    <Field label={label} hint={hint} error={errors[key]}>
      {(p) => (
        <AffixInput
          {...p}
          name={key}
          prefix="$"
          value={String(form[key])}
          onChange={set(key) as (v: string) => void}
        />
      )}
    </Field>
  );

  return (
    <form
      className="flex flex-col gap-5"
      onSubmit={(e) => e.preventDefault()}
      aria-label="Loan details"
      noValidate
    >
      <section className={card} aria-labelledby="basics-heading">
        <h2 id="basics-heading" className="mb-4 text-base font-semibold">
          Loan basics
        </h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Loan name" hint="Optional, for your reports">
            {(p) => (
              <input
                id={p.id}
                name="name"
                type="text"
                maxLength={80}
                value={form.name}
                onChange={(e) => onChange({ name: e.target.value })}
                className={inputClass(false)}
                aria-describedby={p.describedBy}
              />
            )}
          </Field>
          <Field label="Loan type" hint="Sets a typical term; you can change it">
            {(p) => (
              <select
                id={p.id}
                name="loanType"
                value={form.loanType}
                aria-describedby={p.describedBy}
                onChange={(e) => {
                  const loanType = e.target.value as LoanType;
                  onChange({
                    loanType,
                    termYears: String(LOAN_TYPE_PRESETS[loanType].termYears),
                    termExtraMonths: '0',
                  });
                }}
                className={inputClass(false)}
              >
                {LOAN_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {LOAN_TYPE_PRESETS[t].label}
                  </option>
                ))}
              </select>
            )}
          </Field>
          {money('loanAmount', 'Loan amount or price', 'Before any down payment')}
          {money('downPayment', 'Down payment')}
          <Field
            label="Interest rate (note rate)"
            hint="The rate on your loan contract"
            error={errors.rate}
          >
            {(p) => (
              <AffixInput {...p} name="rate" suffix="%" value={form.rate} onChange={set('rate')} />
            )}
          </Field>
          <Field
            label="APR, if your lender quoted one"
            hint="Optional. We compare it with the APR we compute"
            error={errors.statedApr}
          >
            {(p) => (
              <AffixInput
                {...p}
                name="statedApr"
                suffix="%"
                value={form.statedApr}
                onChange={set('statedApr')}
              />
            )}
          </Field>
          <fieldset className="sm:col-span-2">
            <legend className="mb-1 text-sm font-medium">Loan term</legend>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Years" error={errors.termYears}>
                {(p) => (
                  <AffixInput
                    {...p}
                    name="termYears"
                    inputMode="numeric"
                    value={form.termYears}
                    onChange={set('termYears')}
                  />
                )}
              </Field>
              <Field label="Months" error={errors.termExtraMonths}>
                {(p) => (
                  <AffixInput
                    {...p}
                    name="termExtraMonths"
                    inputMode="numeric"
                    value={form.termExtraMonths}
                    onChange={set('termExtraMonths')}
                  />
                )}
              </Field>
            </div>
          </fieldset>
        </div>
      </section>

      <section className={card} aria-labelledby="dates-heading">
        <h2 id="dates-heading" className="mb-4 text-base font-semibold">
          Dates and payments
        </h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Loan start date" hint="When the loan is funded" error={errors.startDate}>
            {(p) => (
              <input
                id={p.id}
                name="startDate"
                type="date"
                value={form.startDate}
                aria-describedby={p.describedBy}
                aria-invalid={p.invalid || undefined}
                onChange={(e) => onChange({ startDate: e.target.value })}
                className={inputClass(p.invalid)}
              />
            )}
          </Field>
          <Field
            label="First payment date"
            hint="Later payments are due on the same day"
            error={errors.firstPaymentDate}
          >
            {(p) => (
              <input
                id={p.id}
                name="firstPaymentDate"
                type="date"
                value={form.firstPaymentDate}
                aria-describedby={p.describedBy}
                aria-invalid={p.invalid || undefined}
                onChange={(e) => onChange({ firstPaymentDate: e.target.value })}
                className={inputClass(p.invalid)}
              />
            )}
          </Field>
          <Field label="Payment frequency" error={errors.frequency}>
            {(p) => (
              <select
                id={p.id}
                name="frequency"
                value={form.frequency}
                aria-describedby={p.describedBy}
                onChange={(e) => onChange({ frequency: e.target.value as Frequency })}
                className={inputClass(p.invalid)}
              >
                {(Object.keys(FREQUENCIES) as Frequency[]).map((f) => (
                  <option key={f} value={f}>
                    {FREQUENCIES[f].label}
                  </option>
                ))}
              </select>
            )}
          </Field>
          <Field
            label="Grace period (months)"
            hint="No payments due; interest is added to the balance"
            error={errors.gracePeriodMonths}
          >
            {(p) => (
              <AffixInput
                {...p}
                name="gracePeriodMonths"
                inputMode="numeric"
                value={form.gracePeriodMonths}
                onChange={set('gracePeriodMonths')}
              />
            )}
          </Field>
        </div>
      </section>

      <section className={card} aria-labelledby="fees-heading">
        <h2 id="fees-heading" className="mb-4 text-base font-semibold">
          Fees and balloon
        </h2>
        <div className="grid gap-4 sm:grid-cols-2">
          {money(
            'originationFees',
            'Fees paid at closing',
            'Origination and other prepaid finance charges',
          )}
          {money('financedFees', 'Fees added to the loan', 'Financed into the balance')}
          {money(
            'balloonAmount',
            'Balloon payment',
            'Lump sum due with the last payment; 0 for none',
          )}
        </div>
      </section>

      <details className={card}>
        <summary className="cursor-pointer text-base font-semibold">
          Interest method and rounding
        </summary>
        <p className="mt-2 text-sm text-muted">
          Lenders differ. Match these to your loan documents for the closest estimate.
        </p>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <Field label="Interest accrual method" error={errors.accrualMethod}>
            {(p) => (
              <select
                id={p.id}
                name="accrualMethod"
                value={form.accrualMethod}
                aria-describedby={p.describedBy}
                aria-invalid={p.invalid || undefined}
                onChange={(e) =>
                  onChange({ accrualMethod: e.target.value as FormState['accrualMethod'] })
                }
                className={inputClass(p.invalid)}
              >
                <option value="standard">Standard (equal periods; most mortgages)</option>
                <option value="monthly-30-360">Monthly accrual, 30/360 dates</option>
                <option value="actual-days">Actual days between payment dates</option>
                <option value="daily-simple">
                  Daily simple interest (auto and personal loans)
                </option>
              </select>
            )}
          </Field>
          <Field label="Day count" hint="Used by the actual-days method">
            {(p) => (
              <select
                id={p.id}
                name="dayCount"
                value={form.dayCount}
                aria-describedby={p.describedBy}
                disabled={
                  form.accrualMethod !== 'actual-days' && form.accrualMethod !== 'daily-simple'
                }
                onChange={(e) => onChange({ dayCount: e.target.value as FormState['dayCount'] })}
                className={`${inputClass(false)} disabled:opacity-60`}
              >
                <option value="actual/365">Actual/365</option>
                <option value="actual/360">Actual/360</option>
                <option value="actual/actual">Actual/Actual</option>
                <option value="30/360">30/360</option>
              </select>
            )}
          </Field>
          <Field label="Interest rounding">
            {(p) => (
              <select
                id={p.id}
                name="interestRounding"
                value={form.interestRounding}
                onChange={(e) =>
                  onChange({ interestRounding: e.target.value as FormState['interestRounding'] })
                }
                className={inputClass(false)}
              >
                <option value="half-up">Nearest cent, halves up</option>
                <option value="half-even">Nearest cent, halves to even</option>
                <option value="up">Always up</option>
                <option value="down">Always down</option>
              </select>
            )}
          </Field>
          <Field label="Payment rounding">
            {(p) => (
              <select
                id={p.id}
                name="paymentRounding"
                value={form.paymentRounding}
                onChange={(e) =>
                  onChange({ paymentRounding: e.target.value as FormState['paymentRounding'] })
                }
                className={inputClass(false)}
              >
                <option value="nearest">Nearest cent</option>
                <option value="up">Up to the next cent</option>
              </select>
            )}
          </Field>
        </div>
      </details>
    </form>
  );
}
