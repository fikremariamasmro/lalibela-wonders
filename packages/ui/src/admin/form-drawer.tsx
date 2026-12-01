"use client";

import { useEffect, useId, useRef, type ComponentProps, type FormEvent, type InputHTMLAttributes, type ReactNode, type Ref } from "react";
import { Button } from "./button";

/**
 * A form in a drawer from the right, the same chrome as DetailPanel: the page stays in view
 * behind it, a long form scrolls inside it, and its actions stay pinned at the bottom so they
 * are always one click away. Escape or the backdrop closes it; Enter in a field submits it.
 */
export function FormDrawer({
  open = true,
  onClose,
  title,
  subtitle,
  icon,
  onSubmit,
  submitLabel,
  cancelLabel,
  pending = false,
  submitDisabled = false,
  destructive = false,
  footerStart,
  width = 520,
  children,
}: {
  open?: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  /** A small mark beside the title, such as the subject's icon or initials. */
  icon?: ReactNode;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void | Promise<void>;
  /** Leave out for a drawer that only shows something: it closes with the cancel button. */
  submitLabel?: string;
  cancelLabel: string;
  pending?: boolean;
  submitDisabled?: boolean;
  destructive?: boolean;
  /** Secondary actions on the footer's left, such as "Archive". */
  footerStart?: ReactNode;
  width?: number;
  children: ReactNode;
}) {
  const id = `drawer${useId().replace(/:/g, "")}`;
  const ref = useRef<HTMLDivElement>(null);

  // Focus moves to the first field when it opens, and back to where it was when it closes.
  useEffect(() => {
    if (!open) return;
    const previous = document.activeElement as HTMLElement | null;
    const first = ref.current?.querySelector<HTMLElement>("input:not([type=hidden]):not([disabled]), select, textarea");
    (first ?? ref.current)?.focus();
    return () => previous?.focus?.();
  }, [open]);

  if (!open) return null;

  return (
    <>
      <div style={{ position: "fixed", inset: 0, background: "rgba(43,31,22,0.45)", backdropFilter: "blur(2px)", zIndex: 40 }} onClick={onClose} />
      <div
        ref={ref}
        role="dialog"
        aria-modal="true"
        aria-labelledby={`${id}-title`}
        tabIndex={-1}
        onKeyDown={(e) => { if (e.key === "Escape") { e.stopPropagation(); onClose(); } }}
        className="fixed top-0 right-0 bottom-0 flex flex-col"
        style={{
          width: `min(${width}px, 100vw)`,
          background: "var(--card)",
          borderLeft: "1px solid var(--border)",
          zIndex: 50,
          boxShadow: "-8px 0 32px rgba(0,0,0,0.12)",
          animation: "lw-drawer-in 0.2s ease",
          paddingTop: "env(safe-area-inset-top, 0px)",
        }}
      >
        <style>{`@keyframes lw-drawer-in { from { transform: translateX(100%); opacity: 0 } to { transform: translateX(0); opacity: 1 } }
@media (prefers-reduced-motion: reduce) { [aria-labelledby="${id}-title"] { animation: none !important } }`}</style>
        <form method="post" noValidate className="flex flex-col h-full min-h-0" onSubmit={(e) => { e.preventDefault(); void onSubmit(e); }}>
          <header className="flex items-start gap-3" style={{ padding: "20px 24px 16px", borderBottom: "1px solid var(--border)" }}>
            {icon && <div style={{ flexShrink: 0 }}>{icon}</div>}
            <div className="flex-1 min-w-0">
              <h2 id={`${id}-title`} style={{ fontFamily: "var(--font-heading)", fontWeight: 800, fontSize: 18, margin: 0, color: "var(--foreground)", letterSpacing: "-0.01em" }}>{title}</h2>
              {subtitle && <p style={{ fontSize: 12, color: "var(--muted-foreground)", margin: "4px 0 0", lineHeight: 1.5 }}>{subtitle}</p>}
            </div>
            <button type="button" onClick={onClose} aria-label={cancelLabel}
              style={{ width: 32, height: 32, borderRadius: 8, border: "1px solid var(--border)", background: "transparent", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", color: "var(--muted-foreground)", flexShrink: 0 }}>
              <svg width="14" height="14" viewBox="0 0 14 14" fill="none" aria-hidden="true"><path d="M2 2L12 12M12 2L2 12" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" /></svg>
            </button>
          </header>
          <div className="flex flex-col gap-6" style={{ flex: 1, overflowY: "auto", padding: 24 }}>{children}</div>
          <footer className="flex items-center gap-2" style={{ padding: "14px 24px", paddingBottom: "calc(14px + env(safe-area-inset-bottom, 0px))", borderTop: "1px solid var(--border)", background: "var(--background)" }}>
            {footerStart}
            <div style={{ flex: 1 }} />
            <Button type="button" variant="ghost" size="md" onClick={onClose}>{cancelLabel}</Button>
            {submitLabel && <Button type="submit" variant={destructive ? "danger" : "primary"} size="md" disabled={pending || submitDisabled}>{submitLabel}</Button>}
          </footer>
        </form>
      </div>
    </>
  );
}

/** A titled group of fields inside a form, with a line saying what it is for. */
export function FormSection({ title, description, children }: { title: string; description?: string; children: ReactNode }) {
  return (
    <fieldset className="flex flex-col gap-4" style={{ border: 0, margin: 0, padding: 0, minWidth: 0 }}>
      <legend style={{ padding: 0, marginBottom: description ? 6 : 12, width: "100%" }}>
        <span style={{ display: "block", fontSize: 11, fontWeight: 700, letterSpacing: "0.06em", textTransform: "uppercase", color: "var(--muted-foreground)", fontFamily: "var(--font-heading)" }}>{title}</span>
      </legend>
      {description && <p style={{ fontSize: 12, color: "var(--muted-foreground)", margin: 0, lineHeight: 1.5 }}>{description}</p>}
      {children}
    </fieldset>
  );
}

/** Fields side by side on a wide drawer, stacked on a phone. */
export function FieldRow({ children, min = 180 }: { children: ReactNode; min?: number }) {
  return <div className="grid gap-4" style={{ gridTemplateColumns: `repeat(auto-fit, minmax(${min}px, 1fr))` }}>{children}</div>;
}

export interface ChoiceOption<T extends string> {
  value: T;
  label: string;
  hint?: string;
  icon?: ReactNode;
}

/** A choice between a few options that each need explaining: cards with a radio inside. */
export function ChoiceCards<T extends string>({ name, legend, value, options, onChange, disabled, columns = 1 }: {
  name: string;
  legend: string;
  value: T;
  options: ChoiceOption<T>[];
  onChange: (value: T) => void;
  disabled?: boolean;
  columns?: number;
}) {
  return (
    <div role="radiogroup" aria-label={legend} className="grid gap-2" style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}>
      {options.map((option) => {
        const selected = option.value === value;
        return (
          <label key={option.value} className="flex items-start gap-3"
            style={{
              border: `1.5px solid ${selected ? "var(--primary)" : "var(--border)"}`,
              background: selected ? "color-mix(in srgb, var(--primary) 6%, var(--card))" : "var(--card)",
              borderRadius: 10, padding: "12px 14px", cursor: disabled ? "default" : "pointer", opacity: disabled && !selected ? 0.55 : 1,
              transition: "border-color 0.15s, background 0.15s",
            }}>
            <input type="radio" name={name} value={option.value} checked={selected} disabled={disabled} onChange={() => onChange(option.value)}
              style={{ accentColor: "var(--primary)", marginTop: 3, flexShrink: 0 }} />
            {option.icon && <span style={{ color: selected ? "var(--primary)" : "var(--muted-foreground)", marginTop: 1, flexShrink: 0 }}>{option.icon}</span>}
            <span className="flex flex-col gap-0.5 min-w-0">
              <span style={{ fontSize: 13, fontWeight: 600, color: "var(--foreground)" }}>{option.label}</span>
              {option.hint && <span style={{ fontSize: 12, color: "var(--muted-foreground)", lineHeight: 1.45 }}>{option.hint}</span>}
            </span>
          </label>
        );
      })}
    </div>
  );
}

const fieldStyle = {
  width: "100%", padding: "9px 12px", borderRadius: 8, border: "1px solid var(--border)", background: "var(--card)", fontSize: 13,
  color: "var(--foreground)", outline: "none", fontFamily: "var(--font-sans)", boxSizing: "border-box" as const,
};

/** An input with a fixed text before or after it, such as a currency or a unit. */
export function AffixInput({ prefix, suffix, style, ref, ...props }: InputHTMLAttributes<HTMLInputElement> & { prefix?: string; suffix?: string; ref?: Ref<HTMLInputElement> }) {
  const affix = { fontSize: 12, fontWeight: 600, color: "var(--muted-foreground)", padding: "0 10px", display: "flex", alignItems: "center", background: "var(--muted)", whiteSpace: "nowrap" as const };
  return (
    <div className="flex items-stretch lw-affix" style={{ border: "1px solid var(--border)", borderRadius: 8, overflow: "hidden", background: "var(--card)" }}>
      <style>{`.lw-affix:focus-within { border-color: var(--primary) !important; box-shadow: 0 0 0 3px color-mix(in srgb, var(--primary) 16%, transparent) }`}</style>
      {prefix && <span aria-hidden="true" style={{ ...affix, borderRight: "1px solid var(--border)" }}>{prefix}</span>}
      <input {...props} ref={ref} style={{ ...fieldStyle, border: 0, borderRadius: 0, fontVariantNumeric: "tabular-nums", ...style }} />
      {suffix && <span aria-hidden="true" style={{ ...affix, borderLeft: "1px solid var(--border)" }}>{suffix}</span>}
    </div>
  );
}

export function Textarea({ style, rows = 3, ...props }: ComponentProps<"textarea">) {
  return <textarea rows={rows} {...props} style={{ ...fieldStyle, resize: "vertical", lineHeight: 1.5, ...style }}
    onFocus={(e) => { e.currentTarget.style.borderColor = "var(--primary)"; e.currentTarget.style.boxShadow = "0 0 0 3px color-mix(in srgb, var(--primary) 16%, transparent)"; props.onFocus?.(e); }}
    onBlur={(e) => { e.currentTarget.style.borderColor = "var(--border)"; e.currentTarget.style.boxShadow = "none"; props.onBlur?.(e); }} />;
}
