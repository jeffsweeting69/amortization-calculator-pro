'use client';

import { d, money } from '@acp/engine';
import { useMemo } from 'react';
import { DateInput, Text } from '@/components/advanced/Editors';
import { Field, inputClass } from '@/components/calculator/Field';
import type { FormState } from '@/lib/form';
import { formatDate, formatMoney } from '@/lib/format';
import {
  EMPTY_SCENARIO,
  evaluateScenario,
  packScenarios,
  quickScenarios,
  unpackScenarios,
  type WhatIfScenario,
} from '@/lib/whatif';

const card = 'rounded-3xl border border-border-button-default bg-background-primary-default p-5';
const button =
  'rounded-lg border border-border-button-default bg-background-primary-default text-text-primary shadow-xs hover:border-border-button-hover hover:bg-background-primary-hover px-3 py-1 text-body-medium disabled:opacity-50';
const cell = 'px-2 py-1.5';
const MAX = 12;

/**
 * What-if lab: scenarios are copies of the loan with changes applied. Editing a scenario never
 * touches the loan itself. Scenarios live in the page address, so a bookmark or a shared link keeps
 * them; nothing is stored anywhere else.
 */
export function WhatIfLab({
  form,
  packed,
  onChange,
}: {
  form: FormState;
  packed: string;
  onChange: (packed: string) => void;
}) {
  const scenarios = useMemo(() => unpackScenarios(packed), [packed]);
  const set = (list: WhatIfScenario[]) => onChange(packScenarios(list.slice(0, MAX)));
  const update = (i: number, patch: Partial<WhatIfScenario>) =>
    set(scenarios.map((s, j) => (j === i ? { ...s, ...patch } : s)));
  const original = useMemo(() => evaluateScenario(form, EMPTY_SCENARIO), [form]);
  const outcomes = useMemo(
    () => scenarios.map((s) => evaluateScenario(form, s)),
    [form, scenarios],
  );
  const quick = quickScenarios(form);

  return (
    <div className="flex flex-col gap-5">
      <section className={card} aria-labelledby="lab-heading">
        <h2 id="lab-heading" className="text-title-3-semibold text-text-primary">
          Try a change
        </h2>
        <p className="mt-1 text-sm text-muted">
          Each scenario is a copy of your loan with the changes you choose. Your loan itself never
          changes. Scenarios are kept in this page&apos;s address, so bookmark or share the link to
          keep them.
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          {quick.map((q) => (
            <button
              key={q.name}
              type="button"
              className={button}
              disabled={scenarios.length >= MAX}
              onClick={() => set([...scenarios, q])}
            >
              {q.name}
            </button>
          ))}
          <button
            type="button"
            className={button}
            disabled={scenarios.length >= MAX}
            onClick={() =>
              set([...scenarios, { ...EMPTY_SCENARIO, name: `Scenario ${scenarios.length + 1}` }])
            }
          >
            New blank scenario
          </button>
        </div>
      </section>

      {scenarios.length ? (
        <section className={card} aria-labelledby="compare-heading">
          <div className="flex items-baseline justify-between gap-3">
            <h2 id="compare-heading" className="text-title-3-semibold text-text-primary">
              Scenarios compared
            </h2>
            <button
              type="button"
              onClick={() => set([])}
              className="text-sm font-medium text-primary underline-offset-2 hover:underline"
            >
              Restore the original loan only
            </button>
          </div>
          <div
            className="relative mt-3 overflow-x-auto"
            tabIndex={0}
            role="region"
            aria-label="Scenarios compared, scrollable"
          >
            <table
              className="w-full min-w-[44rem] border-collapse text-right text-sm"
              data-testid="whatif-table"
            >
              <caption className="sr-only">Your loan and each scenario</caption>
              <thead className="text-xs text-muted">
                <tr>
                  <th scope="col" className={`${cell} text-left font-medium`}>
                    Scenario
                  </th>
                  <th scope="col" className={`${cell} font-medium`}>
                    Payment
                  </th>
                  <th scope="col" className={`${cell} font-medium`}>
                    Total interest
                  </th>
                  <th scope="col" className={`${cell} font-medium`}>
                    Interest saved
                  </th>
                  <th scope="col" className={`${cell} font-medium`}>
                    Total cost
                  </th>
                  <th scope="col" className={`${cell} font-medium`}>
                    Paid off
                  </th>
                </tr>
              </thead>
              <tbody className="num">
                {[
                  { name: 'Your loan as it is', o: original },
                  ...scenarios.map((s, i) => ({
                    name: s.name || `Scenario ${i + 1}`,
                    o: outcomes[i]!,
                  })),
                ].map(({ name, o }, i) => (
                  <tr
                    key={i}
                    className={`border-t border-border-button-default ${i === 0 ? 'bg-background' : ''}`}
                  >
                    <th scope="row" className={`${cell} text-left font-sans font-medium`}>
                      {name}
                    </th>
                    {o.ok ? (
                      <>
                        <td className={cell}>
                          {formatMoney(o.payment)}
                          {o.paymentAfterRefinance ? (
                            <span className="block text-xs text-muted">
                              then {formatMoney(o.paymentAfterRefinance)}
                            </span>
                          ) : null}
                        </td>
                        <td className={cell}>{formatMoney(o.totalInterest)}</td>
                        <td className={cell}>
                          {i === 0 || !original.ok
                            ? '—'
                            : formatMoney(money(d(original.totalInterest).minus(o.totalInterest)))}
                        </td>
                        <td className={cell}>{formatMoney(o.totalCost)}</td>
                        <td className={cell}>{formatDate(o.payoffDate)}</td>
                      </>
                    ) : (
                      <td colSpan={5} className={`${cell} text-left font-sans text-error-ink`}>
                        {o.errors.map((e) => e.message).join('. ')}
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ) : (
        <p className="rounded-3xl border border-dashed border-border-button-default p-5 text-sm text-muted">
          Choose a quick test above, or start a blank scenario.
        </p>
      )}

      {scenarios.map((s, i) => (
        <section key={i} className={card} aria-label={`Scenario ${i + 1}: ${s.name}`}>
          <div className="grid gap-3 sm:grid-cols-2">
            <Text
              label={`Scenario ${i + 1} name`}
              name={`wn-${i}`}
              value={s.name}
              onChange={(name) => update(i, { name })}
            />
          </div>
          <div className="mt-3 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            <Text
              label="Extra on every payment"
              name={`wx-${i}`}
              prefix="$"
              value={s.extraPayment}
              onChange={(extraPayment) => update(i, { extraPayment })}
            />
            <Text
              label="Lump sum"
              name={`wl-${i}`}
              prefix="$"
              value={s.lumpAmount}
              onChange={(lumpAmount) => update(i, { lumpAmount })}
            />
            <DateInput
              label="Lump sum date"
              value={s.lumpDate}
              onChange={(lumpDate) => update(i, { lumpDate })}
            />
            <Text
              label="Extra once a year"
              name={`wa-${i}`}
              prefix="$"
              value={s.annualExtra === 'payment' ? '' : s.annualExtra}
              hint={s.annualExtra === 'payment' ? 'One extra regular payment a year' : undefined}
              onChange={(annualExtra) => update(i, { annualExtra })}
            />
            <Text
              label="Interest rate"
              name={`wr-${i}`}
              suffix="%"
              value={s.rate}
              onChange={(rate) => update(i, { rate })}
              hint={`Yours: ${form.rate}%`}
            />
            <Text
              label="Term (years)"
              name={`wt-${i}`}
              numeric
              value={s.termYears}
              onChange={(termYears) => update(i, { termYears })}
              hint={`Yours: ${form.termYears}`}
            />
            <Field label="Biweekly payments">
              {(p) => (
                <select
                  id={p.id}
                  value={s.biweekly}
                  onChange={(e) => update(i, { biweekly: e.target.value === 'yes' ? 'yes' : '' })}
                  className={inputClass(false)}
                >
                  <option value="">No</option>
                  <option value="yes">Yes, half the payment every two weeks</option>
                </select>
              )}
            </Field>
            <Text
              label="Refinance after (years)"
              name={`wf-${i}`}
              numeric
              value={s.refiAfterYears}
              onChange={(refiAfterYears) => update(i, { refiAfterYears })}
            />
            {s.refiAfterYears.trim() ? (
              <>
                <Text
                  label="New rate"
                  name={`wfr-${i}`}
                  suffix="%"
                  value={s.refiRate}
                  onChange={(refiRate) => update(i, { refiRate })}
                />
                <Text
                  label="New term (years)"
                  name={`wft-${i}`}
                  numeric
                  value={s.refiTermYears}
                  onChange={(refiTermYears) => update(i, { refiTermYears })}
                />
                <Text
                  label="Refinance costs"
                  name={`wfc-${i}`}
                  prefix="$"
                  value={s.refiCosts}
                  onChange={(refiCosts) => update(i, { refiCosts })}
                />
              </>
            ) : null}
          </div>
          <div className="mt-3 flex flex-wrap gap-4 text-sm">
            <button
              type="button"
              className="font-medium text-primary underline-offset-2 hover:underline"
              disabled={scenarios.length >= MAX}
              onClick={() =>
                set([
                  ...scenarios.slice(0, i + 1),
                  { ...s, name: `${s.name} (copy)` },
                  ...scenarios.slice(i + 1),
                ])
              }
            >
              Duplicate scenario {i + 1}
            </button>
            <button
              type="button"
              className="font-medium text-primary underline-offset-2 hover:underline"
              onClick={() => update(i, { ...EMPTY_SCENARIO, name: s.name })}
            >
              Clear changes in scenario {i + 1}
            </button>
            <button
              type="button"
              className="font-medium text-error-ink underline-offset-2 hover:underline"
              onClick={() => set(scenarios.filter((_, j) => j !== i))}
            >
              Delete scenario {i + 1}
            </button>
          </div>
        </section>
      ))}
    </div>
  );
}
