'use client';

import { FREQUENCIES, type LoanResult } from '@acp/engine';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { useDeferredValue, useMemo, type ReactNode } from 'react';
import { ComparisonPanel } from '@/components/extras/ComparisonPanel';
import { ExtrasEditor } from '@/components/extras/ExtrasEditor';
import { ExportPanel } from '@/components/reports/ExportPanel';
import { ScheduleExplorer } from '@/components/schedule/ScheduleExplorer';
import {
  ArmAdjustmentsTable,
  PaymentChangesTable,
  ScenarioTable,
  StructuresNotice,
} from '@/components/advanced/AdvancedResults';
import {
  BalloonEditor,
  DeferralEditor,
  InterestOnlyEditor,
  NegAmEditor,
  PaymentDatesEditor,
  RateEditor,
  RecastEditor,
  StepsEditor,
  type EditorProps,
} from '@/components/advanced/Editors';
import {
  AprNote,
  DownPaymentTable,
  FrequencyTable,
  HousingEditor,
  HousingResults,
  InterestPanel,
  TargetEditor,
  TargetResult,
} from '@/components/analysis/WorkspacePanels';
import { WhatIfLab } from '@/components/analysis/WhatIfLab';
import { compareScenarios, variantPreset, type AdvancedVariant } from '@/lib/advanced';
import { addMonths } from '@acp/engine';
import { errorsByField, structuresInUse, type FormState } from '@/lib/form';
import { formatMoney } from '@/lib/format';
import { LoanForm } from './LoanForm';
import {
  BalanceLookup,
  FirstPaymentBreakdown,
  Methodology,
  PaymentHero,
  RateComparison,
  SummaryGrid,
} from './Results';
import { useLoanWorkspace } from './useLoanWorkspace';

// Charts load after the numbers, so the first view stays fast.
const LoanCharts = dynamic(
  () => import('@/components/charts/LoanCharts').then((m) => m.LoanCharts),
  {
    ssr: false,
    loading: () => <p className="text-sm text-muted">Loading charts…</p>,
  },
);

/** Which calculator page this is. Every page shares the same loan, engine and URL state. */
export type AnalysisVariant =
  'mortgage' | 'down-payment' | 'interest' | 'balance' | 'apr' | 'frequency' | 'target' | 'what-if';

export type WorkspaceVariant =
  'loan' | 'schedule' | 'extra' | 'reports' | AdvancedVariant | AnalysisVariant;

interface PanelContext {
  form: FormState;
  result: LoanResult;
  original: LoanResult | null;
  wi: string;
  setWi: (v: string) => void;
}

/** Phase 4 pages built on the shared workspace: their own inputs and a lead panel of results. */
const ANALYSIS: Record<
  AnalysisVariant,
  {
    editors: ((p: EditorProps) => ReactNode)[];
    panel: (c: PanelContext) => ReactNode;
    preset?: (first: string) => Partial<FormState>;
    /** Hide the full results below the panel (the what-if lab has its own comparison). */
    compact?: boolean;
  }
> = {
  mortgage: {
    editors: [HousingEditor],
    panel: (c) => <HousingResults form={c.form} result={c.result} original={c.original} />,
    preset: () => ({ downPayment: '40000' }),
  },
  'down-payment': {
    editors: [HousingEditor],
    panel: (c) => (
      <>
        <DownPaymentTable form={c.form} />
        <HousingResults form={c.form} result={c.result} original={c.original} />
      </>
    ),
    preset: () => ({ downPayment: '40000' }),
  },
  interest: { editors: [], panel: (c) => <InterestPanel result={c.result} /> },
  balance: {
    editors: [],
    panel: (c) => <BalanceLookup key={c.result.summary.numberOfPayments} result={c.result} />,
  },
  apr: {
    editors: [],
    panel: (c) => (
      <>
        <RateComparison result={c.result} />
        <AprNote result={c.result} />
      </>
    ),
    preset: () => ({ originationFees: '6000' }),
  },
  frequency: { editors: [], panel: (c) => <FrequencyTable form={c.form} /> },
  target: {
    editors: [TargetEditor],
    panel: (c) => <TargetResult form={c.form} />,
    preset: (first) => ({ targetDate: addMonths(first, 12 * 20 - 1) }),
  },
  'what-if': {
    editors: [],
    panel: (c) => <WhatIfLab form={c.form} packed={c.wi} onChange={c.setWi} />,
    compact: true,
  },
};

