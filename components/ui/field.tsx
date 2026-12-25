"use client";

import { useId, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from "react";

type FieldProps = { label: string; hint?: ReactNode; error?: string | null };
type ControlProps = { id: string; "aria-describedby"?: string; "aria-invalid"?: true };

/** A label, its control, and what there is to say about it, tied together for screen readers. */
function Field({ label, hint, error, children }: FieldProps & { children: (props: ControlProps) => ReactNode }) {
  const id = useId();
  const described = [error ? `${id}-error` : "", hint ? `${id}-hint` : ""].filter(Boolean).join(" ");
  return (
    <div className="field">
      <label htmlFor={id} className="field__label">
        {label}
      </label>
      {children({ id, ...(described ? { "aria-describedby": described } : {}), ...(error ? { "aria-invalid": true } : {}) })}
      {error && (
        <p id={`${id}-error`} role="alert" className="field__error">
          {error}
        </p>
      )}
      {hint && (
        <p id={`${id}-hint`} className="field__note">
          {hint}
        </p>
      )}
    </div>
  );
}

export function TextField({ label, hint, error, className = "", ...rest }: FieldProps & InputHTMLAttributes<HTMLInputElement>) {
  return (
    <Field label={label} hint={hint} error={error}>
      {(props) => <input {...rest} {...props} className={`control ${className}`} />}
    </Field>
  );
}

export function TextAreaField({ label, hint, error, className = "", ...rest }: FieldProps & TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return (
    <Field label={label} hint={hint} error={error}>
      {(props) => <textarea {...rest} {...props} className={`control ${className}`} />}
    </Field>
  );
}

export function SelectField({ label, hint, error, className = "", ...rest }: FieldProps & SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <Field label={label} hint={hint} error={error}>
      {(props) => <select {...rest} {...props} className={`control ${className}`} />}
    </Field>
  );
}

/** Yes or no. The whole line can be clicked. */
export function CheckField({ label, hint, ...rest }: { label: string; hint?: ReactNode } & Omit<InputHTMLAttributes<HTMLInputElement>, "type">) {
  const id = useId();
  return (
    <div className="field">
      <label className="check pointer-coarse:py-2.5">
        <input type="checkbox" {...rest} aria-describedby={hint ? id : undefined} />
        <span className="field__label">{label}</span>
      </label>
      {hint && (
        <p id={id} className="field__note">
          {hint}
        </p>
      )}
    </div>
  );
}
