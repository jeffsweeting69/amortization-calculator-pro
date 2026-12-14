'use client';

/*
 * Loan form fields built from BoardUI parts (pilot). Text and number fields use BoardUI's
 * Input; selects and dates stay native controls (reliable on phones) inside BoardUI's field
 * shell, label and hint styles.
 */
import { useId, type AriaAttributes, type ComponentType, type ReactNode } from 'react';
import { Input, inputFieldClassName } from '@/components/base/input/input';
import { hintTextClassName } from '@/components/base/input/hint-text';
import { cx } from '@/utils/cx';

const affix = (text: string) =>
  function Affix({ className }: { className?: string }) {
    return (
      <span className={cx(className, 'grid w-auto place-items-center text-body-regular')}>
        {text}
      </span>
    );
  };
const Dollar = affix('$');
const Percent = affix('%');

interface TextInputProps {
  label: string;
  name: string;
  value: string;
  onChange: (v: string) => void;
  hint?: string;
  error?: string;
  prefix?: '$';
  suffix?: '%';
  inputMode?: 'decimal' | 'numeric' | 'text';
  maxLength?: number;
  numeric?: boolean;
}

/** BoardUI text field; keeps exactly what the user typed for decimal-safe parsing. */
export function TextInput({
  label,
  name,
  value,
  onChange,
  hint,
  error,
  prefix,
  suffix,
  inputMode = 'decimal',
  maxLength,
  numeric = true,
}: TextInputProps) {
  return (
    <Input
      label={label}
      name={name}
      value={value}
      onChange={onChange}
      hint={hint}
      isInvalid={Boolean(error)}
      errorMessage={error ? <span role="alert">{error}</span> : undefined}
      leadingIcon={prefix ? Dollar : undefined}
      trailingIcon={suffix ? Percent : undefined}
      inputMode={inputMode}
      maxLength={maxLength}
      autoComplete="off"
      inputClassName={numeric ? 'num' : undefined}
    />
  );
}

interface NativeFieldProps {
  label: string;
  hint?: string;
  error?: string;
  disabled?: boolean;
  children: (props: {
    id: string;
    describedBy: string | undefined;
    invalid: boolean;
    className: string;
  }) => ReactNode;
}

/** A native select or date input in BoardUI's field shell, label and hint styles. */
export function NativeField({ label, hint, error, disabled, children }: NativeFieldProps) {
  const id = useId();
  const hintId = `${id}-hint`;
  const errorId = `${id}-error`;
  const invalid = Boolean(error);
  const describedBy =
    [hint && !error ? hintId : '', error ? errorId : ''].filter(Boolean).join(' ') || undefined;
  const shell = inputFieldClassName({
    isFocusWithin: false,
    isHovered: false,
    isDisabled: Boolean(disabled),
    isInvalid: invalid,
  });
  return (
    <div className="flex w-full flex-col items-start gap-1">
      <label htmlFor={id} className="text-body-medium text-text-primary">
        {label}
      </label>
      {children({
        id,
        describedBy,
        invalid,
        className: cx(
          shell,
          'h-9 px-3 text-body-regular text-text-primary outline-none',
          'hover:ring-border-button-hover focus-visible:ring-border-button-active',
          'disabled:cursor-not-allowed',
        ),
      })}
      {hint && !error ? (
        <p id={hintId} className={hintTextClassName(false)}>
          {hint}
        </p>
      ) : null}
      {error ? (
        <p id={errorId} role="alert" className={hintTextClassName(true)}>
          {error}
        </p>
      ) : null}
    </div>
  );
}

/** BoardUI panel: large radius, hairline border, primary surface. */
export const boardCard =
  'rounded-3xl border border-border-button-default bg-background-primary-default p-5';
export const boardCardTitle = 'mb-4 text-title-3-semibold text-text-primary';

/** A Remix Icon component reference, as BoardUI passes icons (`icon={RiCalendarLine}`). */
export type BoardIcon = ComponentType<{
  className?: string;
  'aria-hidden'?: AriaAttributes['aria-hidden'];
}>;

/** Decorative icon in a small accent tile, placed before a panel title. */
export function BoardIconTile({ icon: Icon }: { icon: BoardIcon }) {
  return (
    <span className="grid size-8 shrink-0 place-items-center rounded-xl bg-accent-50 text-accent-700">
      <Icon className="size-[18px]" aria-hidden />
    </span>
  );
}

/** Panel heading with a leading icon. The icon is hidden from screen readers. */
export function BoardCardTitle({
  id,
  icon,
  children,
  className,
}: {
  id?: string;
  icon: BoardIcon;
  children: ReactNode;
  className?: string;
}) {
  return (
    <h2
      id={id}
      className={cx(
        'flex items-center gap-2.5 text-title-3-semibold text-text-primary',
        className ?? 'mb-4',
      )}
    >
      <BoardIconTile icon={icon} />
      <span>{children}</span>
    </h2>
  );
}
