import { useId, type ReactNode } from 'react';

interface FieldProps {
  label: string;
  hint?: string;
  error?: string;
  children: (props: { id: string; describedBy: string | undefined; invalid: boolean }) => ReactNode;
}

/** A labelled form control with hint and error text wired up for screen readers. */
export function Field({ label, hint, error, children }: FieldProps) {
  const id = useId();
  const hintId = `${id}-hint`;
  const errorId = `${id}-error`;
  const describedBy =
    [hint ? hintId : '', error ? errorId : ''].filter(Boolean).join(' ') || undefined;
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className="text-body-medium text-text-primary">
        {label}
      </label>
      {children({ id, describedBy, invalid: Boolean(error) })}
      {hint && !error ? (
        <p id={hintId} className="text-xs text-muted">
          {hint}
        </p>
      ) : null}
      {error ? (
        <p id={errorId} role="alert" className="text-xs font-medium text-error-ink">
          {error}
        </p>
      ) : null}
    </div>
  );
}

const base =
  'w-full rounded-lg border bg-background-primary-default px-3 py-2 text-sm text-text-primary shadow-xs transition-colors hover:border-border-button-hover focus:border-primary';

export function inputClass(invalid: boolean): string {
  return `${base} ${invalid ? 'border-error' : 'border-border-button-default'}`;
}

interface AffixInputProps {
  id: string;
  describedBy: string | undefined;
  invalid: boolean;
  value: string;
  onChange: (v: string) => void;
  prefix?: string;
  suffix?: string;
  inputMode?: 'decimal' | 'numeric';
  name: string;
}

/** Text input for money and percentages: keeps exactly what the user typed for decimal-safe parsing. */
export function AffixInput({
  id,
  describedBy,
  invalid,
  value,
  onChange,
  prefix,
  suffix,
  inputMode = 'decimal',
  name,
}: AffixInputProps) {
  return (
    <div className="relative">
      {prefix ? (
        <span className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-sm text-muted">
          {prefix}
        </span>
      ) : null}
      <input
        id={id}
        name={name}
        type="text"
        inputMode={inputMode}
        autoComplete="off"
        aria-describedby={describedBy}
        aria-invalid={invalid || undefined}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className={`${inputClass(invalid)} num ${prefix ? 'pl-7' : ''} ${suffix ? 'pr-8' : ''}`}
      />
      {suffix ? (
        <span className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-sm text-muted">
          {suffix}
        </span>
      ) : null}
    </div>
  );
}
