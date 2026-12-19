'use client';

import { FREQUENCIES, LOAN_TYPES, type Frequency, type LoanType } from '@acp/engine';
import {
  RiArrowDownSLine,
  RiCalendarLine,
  RiFileList3Line,
  RiPriceTag3Line,
  RiSettings3Line,
} from '@remixicon/react';
import { BoardCardTitle, BoardIconTile, NativeField, TextInput, boardCard } from './BoardFields';
import { LOAN_TYPE_PRESETS, withFirstPaymentKept, type FormState } from '@/lib/form';
import { cx } from '@/utils/cx';

interface LoanFormProps {
  form: FormState;
  errors: Partial<Record<keyof FormState, string>>;
  onChange: (patch: Partial<FormState>) => void;
}

const card = boardCard;

export function LoanForm({ form, errors, onChange }: LoanFormProps) {
  const set =
    <K extends keyof FormState>(key: K) =>
    (value: FormState[K]) =>
      onChange({ [key]: value } as Partial<FormState>);

  const money = (key: keyof FormState, label: string, hint?: string) => (
    <TextInput
      label={label}
      hint={hint}
      error={errors[key]}
      name={key}
      prefix="$"
      value={String(form[key])}
      onChange={set(key) as (v: string) => void}
    />
  );

  return (
    <form
      className="flex flex-col gap-5"
      onSubmit={(e) => e.preventDefault()}
      aria-label="Loan details"
      noValidate
    >
      <section className={card} aria-labelledby="basics-heading">
        <BoardCardTitle id="basics-heading" icon={RiFileList3Line}>
          Loan basics
        </BoardCardTitle>
        <div className="grid gap-4 sm:grid-cols-2">
          <TextInput
            label="Loan name"
            hint="Optional, for your reports"
            name="name"
            inputMode="text"
            numeric={false}
            maxLength={80}
            value={form.name}
            onChange={(v) => onChange({ name: v })}
          />
          <NativeField label="Loan type" hint="Sets a typical term; you can change it">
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
                className={p.className}
              >
                {LOAN_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {LOAN_TYPE_PRESETS[t].label}
                  </option>
                ))}
              </select>
            )}
          </NativeField>
          {money('loanAmount', 'Loan amount or price', 'Before any down payment')}
          {money('downPayment', 'Down payment')}
          <TextInput
            label="Interest rate (note rate)"
            hint="The rate on your loan contract"
            error={errors.rate}
            name="rate"
            suffix="%"
            value={form.rate}
            onChange={set('rate')}
          />
          <TextInput
            label="APR, if your lender quoted one"
            hint="Optional. We compare it with the APR we compute"
            error={errors.statedApr}
            name="statedApr"
            suffix="%"
            value={form.statedApr}
            onChange={set('statedApr')}
          />
          <fieldset className="sm:col-span-2">
            <legend className="mb-1 text-body-medium text-text-primary">Loan term</legend>
            <div className="grid grid-cols-2 gap-3">
              <TextInput
                label="Years"
                error={errors.termYears}
                name="termYears"
                inputMode="numeric"
                value={form.termYears}
                onChange={set('termYears')}
              />
              <TextInput
                label="Months"
                error={errors.termExtraMonths}
                name="termExtraMonths"
                inputMode="numeric"
                value={form.termExtraMonths}
                onChange={set('termExtraMonths')}
              />
            </div>
          </fieldset>
        </div>
      </section>

      <section className={card} aria-labelledby="dates-heading">
        <BoardCardTitle id="dates-heading" icon={RiCalendarLine}>
          Dates and payments
        </BoardCardTitle>
        <div className="grid gap-4 sm:grid-cols-2">
          <NativeField
            label="Loan start date"
            hint="When the loan is funded"
            error={errors.startDate}
          >
            {(p) => (
              <input
                id={p.id}
                name="startDate"
                type="date"
                value={form.startDate}
                aria-describedby={p.describedBy}
                aria-invalid={p.invalid || undefined}
                onChange={(e) =>
                  onChange(withFirstPaymentKept(form, { startDate: e.target.value }))
                }
                className={p.className}
              />
            )}
          </NativeField>
          <NativeField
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
                className={p.className}
              />
            )}
          </NativeField>
          <NativeField label="Payment frequency" error={errors.frequency}>
            {(p) => (
              <select
                id={p.id}
                name="frequency"
                value={form.frequency}
                aria-describedby={p.describedBy}
                onChange={(e) =>
                  onChange(withFirstPaymentKept(form, { frequency: e.target.value as Frequency }))
                }
                className={p.className}
              >
                {(Object.keys(FREQUENCIES) as Frequency[]).map((f) => (
                  <option key={f} value={f}>
                    {FREQUENCIES[f].label}
                  </option>
                ))}
              </select>
            )}
          </NativeField>
          <TextInput
            label="Grace period (months)"
            hint="No payments due; interest is added to the balance"
            error={errors.gracePeriodMonths}
            name="gracePeriodMonths"
            inputMode="numeric"
            value={form.gracePeriodMonths}
            onChange={set('gracePeriodMonths')}
          />
        </div>
      </section>

      <section className={card} aria-labelledby="fees-heading">
        <BoardCardTitle id="fees-heading" icon={RiPriceTag3Line}>
          Fees and balloon
        </BoardCardTitle>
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

      <details className={cx(card, 'group')}>
        <summary className="flex cursor-pointer list-none items-center gap-2.5 text-title-3-semibold text-text-primary [&::-webkit-details-marker]:hidden">
          <BoardIconTile icon={RiSettings3Line} />
          <span className="flex-1">Interest method and rounding</span>
          <RiArrowDownSLine
            className="size-5 shrink-0 text-foreground-icon-tertiary transition-transform group-open:rotate-180"
            aria-hidden
          />
        </summary>
        <p className="mt-2 text-body-2-regular text-text-secondary">
          Lenders differ. Match these to your loan documents for the closest estimate.
        </p>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <NativeField label="Interest accrual method" error={errors.accrualMethod}>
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
                className={p.className}
              >
                <option value="standard">Standard (equal periods; most mortgages)</option>
                <option value="monthly-30-360">Monthly accrual, 30/360 dates</option>
                <option value="actual-days">Actual days between payment dates</option>
                <option value="daily-simple">
                  Daily simple interest (auto and personal loans)
                </option>
              </select>
            )}
          </NativeField>
          <NativeField
            label="Day count"
            hint="Used by the actual-days method"
            disabled={form.accrualMethod !== 'actual-days' && form.accrualMethod !== 'daily-simple'}
          >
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
                className={p.className}
              >
                <option value="actual/365">Actual/365</option>
                <option value="actual/360">Actual/360</option>
                <option value="actual/actual">Actual/Actual</option>
                <option value="30/360">30/360</option>
              </select>
            )}
          </NativeField>
          <NativeField label="Interest rounding">
            {(p) => (
              <select
                id={p.id}
                name="interestRounding"
                value={form.interestRounding}
                onChange={(e) =>
                  onChange({ interestRounding: e.target.value as FormState['interestRounding'] })
                }
                className={p.className}
              >
                <option value="half-up">Nearest cent, halves up</option>
                <option value="half-even">Nearest cent, halves to even</option>
                <option value="up">Always up</option>
                <option value="down">Always down</option>
              </select>
            )}
          </NativeField>
          <NativeField label="Payment rounding">
            {(p) => (
              <select
                id={p.id}
                name="paymentRounding"
                value={form.paymentRounding}
                onChange={(e) =>
                  onChange({ paymentRounding: e.target.value as FormState['paymentRounding'] })
                }
                className={p.className}
              >
                <option value="nearest">Nearest cent</option>
                <option value="up">Up to the next cent</option>
              </select>
            )}
          </NativeField>
        </div>
      </details>
    </form>
  );
}
