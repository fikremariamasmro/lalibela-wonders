"use client";

import { useId, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import { FormField, SearchSelect, Textarea, type SearchSelectOption } from "@lalibela/ui";

/** A titled card: one part of a screen or form, with an optional line and actions on the right. */
export function Section({ title, description, actions, children, id }: { title?: string; description?: ReactNode; actions?: ReactNode; children: ReactNode; id?: string }) {
  return (
    <section id={id} className="flex flex-col gap-4 rounded-2xl border p-5 sm:p-6" style={{ background: "var(--card)", borderColor: "var(--border)" }}>
      {title || actions ? (
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            {title ? <h2 style={{ margin: 0, fontSize: 15, fontWeight: 700, color: "var(--foreground)" }}>{title}</h2> : null}
            {description ? <p style={{ margin: "4px 0 0", fontSize: 12.5, color: "var(--muted-foreground)", lineHeight: 1.5 }}>{description}</p> : null}
          </div>
          {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
        </div>
      ) : null}
      {children}
    </section>
  );
}

/** Fields side by side where there is room, stacked on a phone. */
export function Grid({ min = 180, children }: { min?: number; children: ReactNode }) {
  return <div className="grid gap-4" style={{ gridTemplateColumns: `repeat(auto-fill, minmax(${min}px, 1fr))` }}>{children}</div>;
}

export function Hint({ children }: { children: ReactNode }) {
  return children ? <p style={{ margin: 0, fontSize: 12, color: "var(--muted-foreground)", lineHeight: 1.5 }}>{children}</p> : null;
}

export function ErrorText({ text }: { text?: string }) {
  return text ? <p role="alert" style={{ margin: 0, fontSize: 12, fontWeight: 500, color: "var(--destructive)" }}>{text}</p> : null;
}

/** A labelled choice from a list: the shared searchable select (search shows from 8 options; `group`/`hint` per option). */
export function SelectField({ label, value, onChange, options, error, hint, disabled, placeholder, searchable, clearable }: {
  label: string; value: string; onChange: (value: string) => void; options: SearchSelectOption[]; error?: string; hint?: string; disabled?: boolean;
  placeholder?: string; searchable?: boolean; clearable?: boolean;
}) {
  const id = useId();
  const t = useTranslations("common");
  return (
    <FormField label={label} htmlFor={id} error={error} hint={hint}>
      <SearchSelect id={id} value={value} onChange={onChange} options={options} invalid={Boolean(error)} disabled={disabled} placeholder={placeholder}
        searchable={searchable} clearable={clearable} searchPlaceholder={t("search")} emptyText={t("noMatches")} clearLabel={t("clear")} />
    </FormField>
  );
}

/** A labelled number input. */
export function NumberField({ label, value, onChange, min, max, error, hint, disabled, placeholder }: {
  label: string; value: number | string; onChange: (value: string) => void; min?: number; max?: number; error?: string; hint?: string; disabled?: boolean; placeholder?: string;
}) {
  const id = useId();
  return (
    <FormField label={label} htmlFor={id} error={error} hint={hint}>
      <input id={id} type="number" min={min} max={max} value={value} disabled={disabled} placeholder={placeholder ?? (min != null && max != null ? `${min}–${max}` : undefined)} onChange={(e) => onChange(e.target.value)} aria-invalid={error ? true : undefined}
        className="w-full rounded-lg border px-3 py-2 outline-none focus:border-[var(--primary)] focus:ring-3 focus:ring-[color-mix(in_srgb,var(--primary)_16%,transparent)] disabled:opacity-60"
        style={{ fontSize: 13, background: "var(--card)", borderColor: error ? "var(--destructive)" : "var(--border)" }} />
    </FormField>
  );
}

/** A labelled multi-line text box. */
export function TextAreaField({ label, value, onChange, rows = 4, error, hint, disabled, lang, placeholder }: {
  label: string; value: string; onChange: (value: string) => void; rows?: number; error?: string; hint?: string; disabled?: boolean; lang?: string; placeholder?: string;
}) {
  const id = useId();
  return (
    <FormField label={label} htmlFor={id} error={error} hint={hint}>
      <Textarea id={id} rows={rows} value={value} disabled={disabled} lang={lang} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} aria-invalid={error ? true : undefined} />
    </FormField>
  );
}

/** One checkbox with its label. */
export function Check({ label, checked, onChange, disabled, hint }: { label: ReactNode; checked: boolean; onChange: (checked: boolean) => void; disabled?: boolean; hint?: string }) {
  return (
    <label className="flex cursor-pointer items-start gap-2.5 rounded-lg py-1" style={{ fontSize: 13, opacity: disabled ? 0.6 : 1 }}>
      <input type="checkbox" className="mt-0.5 size-4 shrink-0 accent-[var(--primary)]" checked={checked} disabled={disabled} onChange={(e) => onChange(e.target.checked)} />
      <span className="flex flex-col"><span>{label}</span>{hint ? <span style={{ fontSize: 12, color: "var(--muted-foreground)" }}>{hint}</span> : null}</span>
    </label>
  );
}

/** A set of choices as toggle chips (themes, meals, months): compact and easy to scan. */
export function ChipGroup<T extends string>({ label, options, value, onChange, disabled }: {
  label: string; options: { value: T; label: string }[]; value: T[]; onChange: (value: T[]) => void; disabled?: boolean;
}) {
  return (
    <fieldset className="flex flex-col gap-2" style={{ border: 0, margin: 0, padding: 0 }} disabled={disabled}>
      <legend style={{ fontSize: 12, fontWeight: 600, marginBottom: 6, padding: 0 }}>{label}</legend>
      <div className="flex flex-wrap gap-2">
        {options.map((o) => {
          const on = value.includes(o.value);
          return (
            <button key={o.value} type="button" aria-pressed={on} disabled={disabled}
              onClick={() => onChange(on ? value.filter((v) => v !== o.value) : [...value, o.value])}
              className="rounded-full border px-3 py-1.5 transition-colors disabled:opacity-60"
              style={{ fontSize: 12, fontWeight: 600, borderColor: on ? "var(--primary)" : "var(--border)", background: on ? "var(--primary)" : "var(--card)", color: on ? "#fff" : "var(--foreground)" }}>
              {o.label}
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}

/** A list of rows (days, attractions, questions, departures). */
export function RowList({ children }: { children: ReactNode }) {
  return <ol className="flex flex-col gap-2" style={{ listStyle: "none", margin: 0, padding: 0 }}>{children}</ol>;
}

export function RowItem({ children, block }: { children: ReactNode; block?: boolean }) {
  return (
    <li className={`flex gap-3 rounded-xl border p-3 ${block ? "flex-col" : "flex-wrap items-center justify-between"}`} style={{ background: "var(--card)", borderColor: "var(--border)" }}>
      {children}
    </li>
  );
}

/** A small square icon button (move up, move down, remove). */
export function IconButton({ label, onClick, disabled, danger, children }: { label: string; onClick: () => void; disabled?: boolean; danger?: boolean; children: ReactNode }) {
  return (
    <button type="button" aria-label={label} title={label} onClick={onClick} disabled={disabled}
      className="flex size-8 items-center justify-center rounded-lg border transition-colors hover:bg-[var(--muted)] disabled:opacity-40"
      style={{ borderColor: "var(--border)", color: danger ? "var(--destructive)" : "var(--muted-foreground)", background: "var(--card)" }}>
      {children}
    </button>
  );
}