const isAnalysis = (v: WorkspaceVariant): v is AnalysisVariant => v in ANALYSIS;

const ADVANCED: Record<
  AdvancedVariant,
  { editors: ((p: EditorProps) => ReactNode)[]; handles: string[]; compareTitle: string }
> = {
  variable: {
    editors: [RateEditor],
    handles: ['rate changes', 'adjustable rate'],
    compareTitle: 'Adjustable or fixed?',
  },
  'interest-only': {
    editors: [InterestOnlyEditor],
    handles: ['interest-only period'],
    compareTitle: 'Interest-only or repaid from the start?',
  },
  balloon: {
    editors: [BalloonEditor],
    handles: ['balloon'],
    compareTitle: 'Balloon or fully repaid?',
  },
  recast: { editors: [RecastEditor], handles: [], compareTitle: 'Recast, prepay, or neither?' },
  negam: {
    editors: [NegAmEditor],
    handles: ['negative amortization'],
    compareTitle: 'Low starting payment or full payment?',
  },
  daily: {
    editors: [DailyInterestEditor, PaymentDatesEditor],
    handles: ['daily simple interest'],
    compareTitle: 'On time or on your dates?',
  },
  custom: {
    editors: [DeferralEditor, StepsEditor],
    handles: ['deferment', 'custom payments'],
    compareTitle: 'With and without your changes',
  },
};

const isAdvanced = (v: WorkspaceVariant): v is AdvancedVariant => v in ADVANCED;

function DailyInterestEditor({ form, onChange }: EditorProps) {
  if (form.accrualMethod === 'daily-simple') return null;
  return (
    <div className="rounded-3xl border border-warning bg-warning/10 p-5 text-sm">
      <p>This page is for loans that charge daily simple interest, like most auto loans.</p>
      <button
        type="button"
        onClick={() =>
          onChange({ accrualMethod: 'daily-simple', dayCount: 'actual/365' } as Partial<FormState>)
        }
        className="mt-3 rounded-lg bg-primary px-3 py-1.5 font-medium text-white"
      >
        Use daily simple interest
      </button>
    </div>
  );
}

const PAGE_LINKS: { variant: WorkspaceVariant; href: string; label: string }[] = [
  { variant: 'loan', href: '/loan-calculator/', label: 'Loan calculator' },
  { variant: 'schedule', href: '/amortization-schedule/', label: 'Amortization schedule' },
  { variant: 'extra', href: '/extra-payment-calculator/', label: 'Extra payments' },
  { variant: 'reports', href: '/reports/', label: 'Reports and downloads' },
  { variant: 'variable', href: '/calculators/', label: 'Advanced calculators' },
];

function Collapsible({
  title,
  open,
  children,
}: {
  title: string;
  open?: boolean;
  children: ReactNode;
}) {
  return (
    <details open={open} className="mt-5 rounded-3xl border border-border-button-default bg-background-primary-default">
      <summary className="cursor-pointer px-5 py-4 text-title-3-semibold text-text-primary">{title}</summary>
      <div className="px-2 pb-2">{children}</div>
    </details>
  );
}

/**
 * The calculator workspace. Every keystroke recalculates through the shared engine; nothing is
 * sent anywhere. The loan lives in the page URL, so the links between pages keep the same loan.
 */
