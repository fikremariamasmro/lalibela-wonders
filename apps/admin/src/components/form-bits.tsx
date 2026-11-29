"use client";

import { useId } from "react";

/** A labelled input with its error, announced to screen readers. */
export function Field(props: {
  label: string;
  name: string;
  type?: string;
  value: string;
  onChange: (value: string) => void;
  error?: string;
  autoComplete?: string;
  inputMode?: "numeric" | "text" | "email";
  hint?: string;
  required?: boolean;
  autoFocus?: boolean;
}) {
  const id = useId();
  const describedBy = [props.hint ? `${id}-hint` : null, props.error ? `${id}-error` : null].filter(Boolean).join(" ") || undefined;
  return (
    <div className="lw-field">
      <label htmlFor={id}>{props.label}</label>
      {props.hint ? <p id={`${id}-hint`} className="lw-hint">{props.hint}</p> : null}
      <input
        id={id}
        name={props.name}
        type={props.type ?? "text"}
        value={props.value}
        onChange={(e) => props.onChange(e.target.value)}
        autoComplete={props.autoComplete}
        inputMode={props.inputMode}
        required={props.required}
        autoFocus={props.autoFocus}
        aria-invalid={props.error ? true : undefined}
        aria-describedby={describedBy}
      />
      {props.error ? <p id={`${id}-error`} className="lw-error">{props.error}</p> : null}
    </div>
  );
}

export function Alert({ kind, children }: { kind: "error" | "success" | "info"; children: React.ReactNode }) {
  if (!children) return null;
  return <div className={`lw-alert lw-alert-${kind}`} role={kind === "error" ? "alert" : "status"}>{children}</div>;
}
