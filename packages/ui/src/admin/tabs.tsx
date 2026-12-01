"use client";

import { useId, useRef, type ReactNode } from "react";

export interface TabItem<T extends string> {
  value: T;
  label: ReactNode;
  /** A count or marker shown after the label. */
  badge?: ReactNode;
}

interface TabsProps<T extends string> {
  /** Names the set of tabs for screen readers ("Payments"). */
  label: string;
  items: TabItem<T>[];
  value: T;
  onChange: (value: T) => void;
  /** "underline" for a page's sections, "pill" for a switch inside a card. */
  variant?: "underline" | "pill";
  /** Prefix for the tab and panel ids, when two sets of tabs could share a page. */
  idPrefix?: string;
}

export const tabId = (prefix: string, value: string) => `${prefix}-tab-${value}`;
export const tabPanelId = (prefix: string, value: string) => `${prefix}-panel-${value}`;

/**
 * Tabs as the WAI-ARIA pattern has them: one tab stop for the set, arrow keys (and Home/End) move
 * between tabs and select them, and each tab names the panel it shows. Pair with <TabPanel>.
 * On phones the row scrolls instead of wrapping.
 */
export function Tabs<T extends string>({ label, items, value, onChange, variant = "underline", idPrefix }: TabsProps<T>) {
  const generated = useId().replace(/:/g, "");
  const prefix = idPrefix ?? generated;
  const refs = useRef<Record<string, HTMLButtonElement | null>>({});

  const move = (index: number) => {
    const next = items[(index + items.length) % items.length];
    onChange(next.value);
    refs.current[next.value]?.focus();
  };

  return (
    <div role="tablist" aria-label={label} className={`bp-tabs bp-tabs-${variant}`}
      onKeyDown={(e) => {
        const current = items.findIndex((i) => i.value === value);
        if (e.key === "ArrowRight") { e.preventDefault(); move(current + 1); }
        else if (e.key === "ArrowLeft") { e.preventDefault(); move(current - 1); }
        else if (e.key === "Home") { e.preventDefault(); move(0); }
        else if (e.key === "End") { e.preventDefault(); move(items.length - 1); }
      }}>
      {items.map((item) => {
        const selected = item.value === value;
        return (
          <button
            key={item.value}
            ref={(el) => { refs.current[item.value] = el; }}
            type="button"
            role="tab"
            id={tabId(prefix, item.value)}
            aria-selected={selected}
            aria-controls={tabPanelId(prefix, item.value)}
            tabIndex={selected ? 0 : -1}
            onClick={() => onChange(item.value)}
          >
            {item.label}
            {item.badge != null && <span className="bp-tabs-badge">{item.badge}</span>}
          </button>
        );
      })}
    </div>
  );
}

/** The content of the selected tab, labelled by it. */
export function TabPanel({ value, idPrefix, children, className }: { value: string; idPrefix: string; children: ReactNode; className?: string }) {
  return (
    <div role="tabpanel" id={tabPanelId(idPrefix, value)} aria-labelledby={tabId(idPrefix, value)} tabIndex={0} className={className ?? "min-w-0"}>
      {children}
    </div>
  );
}