export function LoanCalculator({
  variant = 'loan',
  example,
}: {
  variant?: WorkspaceVariant;
  /** Starting values when the address has no loan (landing pages for a loan type). */
  example?: Partial<FormState>;
}) {
  const withPrepayments = variant !== 'loan';
  const advanced = isAdvanced(variant) ? ADVANCED[variant] : null;
  const analysis = isAnalysis(variant) ? ANALYSIS[variant] : null;
  const {
    form,
    search,
    scenario,
    update,
    reset,
    extras: urlExtras,
    setExtra,
  } = useLoanWorkspace(
    withPrepayments,
    isAdvanced(variant)
      ? (first) => variantPreset(variant, first)
      : (analysis?.preset ?? (example ? () => example : undefined)),
  );
  const deferred = useDeferredValue(form);
  const scenarios = useMemo(
    () => (isAdvanced(variant) ? compareScenarios(variant, deferred) : null),
    [variant, deferred],
  );
  const otherStructures = structuresInUse(form).filter((l) => !advanced?.handles.includes(l));
  const { outcome, original, comparison } = scenario;
  const errors = outcome.ok ? {} : errorsByField(outcome.errors);
  const hasChanges = Boolean(comparison);

  const extras = (
    <ExtrasEditor
      form={form}
      errors={errors}
      onChange={update}
      acceleratedPayment={scenario.acceleratedPayment}
      strategyNote={scenario.strategyNote}
    />
  );

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-6 pb-16 lg:grid-cols-[minmax(0,26rem)_minmax(0,1fr)] lg:pb-0">
      <div className="no-print">
        <LoanForm form={form} errors={errors} onChange={update} />
        {(advanced?.editors ?? analysis?.editors ?? []).length
          ? (advanced?.editors ?? analysis!.editors).map((Editor, i) => (
              <div key={i} className="mt-5">
                <Editor form={form} errors={errors} onChange={update} />
              </div>
            ))
          : null}
        {variant === 'extra' ? <div className="mt-5">{extras}</div> : null}
        {variant === 'schedule' || variant === 'reports' ? (
          <Collapsible
            title="Extra payments (optional)"
            open={form.recurring.length + form.lumpSums.length > 0 || form.strategy !== 'none'}
          >
            {extras}
          </Collapsible>
        ) : null}
        <button
          type="button"
          onClick={reset}
          className="mt-3 text-sm font-medium text-primary underline-offset-2 hover:underline"
        >
          Reset to example loan
        </button>
        <nav
          aria-label="Use this loan in"
          className="mt-5 rounded-3xl border border-border-button-default bg-background-primary-default p-4 text-sm"
        >
          <p className="font-medium">Use this loan in</p>
          <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1">
            {PAGE_LINKS.filter((l) => l.variant !== variant || l.href === '/calculators/').map(
              (l) => (
                <li key={l.href}>
                  <Link
                    href={`${l.href}?${search}`}
                    className="text-primary underline-offset-2 hover:underline"
                  >
                    {l.label}
                  </Link>
                </li>
              ),
            )}
          </ul>
        </nav>
      </div>
      <div id="results" className="flex scroll-mt-4 flex-col gap-5" aria-label="Results">
        <StructuresNotice labels={otherStructures} search={search} />
        {!outcome.ok ? (
          <div
            role="status"
            className="rounded-3xl border border-error bg-error/5 p-5 text-sm text-error-ink"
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
            className="rounded-3xl border border-error bg-error/5 p-5 text-sm text-error-ink"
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
          <Results
            scenarios={
              advanced && scenarios ? (
                <ScenarioTable title={advanced.compareTitle} columns={scenarios} />
              ) : analysis ? (
                analysis.panel({
                  form: deferred,
                  result: outcome.result,
                  original,
                  wi: urlExtras.wi ?? '',
                  setWi: (v) => setExtra('wi', v),
                })
              ) : null
            }
            compact={analysis?.compact ?? false}
            variant={variant}
            result={outcome.result}
            original={original}
            comparison={hasChanges ? comparison : null}
          />
        )}
      </div>
    </div>
  );
}

function Results({
  scenarios,
  compact,
  variant,
  result,
  original,
  comparison,
}: {
  scenarios: ReactNode;
  compact: boolean;
  variant: WorkspaceVariant;
  result: LoanResult;
  original: LoanResult | null;
  comparison: ReturnType<typeof useLoanWorkspace>['scenario']['comparison'];
}) {
  const charts = (
    <LoanCharts result={result} original={comparison ? original : null} comparison={comparison} />
  );
  const schedule = <ScheduleExplorer result={result} defaultOpen={variant === 'schedule'} />;
  if (compact)
    return (
      <>
        <PaymentHero result={result} />
        {scenarios}
        <Methodology result={result} />
        <p className="text-xs text-muted">
          Estimates only, not lender data or financial advice. Calculated in your browser; nothing
          you enter leaves this device.
        </p>
      </>
    );
  return (
    <>
      <PaymentHero result={result} />
      {scenarios}
      {isAdvanced(variant) ? (
        <>
          <PaymentChangesTable result={result} />
          <ArmAdjustmentsTable result={result} />
        </>
      ) : null}
      {variant === 'extra' ? (
        comparison ? (
          <ComparisonPanel comparison={comparison} />
        ) : (
          <p className="rounded-3xl border border-dashed border-border-button-default p-5 text-sm text-muted">
            Add a recurring extra payment or a lump sum, or choose an accelerated schedule, to see
            how much interest and time you save.
          </p>
        )
      ) : null}
      {variant === 'reports' ? (
        <ExportPanel result={result} original={comparison ? original : null} />
      ) : null}
      {variant === 'schedule' ? schedule : null}
      {variant !== 'reports' ? <SummaryGrid result={result} /> : null}
      {variant === 'loan' ? (
        <>
          <FirstPaymentBreakdown result={result} />
          <RateComparison result={result} />
          <BalanceLookup key={result.summary.numberOfPayments} result={result} />
        </>
      ) : null}
      {variant !== 'reports' ? charts : null}
      {variant === 'extra' ? <ExtraExplainer /> : null}
      {variant !== 'schedule' ? schedule : null}
      {variant === 'reports' ? (
        <ReportContents />
      ) : (
        <ExportPanel result={result} original={comparison ? original : null} compact />
      )}
      <Methodology result={result} />
      <StickyPayment result={result} />
      <p className="text-xs text-muted">
        Estimates only, not lender data or financial advice. Calculated in your browser; nothing you
        enter leaves this device.
      </p>
    </>
  );
}

