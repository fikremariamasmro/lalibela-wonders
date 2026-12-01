"use client";

import { Input } from "./field";

/** A Gregorian date (yyyy-mm-dd), as the API stores it, with the browser's own date input.
 * (BranaPay's version also picks Ethiopian dates; the admin works in Gregorian dates only.) */
export function DateField({ id, value, onChange, min, max, required, ariaLabel, invalid, disabled }: {
  id: string; value: string; onChange: (value: string) => void; ethiopian?: boolean; locale?: string;
  min?: string; max?: string; required?: boolean; ariaLabel?: string; invalid?: boolean; disabled?: boolean;
}) {
  return <Input id={id} type="date" value={value} min={min} max={max} required={required} aria-label={ariaLabel} invalid={invalid} disabled={disabled}
    onChange={(e) => onChange(e.target.value)} />;
}
