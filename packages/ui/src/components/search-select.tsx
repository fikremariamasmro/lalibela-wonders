"use client";

import * as React from "react";
import { Combobox } from "@base-ui/react/combobox";
import { Check, ChevronsUpDown, Search, X } from "lucide-react";

export interface SearchSelectOption {
  value: string;
  label: string;
  /** A second line under the label, such as a region or what a choice means. */
  hint?: string;
  /** Options with the same group are listed under its heading, in the order the groups first appear. */
  group?: string;
  disabled?: boolean;
}

interface Group { value: string; items: SearchSelectOption[] }

export interface SearchSelectProps {
  id?: string;
  name?: string;
  value: string;
  onChange: (value: string) => void;
  options: SearchSelectOption[];
  placeholder?: string;
  searchPlaceholder?: string;
  emptyText?: string;
  clearLabel?: string;
  /** Show a search box in the list; on by default from 8 options. */
  searchable?: boolean;
  /** Offer a way back to no choice (the option whose value is ""). */
  clearable?: boolean;
  disabled?: boolean;
  required?: boolean;
  invalid?: boolean;
  "aria-label"?: string;
  "aria-describedby"?: string;
  className?: string;
  /** "admin" (compact, the portal) or "public" (larger, the sites). */
  size?: "admin" | "public";
}

const fold = (s: string) => s.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();

/**
 * One choice from a list: a button that opens the list, with a search box for long lists, groups, hints and a
 * check on the chosen one. Built on Base UI's combobox, so it is keyboard and screen-reader friendly, as BranaPay's
 * shared select. Searching ignores accents ("cote" finds "Côte d'Ivoire").
 */
export function SearchSelect({
  id, name, value, onChange, options, placeholder, searchPlaceholder = "Search…", emptyText = "No matches", clearLabel = "Clear",
  searchable, clearable = false, disabled, required, invalid, className, size = "admin", ...aria
}: SearchSelectProps) {
  const empty = options.find((o) => o.value === "");
  const choices = React.useMemo(() => options.filter((o) => o.value !== ""), [options]);
  const selected = choices.find((o) => o.value === value) ?? null;
  const search = searchable ?? choices.length >= 8;
  const grouped = choices.some((o) => o.group);
  const items = React.useMemo<SearchSelectOption[] | Group[]>(() => {
    if (!grouped) return choices;
    const groups: Group[] = [];
    for (const o of choices) {
      const key = o.group ?? "";
      let g = groups.find((x) => x.value === key);
      if (!g) groups.push(g = { value: key, items: [] });
      g.items.push(o);
    }
    return groups;
  }, [choices, grouped]);

  const item = (o: SearchSelectOption) => (
    <Combobox.Item key={o.value} value={o} disabled={o.disabled} className="lw-ss-item">
      <span className="lw-ss-item-text">
        <span>{o.label}</span>
        {o.hint ? <span className="lw-ss-hint">{o.hint}</span> : null}
      </span>
      <Combobox.ItemIndicator className="lw-ss-check"><Check size={15} aria-hidden="true" /></Combobox.ItemIndicator>
    </Combobox.Item>
  );

  return (
    <Combobox.Root<SearchSelectOption>
      items={items}
      value={selected}
      onValueChange={(o) => onChange(o?.value ?? "")}
      itemToStringLabel={(o) => o.label}
      itemToStringValue={(o) => o.value}
      isItemEqualToValue={(a, b) => a.value === b.value}
      filter={(o, query) => fold(`${o.label} ${o.hint ?? ""} ${o.value}`).includes(fold(query.trim()))}
      name={name}
      required={required}
      disabled={disabled}
      autoHighlight
    >
      <div className={`lw-ss lw-ss-${size}${className ? ` ${className}` : ""}`}>
        <Combobox.Trigger id={id} className="lw-ss-trigger" aria-invalid={invalid || undefined} aria-label={aria["aria-label"]} aria-describedby={aria["aria-describedby"]}>
          <Combobox.Value placeholder={<span className="lw-ss-placeholder">{placeholder ?? empty?.label ?? ""}</span>}>
            {(o: SearchSelectOption | null) => (o ? <span className="lw-ss-value">{o.label}</span> : <span className="lw-ss-placeholder">{placeholder ?? empty?.label ?? ""}</span>)}
          </Combobox.Value>
          <ChevronsUpDown size={15} aria-hidden="true" className="lw-ss-chevron" />
        </Combobox.Trigger>
        {clearable && selected && !disabled ? (
          <button type="button" className="lw-ss-clear" aria-label={clearLabel} onClick={() => onChange("")}><X size={14} aria-hidden="true" /></button>
        ) : null}
      </div>
      <Combobox.Portal>
        <Combobox.Positioner className={`lw-ss-positioner lw-ss-${size}`} sideOffset={6} align="start">
          <Combobox.Popup className="lw-ss-popup" aria-label={aria["aria-label"]}>
            <div className={search ? "lw-ss-search" : "lw-ss-search lw-ss-search-hidden"}>
              <Search size={15} aria-hidden="true" />
              <Combobox.Input placeholder={searchPlaceholder} className="lw-ss-input" aria-label={searchPlaceholder} />
            </div>
            <Combobox.Empty className="lw-ss-empty">{emptyText}</Combobox.Empty>
            <Combobox.List className="lw-ss-list">
              {grouped
                ? (g: Group) => (
                  <Combobox.Group key={g.value} items={g.items} className="lw-ss-group">
                    {g.value ? <Combobox.GroupLabel className="lw-ss-group-label">{g.value}</Combobox.GroupLabel> : null}
                    <Combobox.Collection>{(o: SearchSelectOption) => item(o)}</Combobox.Collection>
                  </Combobox.Group>
                )
                : (o: SearchSelectOption) => item(o)}
            </Combobox.List>
          </Combobox.Popup>
        </Combobox.Positioner>
      </Combobox.Portal>
    </Combobox.Root>
  );
}
