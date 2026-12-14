'use client';

import type { CSSProperties, ReactNode } from 'react';

export interface Option<T extends string> {
  value: T;
  label: string;
  disabled?: boolean;
}

export interface FieldShellProps {
  label: string;
  hint?: string;
  disabled?: boolean;
  children: ReactNode;
}

export function FieldShell({ label, hint, disabled, children }: FieldShellProps) {
  return (
    <div className="pactor-appearance-field" data-disabled={disabled ? '' : undefined}>
      <div className="pactor-appearance-field-head">
        <span className="pactor-appearance-field-label">{label}</span>
        {hint ? <span className="pactor-appearance-field-hint">{hint}</span> : null}
      </div>
      {children}
    </div>
  );
}

export interface OptionGroupProps<T extends string> {
  label: string;
  hint?: string;
  value: T;
  options: ReadonlyArray<Option<T>>;
  disabled?: boolean;
  onChange: (value: T) => void;
}

export function OptionGroup<T extends string>({
  label,
  hint,
  value,
  options,
  disabled,
  onChange,
}: OptionGroupProps<T>) {
  return (
    <FieldShell label={label} hint={hint} disabled={disabled}>
      <div className="pactor-appearance-options" role="group" aria-label={label}>
        {options.map((option) => (
          <button
            key={option.value}
            type="button"
            className="pactor-appearance-option"
            aria-pressed={option.value === value}
            disabled={disabled || option.disabled}
            onClick={() => onChange(option.value)}
          >
            {option.label}
          </button>
        ))}
      </div>
    </FieldShell>
  );
}

export interface NumberFieldProps {
  label: string;
  hint?: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  suffix?: string;
  disabled?: boolean;
  onChange: (value: number) => void;
}

export function NumberField({
  label,
  hint,
  value,
  min,
  max,
  step = 1,
  suffix = 'ms',
  disabled,
  onChange,
}: NumberFieldProps) {
  return (
    <FieldShell label={label} hint={hint} disabled={disabled}>
      <div className="pactor-appearance-range">
        <input
          type="range"
          aria-label={label}
          min={min}
          max={max}
          step={step}
          value={value}
          disabled={disabled}
          onChange={(event) => onChange(Number(event.target.value))}
        />
        <output>
          {value}
          {suffix}
        </output>
      </div>
    </FieldShell>
  );
}

export interface TextFieldProps {
  label: string;
  hint?: string;
  value: string;
  placeholder?: string;
  disabled?: boolean;
  onChange: (value: string) => void;
}

export function TextField({
  label,
  hint,
  value,
  placeholder,
  disabled,
  onChange,
}: TextFieldProps) {
  return (
    <FieldShell label={label} hint={hint} disabled={disabled}>
      <input
        className="pactor-appearance-input"
        aria-label={label}
        value={value}
        placeholder={placeholder}
        disabled={disabled}
        onChange={(event) => onChange(event.target.value)}
      />
    </FieldShell>
  );
}

export interface SelectFieldProps {
  label: string;
  hint?: string;
  value: string;
  options: ReadonlyArray<{ value: string; label: string }>;
  disabled?: boolean;
  onChange: (value: string) => void;
}

export function SelectField({
  label,
  hint,
  value,
  options,
  disabled,
  onChange,
}: SelectFieldProps) {
  return (
    <FieldShell label={label} hint={hint} disabled={disabled}>
      <select
        className="pactor-appearance-input"
        aria-label={label}
        value={value}
        disabled={disabled}
        onChange={(event) => onChange(event.target.value)}
      >
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </FieldShell>
  );
}

export function SectionTitle({ title, hint }: { title: string; hint?: string }) {
  const style: CSSProperties = { display: 'flex', gap: 8, alignItems: 'baseline' };
  return (
    <div className="pactor-appearance-section-title" style={style}>
      <strong>{title}</strong>
      {hint ? <span className="pactor-appearance-field-hint">{hint}</span> : null}
    </div>
  );
}
