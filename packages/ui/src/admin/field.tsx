"use client";

import { Children, cloneElement, Fragment, isValidElement, useId, type ChangeEvent, type InputHTMLAttributes, type LabelHTMLAttributes, type ReactElement, type ReactNode, type SelectHTMLAttributes } from "react";
import { SearchSelect, type SearchSelectOption } from "../components/search-select";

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

/**
 * A choice from a list, written like a native select (`<option>` and `<optgroup>` children, `onChange(e)` with
 * `e.target.value`) and shown as the searchable SearchSelect, so every select in the portal looks and works the same.
 */
export function Select({ className, style, children, invalid, value, onChange, id, name, disabled, required, ...rest }: SelectHTMLAttributes<HTMLSelectElement> & { invalid?: boolean }) {
  const options: SearchSelectOption[] = [];
  const read = (nodes: ReactNode, group?: string) => Children.forEach(nodes, (child) => {
    if (!isValidElement(child)) return;
    const props = child.props as { value?: string | number; children?: ReactNode; label?: string; disabled?: boolean };
    if (child.type === "optgroup") read(props.children, props.label);
    else if (child.type === "option") options.push({ value: String(props.value ?? ""), label: textOf(props.children), group, disabled: props.disabled });
    else if (child.type === Fragment) read(props.children, group);
  });
  read(children);
  return (
    <div className={className} style={style}>
      <SearchSelect id={id} name={name} value={value == null ? "" : String(value)} options={options} invalid={invalid} disabled={disabled} required={required}
        aria-label={rest["aria-label"]} aria-describedby={rest["aria-describedby"]}
        onChange={(v) => onChange?.({ target: { value: v, name }, currentTarget: { value: v, name } } as unknown as ChangeEvent<HTMLSelectElement>)} />
    </div>
  );
}

const textOf = (node: ReactNode): string =>
  typeof node === "string" || typeof node === "number" ? String(node)
    : Array.isArray(node) ? node.map(textOf).join("")
      : isValidElement(node) ? textOf((node.props as { children?: ReactNode }).children) : "";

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
