"use client";

import { cloneElement, isValidElement, useId, type InputHTMLAttributes, type LabelHTMLAttributes, type ReactElement, type ReactNode, type SelectHTMLAttributes } from "react";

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
 * A label, its control, and the hint or error under it. The label always names the control: give `htmlFor`,
 * or pass one element (Input, Select, DateField, AffixInput...) and it gets an id here. Anything else is
 * named as a group. The hint or error describes the control for screen readers.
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
  const auto = `field${useId().replace(/:/g, "")}`;
  // One control (a component, or a bare input, select or textarea) can be labelled; a layout element can't.
  const child = isValidElement(children) && (typeof children.type !== "string" || ["input", "select", "textarea"].includes(children.type))
    ? (children as ReactElement<{ id?: string; "aria-describedby"?: string }>) : null;
  const id = htmlFor ?? child?.props.id ?? (child ? auto : undefined);
  const note = error || hint ? `${id ?? auto}-note` : undefined;
  const control = child && !htmlFor
    ? cloneElement(child, { id, "aria-describedby": [child.props["aria-describedby"], note].filter(Boolean).join(" ") || undefined })
    : children;
  const body = (
    <>
      {error ? (
        <p id={note} role="alert" style={{ fontSize: 11, color: "#dc2626", marginTop: 6, fontWeight: 500 }}>
          {error}
        </p>
      ) : hint ? (
        <p id={note} style={{ fontSize: 11, color: "var(--muted-foreground)", marginTop: 6 }}>{hint}</p>
      ) : null}
    </>
  );
  if (!id) {
    return (
      <div role="group" aria-labelledby={`${auto}-label`} aria-describedby={note}>
        <span id={`${auto}-label`} style={{ fontSize: 12, fontWeight: 600, color: "var(--foreground)", fontFamily: "var(--font-heading)", display: "block", marginBottom: 6 }}>{label}</span>
        {children}
        {body}
      </div>
    );
  }
  return (
    <div>
      <Label htmlFor={id}>{label}</Label>
      {control}
      {body}
    </div>
  );
}