/** On small screens the results sit below the form, so keep the payment in view. */
function StickyPayment({ result }: { result: LoanResult }) {
  return (
    <div className="no-print fixed inset-x-0 bottom-0 z-40 border-t border-border-button-default bg-surface/95 px-4 py-2 shadow-lg backdrop-blur lg:hidden">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-3">
        <p className="text-sm">
          <span className="text-muted">{FREQUENCIES[result.input.frequency].label} payment </span>
          <span className="num font-medium" data-testid="sticky-payment">
            {formatMoney(
              result.summary.paymentChanges.length > 1
                ? result.summary.initialPayment
                : result.summary.regularPayment,
            )}
          </span>
        </p>
        <a
          href="#results"
          className="rounded-lg bg-primary px-3 py-1.5 text-sm font-medium text-white"
        >
          See results
        </a>
      </div>
    </div>
  );
}

function ExtraExplainer() {
  return (
    <section
      className="rounded-3xl border border-border-button-default bg-background-primary-default p-5 text-sm"
      aria-labelledby="explainer-heading"
    >
      <h2 id="explainer-heading" className="text-title-3-semibold text-text-primary">
        Accelerated payments or extra principal?
      </h2>
      <div className="mt-2 flex flex-col gap-2 text-ink">
        <p>
          <strong>Accelerated biweekly</strong> means paying half your monthly payment every two
          weeks. There are 26 two-week periods in a year, so you make the equivalent of 13 monthly
          payments instead of 12. That one extra payment a year is what shortens the loan. Paying
          half every two weeks without the extra amount (a plain biweekly loan) saves very little.
        </p>
        <p>
          <strong>Extra principal</strong> is any amount you add on top of the payment. It does the
          same job with more control: you choose the amount and the timing, and you can stop at any
          time. Adding one twelfth of your payment each month is close to the accelerated biweekly
          result.
        </p>
        <p>
          Before you start, ask your servicer how it applies extra money. Some apply it to principal
          right away, some hold it until the next payment, and some third-party biweekly programs
          charge fees. Make sure the extra goes to principal, not toward future payments.
        </p>
      </div>
    </section>
  );
}

function ReportContents() {
  return (
    <section
      className="rounded-3xl border border-border-button-default bg-background-primary-default p-5 text-sm"
      aria-labelledby="contents-heading"
    >
      <h2 id="contents-heading" className="text-title-3-semibold text-text-primary">
        What each download contains
      </h2>
      <dl className="mt-3 grid gap-3">
        <div>
          <dt className="font-medium">PDF report</dt>
          <dd className="text-muted">
            Loan details, payment summary, a balance and interest chart, the extra payment
            comparison when you have one, the calculation method and assumptions, and every row of
            the schedule.
          </dd>
        </div>
        <div>
          <dt className="font-medium">Excel workbook</dt>
          <dd className="text-muted">
            Five sheets: Summary, Amortization, Extra Payments, Scenario Comparison and Assumptions.
            Amounts are numbers and dates are real dates, so you can add your own formulas.
          </dd>
        </div>
        <div>
          <dt className="font-medium">CSV schedule</dt>
          <dd className="text-muted">
            The full schedule as plain text, with the method and an estimate notice at the top. Text
            that could run as a spreadsheet formula is neutralized.
          </dd>
        </div>
      </dl>
      <p className="mt-3 text-xs text-muted">
        Every download says it is a modeled estimate, not lender data, and records how it was
        calculated.
      </p>
    </section>
  );
}
