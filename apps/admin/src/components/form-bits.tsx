"use client";

import { useId, type ReactNode } from "react";
import { CircleAlert, CircleCheck, Info } from "lucide-react";
import { FormField, Input } from "@lalibela/ui";

/** A labelled input with its hint or error, announced to screen readers: the shared FormField and Input. */
export function Field(props: {
  label: string;
  name: string;
  type?: string;
  value: string;
  onChange: (value: string) => void;
  error?: string;
  autoComplete?: string;
  inputMode?: "numeric" | "text" | "email" | "decimal";
  hint?: string;
  required?: boolean;
  autoFocus?: boolean;
  disabled?: boolean;
  placeholder?: string;
  maxLength?: number;
}) {
  const id = useId();
  return (
    <FormField label={props.label} htmlFor={id} error={props.error || undefined} hint={props.hint}>
      <Input id={id} name={props.name} type={props.type ?? "text"} value={props.value} onChange={(e) => props.onChange(e.target.value)}
        autoComplete={props.autoComplete} inputMode={props.inputMode} required={props.required} autoFocus={props.autoFocus} disabled={props.disabled}
        placeholder={props.placeholder} maxLength={props.maxLength} invalid={Boolean(props.error)} />
    </FormField>
  );
}

const TONES = {
  error: { bg: "#fdecea", border: "#f5c2bd", text: "#8f1d14", Icon: CircleAlert },
  success: { bg: "#ecf7f0", border: "#bfe3cc", text: "#1f5f3a", Icon: CircleCheck },
  info: { bg: "var(--secondary)", border: "var(--border)", text: "var(--secondary-foreground)", Icon: Info },
} as const;

/** A short message about the screen or the last action: error (announced at once), success or info. */
export function Alert({ kind, children }: { kind: "error" | "success" | "info"; children: ReactNode }) {
  if (!children) return null;
  const tone = TONES[kind];
  return (
    <div role={kind === "error" ? "alert" : "status"} className="flex items-start gap-2.5"
      style={{ padding: "10px 12px", borderRadius: 10, border: `1px solid ${tone.border}`, background: tone.bg, color: tone.text, fontSize: 13, lineHeight: 1.5 }}>
      <tone.Icon aria-hidden className="mt-0.5 size-4 shrink-0" />
      <div className="min-w-0">{children}</div>
    </div>
  );
}
