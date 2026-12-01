"use client";

import { type InputHTMLAttributes, type LabelHTMLAttributes, type ReactNode, type SelectHTMLAttributes } from "react";

// The Figma reference mockup didn't need form controls of its own (no create/edit forms shown),
// so these are new — styled to the same tokens (var(--border), 8px radius, Inter) as everything
// ported from it, not invented separately.

export function Label({ className, ...props }: LabelHTMLAttributes<HTMLLabelElement>) {
  return (
    <label
      className={className}
      style={{ fontSize: 12, fontWeight: 600, color: "var(--foreground)", fontFamily: "var(--font-heading)", display: "block", marginBottom: 6 }}
      {...props}
    />
  );
}

export function Input({ className, style, invalid, ...props }: InputHTMLAttributes<HTMLInputElement> & { invalid?: boolean }) {
  const borderColor = invalid ? "#dc2626" : "var(--border)";
  return (
    <input
      className={className}
      aria-invalid={invalid || undefined}
      style={{
        width: "100%",
        padding: "8px 12px",
        borderRadius: 8,
        border: `1px solid ${borderColor}`,
        background: "var(--card)",
        fontSize: 13,
        color: "var(--foreground)",
        outline: "none",
        fontFamily: "var(--font-sans)",
        boxSizing: "border-box",
        ...style,
      }}
      onFocus={(e) => {
        e.currentTarget.style.borderColor = invalid ? "#dc2626" : "var(--primary)";
        e.currentTarget.style.boxShadow = invalid ? "0 0 0 3px rgba(220,38,38,0.12)" : "0 0 0 3px color-mix(in srgb, var(--primary) 16%, transparent)";
      }}
      onBlur={(e) => {
        e.currentTarget.style.borderColor = borderColor;
        e.currentTarget.style.boxShadow = "none";
      }}
      {...props}
    />
  );
}

export function Select({ className, style, children, invalid, ...props }: SelectHTMLAttributes<HTMLSelectElement> & { invalid?: boolean }) {
  return (
    <select
      className={className}
      aria-invalid={invalid || undefined}
      style={{
        width: "100%",
        padding: "8px 12px",
        borderRadius: 8,
        border: `1px solid ${invalid ? "#dc2626" : "var(--border)"}`,
        background: "var(--card)",
        fontSize: 13,
        color: "var(--foreground)",
        outline: "none",
        fontFamily: "var(--font-sans)",
        cursor: "pointer",
        boxSizing: "border-box",
        ...style,
      }}
      {...props}
    >
      {children}
    </select>
  );
}

/**
 * Label + control + inline feedback, one shape for every form in the app: an error (red,
 * always wins) or a plain hint, never both, never a validation failure that's silently
 * invisible. Compose it around Input/Select — it doesn't render a control itself, since some
 * fields (checkbox groups, credential lists) don't fit Input/Select at all.
 */
export function FormField({
  label,
  htmlFor,
  error,
  hint,
  children,
}: {
  label: string;
  htmlFor?: string;
  error?: string;
  hint?: string;
  children: ReactNode;
}) {
  return (
    <div>
      <Label htmlFor={htmlFor}>{label}</Label>
      {children}
      {error ? (
        <p role="alert" style={{ fontSize: 11, color: "#dc2626", marginTop: 6, fontWeight: 500 }}>
          {error}
        </p>
      ) : hint ? (
        <p style={{ fontSize: 11, color: "var(--muted-foreground)", marginTop: 6 }}>{hint}</p>
      ) : null}
    </div>
  );
}
