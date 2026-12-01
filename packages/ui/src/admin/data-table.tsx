"use client";

import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { DateField } from "./date-field";
import { SearchSelect } from "../components/search-select";

/** A click or scroll inside an open SearchSelect list (it renders in its own layer) isn't outside the menu. */
const inChoiceList = (node: Node | null) => node instanceof Element && Boolean(node.closest(".lw-ss-positioner"));

export interface Column<T> {
  key: string;
  header: string;
  render?: (row: T) => ReactNode;
  width?: string;
  sortable?: boolean;
  filterable?: boolean;
  /** Choices for the filter; a label shows in place of the value (translated enum names). */
  filterOptions?: (string | { value: string; label: string })[];
  /** "dateRange" filters between two dates, kept as `<key>.from` and `<key>.to` (YYYY-MM-DD). */
  filterType?: "text" | "dateRange";
  hidden?: boolean;
}

export interface RowAction<T> {
  label: string;
  icon?: ReactNode;
  variant?: "default" | "danger";
  onClick: (row: T) => void;
  /** Leaves the action out for rows it doesn't apply to; a row with no action left shows no menu. */
  hidden?: (row: T) => boolean;
}

/** What the list shows: search text, a value per filtered column, and the sort. */
export interface TableQuery {
  search: string;
  filters: Record<string, string>;
  sortKey: string | null;
  sortDir: "asc" | "desc";
}

export const EMPTY_TABLE_QUERY: TableQuery = { search: "", filters: {}, sortKey: null, sortDir: "asc" };

/** A named query the person saved and can go back to. */
export interface SavedTableView {
  id: string;
  name: string;
  query: TableQuery;
}

/** For a list the API pages, searches and sorts: the table shows `data` as the current page
 * and reports every change instead of filtering itself. */
export interface ServerPaging {
  total: number;
  page: number;
  pageSize: number;
  onPage: (page: number) => void;
  onPageSize: (pageSize: number) => void;
}

export interface DataTableLabels {
  search: string;
  clearSearch: string;
  filter: string;
  filterBy: string;
  all: string;
  clearFilters: string;
  columns: string;
  showColumns: string;
  views: string;
  saveView: string;
  viewName: string;
  save: string;
  deleteView: string;
  noViews: string;
  showing: (from: number, to: number, total: number) => string;
  perPage: string;
  previous: string;
  next: string;
  empty: string;
  rowActions: string;
  from: string;
  to: string;
  sortBy: (column: string) => string;
  /** The header checkbox: every row on this page. */
  selectPage: string;
  /** A row's checkbox, named for the row. */
  selectRow: (row: string) => string;
}

/** Rows the person has ticked, by key, for an action on all of them. The caller keeps the set, so a
 * selection survives paging. */
export interface TableSelection<T> {
  selected: ReadonlySet<string>;
  onChange: (next: Set<string>) => void;
  /** The row's key; its `id` when not given. */
  rowKey?: (row: T) => string;
  /** What a row's checkbox is called for a screen reader, such as the member's name. */
  rowLabel: (row: T) => string;
}

const ENGLISH: DataTableLabels = {
  search: "Search...",
  clearSearch: "Clear search",
  filter: "Filter",
  filterBy: "Filter by",
  all: "All",
  clearFilters: "Clear all filters",
  columns: "Columns",
  showColumns: "Show columns",
  views: "Views",
  saveView: "Save current view",
  viewName: "View name",
  save: "Save",
  deleteView: "Delete view",
  noViews: "No saved views yet.",
  showing: (from, to, total) => `Showing ${from}–${to} of ${total}`,
  perPage: "Per page:",
  previous: "Previous page",
  next: "Next page",
  empty: "No records found.",
  rowActions: "Actions",
  from: "From",
  to: "To",
  sortBy: (column) => `Sort by ${column}`,
  selectPage: "Select every row on this page",
  selectRow: (row) => `Select ${row}`,
};

interface DataTableProps<T extends Record<string, unknown>> {
  columns: Column<T>[];
  data: T[];
  rowActions?: RowAction<T>[];
  onRowClick?: (row: T) => void;
  /** A colour for a thin edge on the row's start, for a status read at a glance. Always paired with a labelled cell. */
  rowAccent?: (row: T) => string | undefined;
  pageSize?: number;
  searchable?: boolean;
  searchPlaceholder?: string;
  toolbar?: ReactNode;
  emptyMessage?: string;
  isLoading?: boolean;
  /** Keeps hidden columns in this browser when the caller doesn't manage them itself. */
  storageKey?: string;
  /** Hidden columns, when the caller keeps them (for example per user on the server). */
  hiddenColumns?: string[];
  onHiddenColumnsChange?: (hidden: string[]) => void;
  /** The query, when the caller keeps it; required with `server`. */
  query?: TableQuery;
  onQueryChange?: (query: TableQuery) => void;
  server?: ServerPaging;
  /** Saved views; the Views menu appears when `onSaveView` is given. */
  views?: SavedTableView[];
  onSaveView?: (name: string, query: TableQuery) => void;
  onDeleteView?: (id: string) => void;
  labels?: Partial<DataTableLabels>;
  /** Checkboxes to tick rows for an action on all of them. */
  selection?: TableSelection<T>;
  /** The reader's calendar, for date filters. Gregorian when not given. */
  calendar?: { ethiopian: boolean; locale: "en" | "am" };
}

function readStoredHiddenColumns(storageKey: string, fallback: Set<string>): Set<string> {
  try {
    const raw = window.localStorage.getItem(`lalibela:table-columns:${storageKey}`);
    return raw ? new Set(JSON.parse(raw) as string[]) : fallback;
  } catch {
    return fallback; // storage disabled: the defaults still work
  }
}

/** True on phone-width screens, after mount (the server render always gets the table). */
function useNarrow(query = "(max-width: 640px)") {
  const [narrow, setNarrow] = useState(false);
  useEffect(() => {
    const media = window.matchMedia(query);
    const update = () => setNarrow(media.matches);
    update();
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, [query]);
  return narrow;
}

const icon = { width: 14, height: 14, viewBox: "0 0 14 14", fill: "none", "aria-hidden": true } as const;
const SearchIcon = () => (
  <svg {...icon} style={{ color: "var(--muted-foreground)", flexShrink: 0 }}>
    <circle cx="6" cy="6" r="4.5" stroke="currentColor" strokeWidth="1.4" />
    <path d="M9.5 9.5L12.5 12.5" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
  </svg>
);
const FilterIcon = () => (
  <svg {...icon}><path d="M1 2.5H13L8.5 7.5V12L5.5 10.5V7.5L1 2.5Z" stroke="currentColor" strokeWidth="1.3" strokeLinejoin="round" /></svg>
);
const ColumnsIcon = () => (
  <svg {...icon}>
    <rect x="1" y="2" width="4" height="10" rx="1" stroke="currentColor" strokeWidth="1.3" />
    <rect x="6" y="2" width="4" height="10" rx="1" stroke="currentColor" strokeWidth="1.3" />
    <rect x="11" y="2" width="2" height="10" rx="1" stroke="currentColor" strokeWidth="1.3" />
  </svg>
);
const ViewsIcon = () => (
  <svg {...icon}><path d="M3.5 1.5h7v11L7 10l-3.5 2.5v-11Z" stroke="currentColor" strokeWidth="1.3" strokeLinejoin="round" /></svg>
);
const DotsIcon = () => (
  <svg {...icon}>
    <circle cx="7" cy="3" r="1.2" fill="currentColor" />
    <circle cx="7" cy="7" r="1.2" fill="currentColor" />
    <circle cx="7" cy="11" r="1.2" fill="currentColor" />
  </svg>
);
const Chevron = ({ up }: { up: boolean }) => (
  <svg width="10" height="10" viewBox="0 0 10 10" fill="none" aria-hidden><path d={up ? "M2 7L5 3L8 7" : "M2 3L5 7L8 3"} stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" /></svg>
);

/**
 * Renders its open content into a portal on document.body, positioned by the trigger's own
 * bounding rect, so a menu inside the table's horizontal scroll container isn't clipped by it.
 */
/** `closeOnPick`: a menu of actions closes once one is chosen; a menu of settings stays open. */
function Dropdown({ trigger, children, align = "right", label, closeOnPick = false }: {
  trigger: (open: boolean) => ReactNode; children: ReactNode; align?: "left" | "right"; label?: string; closeOnPick?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [position, setPosition] = useState<{ top?: number; bottom?: number; left?: number; right?: number; maxHeight: number } | null>(null);
  const triggerRef = useRef<HTMLDivElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const outside = (e: MouseEvent) => {
      const target = e.target as Node;
      if (triggerRef.current?.contains(target) || menuRef.current?.contains(target) || inChoiceList(target)) return;
      setOpen(false);
    };
    // Escape inside an open choice list closes that list first.
    const escape = (e: KeyboardEvent) => { if (e.key === "Escape" && !inChoiceList(e.target as Node)) setOpen(false); };
    const close = () => setOpen(false);
    // The page moving away from the trigger closes the menu; scrolling inside the menu doesn't.
    const scrolled = (e: Event) => { if (!menuRef.current?.contains(e.target as Node) && !inChoiceList(e.target as Node)) setOpen(false); };
    document.addEventListener("mousedown", outside);
    document.addEventListener("keydown", escape);
    window.addEventListener("scroll", scrolled, true);
    window.addEventListener("resize", close);
    return () => {
      document.removeEventListener("mousedown", outside);
      document.removeEventListener("keydown", escape);
      window.removeEventListener("scroll", scrolled, true);
      window.removeEventListener("resize", close);
    };
  }, [open]);

  const toggle = () => {
    if (!open && triggerRef.current) {
      const rect = triggerRef.current.getBoundingClientRect();
      const horizontal = align === "right" ? { right: Math.max(8, window.innerWidth - rect.right) } : { left: Math.max(8, rect.left) };
      // Opens downwards unless there's clearly more room above, and scrolls when taller than the room.
      const below = window.innerHeight - rect.bottom - 14;
      const above = rect.top - 14;
      setPosition(below >= 240 || below >= above
        ? { ...horizontal, top: rect.bottom + 6, maxHeight: below }
        : { ...horizontal, bottom: window.innerHeight - rect.top + 6, maxHeight: above });
    }
    setOpen((v) => !v);
  };

  return (
    <div ref={triggerRef} style={{ display: "inline-flex" }}>
      <div onClick={toggle}>{trigger(open)}</div>
      {open && position && createPortal(
        <div ref={menuRef} role="dialog" aria-label={label}
          style={{ position: "fixed", top: position.top, bottom: position.bottom, left: position.left, right: position.right, maxHeight: position.maxHeight, overflowY: "auto", background: "var(--card)", border: "1px solid var(--border)",
            borderRadius: 10, boxShadow: "0 8px 32px rgba(0,0,0,0.12)", zIndex: 100, minWidth: 180, maxWidth: "calc(100vw - 16px)" }}
          onClick={(e) => {
            e.stopPropagation();
            if (closeOnPick && (e.target as HTMLElement).closest("button")) setOpen(false);
          }}>
          {children}
        </div>,
        document.body,
      )}
    </div>
  );
}

const toolButton = (active: boolean): React.CSSProperties => ({
  display: "flex", alignItems: "center", gap: 6, padding: "7px 11px", borderRadius: 8, fontSize: 12, fontWeight: 500, fontFamily: "var(--font-heading)",
  border: `1px solid ${active ? "var(--primary)" : "var(--border)"}`, background: active ? "color-mix(in srgb, var(--primary) 7%, transparent)" : "var(--card)",
  color: active ? "var(--primary)" : "var(--muted-foreground)", cursor: "pointer",
});
const menuHeading: React.CSSProperties = { fontSize: 10, fontWeight: 700, letterSpacing: "0.07em", textTransform: "uppercase", color: "var(--muted-foreground)", padding: "4px 6px 8px" };
const field: React.CSSProperties = { width: "100%", padding: "6px 8px", borderRadius: 7, border: "1px solid var(--border)", background: "var(--background)", fontSize: 12, color: "var(--foreground)", fontFamily: "var(--font-heading)", boxSizing: "border-box" };

function RowActionsMenu<T extends Record<string, unknown>>({ row, actions: all, label }: { row: T; actions: RowAction<T>[]; label: string }) {
  const actions = all.filter((action) => !action.hidden?.(row));
  if (actions.length === 0) return null;
  return (
    <Dropdown label={label} closeOnPick trigger={(open) => (
      <button type="button" aria-label={label} aria-expanded={open}
        style={{ width: 28, height: 28, borderRadius: 7, border: "1px solid var(--border)", background: "transparent", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", color: "var(--muted-foreground)" }}>
        <DotsIcon />
      </button>
    )}>
      <div style={{ padding: 4 }}>
        {actions.map((action, i) => (
          <button key={i} type="button" onClick={() => action.onClick(row)} className="data-table-menu-item" data-danger={action.variant === "danger" || undefined}>
            {action.icon && <span style={{ opacity: 0.7, display: "flex" }}>{action.icon}</span>}
            {action.label}
          </button>
        ))}
      </div>
    </Dropdown>
  );
}

function ColumnToggle({ columns, hidden, onChange, labels }: { columns: { key: string; header: string }[]; hidden: Set<string>; onChange: (key: string) => void; labels: DataTableLabels }) {
  return (
    <Dropdown label={labels.showColumns} trigger={(open) => <button type="button" aria-expanded={open} style={toolButton(false)}><ColumnsIcon /> {labels.columns}</button>}>
      <div style={{ padding: 8 }}>
        <div style={menuHeading}>{labels.showColumns}</div>
        {columns.map((col) => (
          <label key={col.key} className="data-table-menu-item" style={{ color: hidden.has(col.key) ? "var(--muted-foreground)" : "var(--foreground)" }}>
            <input type="checkbox" checked={!hidden.has(col.key)} onChange={() => onChange(col.key)} style={{ accentColor: "var(--primary)", width: 13, height: 13 }} />
            {col.header}
          </label>
        ))}
      </div>
    </Dropdown>
  );
}

/** A text filter that reports a moment after typing stops, so a server list isn't queried per key. */
function TextFilter({ id, value, onChange }: { id: string; value: string; onChange: (value: string) => void }) {
  const [text, setText] = useState(value);
  const [shown, setShown] = useState(value);
  if (value !== shown) {
    setShown(value);
    setText(value);
  }
  // What's typed but not yet applied, so closing the filter (Escape, a click outside) still applies it.
  const pending = useRef<{ text: string; onChange: (value: string) => void } | null>(null);
  pending.current = text === value ? null : { text, onChange };
  const apply = () => {
    if (pending.current) pending.current.onChange(pending.current.text);
    pending.current = null;
  };
  useEffect(() => {
    if (text === value) return;
    const timer = setTimeout(apply, 300);
    return () => clearTimeout(timer);
    // Only the typed text restarts the wait; onChange is recreated on every render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [text]);
  useEffect(() => () => apply(), []);
  return <input id={id} value={text} onChange={(e) => setText(e.target.value)} onBlur={apply}
    onKeyDown={(e) => { if (e.key === "Enter" || e.key === "Escape") apply(); }} style={field} />;
}

const optionValue = (o: string | { value: string; label: string }) => (typeof o === "string" ? o : o.value);
const optionLabel = (o: string | { value: string; label: string }) => (typeof o === "string" ? o : o.label);

function FilterPopover<T extends Record<string, unknown>>({ columns, filters, onChange, onClear, labels, calendar }: {
  columns: Column<T>[]; filters: Record<string, string>; onChange: (key: string, val: string) => void; onClear: () => void; labels: DataTableLabels;
  calendar?: { ethiopian: boolean; locale: "en" | "am" };
}) {
  const filterable = columns.filter((c) => c.filterable || c.filterOptions || c.filterType);
  if (filterable.length === 0) return null;
  const active = Object.values(filters).filter(Boolean).length;
  const small: React.CSSProperties = { fontSize: 10, fontWeight: 600, color: "var(--muted-foreground)", textTransform: "uppercase", letterSpacing: "0.05em" };
  return (
    <Dropdown label={labels.filterBy} trigger={(open) => (
      <button type="button" aria-expanded={open} style={toolButton(active > 0)}>
        <FilterIcon />{labels.filter}
        {active > 0 && <span style={{ background: "var(--primary)", color: "#fff", fontSize: 9, fontWeight: 800, borderRadius: 20, padding: "1px 5px", marginLeft: 2 }}>{active}</span>}
      </button>
    )}>
      <div style={{ padding: 12, minWidth: 240 }} className="flex flex-col gap-2.5">
        <div style={{ ...menuHeading, padding: 0 }}>{labels.filterBy}</div>
        {filterable.map((col) => {
          const id = `table-filter-${col.key}`;
          if (col.filterType === "dateRange") {
            return (
              <fieldset key={col.key} className="flex flex-col gap-1" style={{ border: 0, padding: 0, margin: 0 }}>
                <legend style={small}>{col.header}</legend>
                <div className="grid gap-1.5" style={{ gridTemplateColumns: "1fr 1fr" }}>
                  {(["from", "to"] as const).map((edge) => (
                    <label key={edge} className="flex flex-col gap-0.5" style={{ fontSize: 11, color: "var(--muted-foreground)" }}>
                      {labels[edge]}
                      {calendar?.ethiopian
                        ? <DateField id={`${id}-${edge}`} value={filters[`${col.key}.${edge}`] ?? ""} ethiopian locale={calendar.locale}
                            onChange={(value) => onChange(`${col.key}.${edge}`, value)} />
                        : <input id={`${id}-${edge}`} type="date" value={filters[`${col.key}.${edge}`] ?? ""} onChange={(e) => onChange(`${col.key}.${edge}`, e.target.value)} style={field} />}
                    </label>
                  ))}
                </div>
              </fieldset>
            );
          }
          return (
            <div key={col.key} className="flex flex-col gap-1">
              <label htmlFor={id} style={small}>{col.header}</label>
              {col.filterOptions ? (
                <SearchSelect id={id} value={filters[col.key] ?? ""} onChange={(v) => onChange(col.key, v)} clearable clearLabel={labels.clearFilters}
                  options={[{ value: "", label: labels.all }, ...col.filterOptions.map((opt) => ({ value: optionValue(opt), label: optionLabel(opt) }))]} />
              ) : (
                <TextFilter id={id} value={filters[col.key] ?? ""} onChange={(v) => onChange(col.key, v)} />
              )}
            </div>
          );
        })}
        {active > 0 && (
          <button type="button" onClick={onClear} style={{ ...field, fontWeight: 600, cursor: "pointer", color: "var(--muted-foreground)", background: "transparent" }}>{labels.clearFilters}</button>
        )}
      </div>
    </Dropdown>
  );
}

const sameQuery = (a: TableQuery, b: TableQuery) => JSON.stringify(a) === JSON.stringify(b);

function ViewsMenu({ views, current, onApply, onSave, onDelete, labels }: {
  views: SavedTableView[]; current: TableQuery; onApply: (q: TableQuery) => void; onSave: (name: string, q: TableQuery) => void; onDelete?: (id: string) => void; labels: DataTableLabels;
}) {
  const [name, setName] = useState("");
  return (
    <Dropdown label={labels.views} align="left" trigger={(open) => <button type="button" aria-expanded={open} style={toolButton(views.some((v) => sameQuery(v.query, current)))}><ViewsIcon /> {labels.views}</button>}>
      <div style={{ padding: 8, minWidth: 240 }} className="flex flex-col gap-1">
        {views.length === 0 && <div style={{ fontSize: 12, color: "var(--muted-foreground)", padding: "4px 6px 8px" }}>{labels.noViews}</div>}
        {views.map((view) => (
          <div key={view.id} className="flex items-center gap-1">
            <button type="button" className="data-table-menu-item" aria-pressed={sameQuery(view.query, current)} onClick={() => onApply(view.query)}
              style={{ flex: 1, fontWeight: sameQuery(view.query, current) ? 700 : 500 }}>{view.name}</button>
            {onDelete && (
              <button type="button" aria-label={`${labels.deleteView}: ${view.name}`} title={labels.deleteView} onClick={() => onDelete(view.id)}
                style={{ border: 0, background: "transparent", color: "var(--muted-foreground)", cursor: "pointer", padding: "4px 6px", fontSize: 14, lineHeight: 1 }}>×</button>
            )}
          </div>
        ))}
        <form className="flex gap-1.5" style={{ borderTop: "1px solid var(--border)", paddingTop: 8, marginTop: 4 }}
          onSubmit={(e) => { e.preventDefault(); if (name.trim()) { onSave(name.trim(), current); setName(""); } }}>
          <input aria-label={labels.viewName} placeholder={labels.saveView} value={name} maxLength={60} onChange={(e) => setName(e.target.value)} style={field} />
          <button type="submit" disabled={!name.trim()} style={{ ...toolButton(true), padding: "6px 10px" }}>{labels.save}</button>
        </form>
      </div>
    </Dropdown>
  );
}

function Pagination({ page, total, pageSize, onPage, onPageSize, labels }: { page: number; total: number; pageSize: number; onPage: (p: number) => void; onPageSize: (s: number) => void; labels: DataTableLabels }) {
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  if (total === 0) return null;
  const from = (page - 1) * pageSize + 1;
  const to = Math.min(page * pageSize, total);

  const pages: (number | "…")[] = [];
  if (totalPages <= 7) {
    for (let i = 1; i <= totalPages; i++) pages.push(i);
  } else {
    pages.push(1);
    if (page > 3) pages.push("…");
    for (let i = Math.max(2, page - 1); i <= Math.min(totalPages - 1, page + 1); i++) pages.push(i);
    if (page < totalPages - 2) pages.push("…");
    pages.push(totalPages);
  }
  const button: React.CSSProperties = { width: 32, height: 32, borderRadius: 8, border: "1px solid var(--border)", background: "transparent", display: "flex", alignItems: "center",
    justifyContent: "center", fontSize: 12, fontFamily: "var(--font-heading)", fontWeight: 500, color: "var(--foreground)", cursor: "pointer" };

  return (
    <div className="flex items-center justify-between px-1 gap-3 flex-wrap">
      <div className="flex items-center gap-3 flex-wrap">
        <span style={{ fontSize: 12, color: "var(--muted-foreground)", fontVariantNumeric: "tabular-nums" }}>{labels.showing(from, to, total)}</span>
        <label className="flex items-center gap-1.5" style={{ fontSize: 11, color: "var(--muted-foreground)" }}>
          {labels.perPage}
          {/* The size in use is always offered, so the choice shown is the rows shown. */}
          <SearchSelect className="lw-ss-mini" aria-label={labels.perPage} value={String(pageSize)} searchable={false}
            onChange={(v) => { onPageSize(Number(v)); onPage(1); }}
            options={[...new Set([10, 20, 50, 100, pageSize])].sort((a, b) => a - b).map((n) => ({ value: String(n), label: String(n) }))} />
        </label>
      </div>
      <div className="flex items-center gap-1">
        <button type="button" aria-label={labels.previous} disabled={page === 1} onClick={() => onPage(page - 1)} style={{ ...button, opacity: page === 1 ? 0.35 : 1, cursor: page === 1 ? "not-allowed" : "pointer" }}>
          <svg {...icon}><path d="M8.5 3L5 7L8.5 11" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" /></svg>
        </button>
        {pages.map((p, i) => p === "…"
          ? <span key={`gap-${i}`} style={{ width: 32, textAlign: "center", fontSize: 12, color: "var(--muted-foreground)" }}>…</span>
          : (
            <button key={p} type="button" aria-current={page === p ? "page" : undefined} onClick={() => onPage(p)}
              style={{ ...button, background: page === p ? "var(--primary)" : "transparent", color: page === p ? "#fff" : "var(--foreground)", borderColor: page === p ? "var(--primary)" : "var(--border)", fontWeight: page === p ? 700 : 500 }}>
              {p}
            </button>
          ))}
        <button type="button" aria-label={labels.next} disabled={page === totalPages} onClick={() => onPage(page + 1)} style={{ ...button, opacity: page === totalPages ? 0.35 : 1, cursor: page === totalPages ? "not-allowed" : "pointer" }}>
          <svg {...icon}><path d="M5.5 3L9 7L5.5 11" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" /></svg>
        </button>
      </div>
    </div>
  );
}

function EmptyRows({ message }: { message: string }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 8, padding: "40px 20px", color: "var(--muted-foreground)", fontSize: 13, textAlign: "center" }}>
      <svg width="36" height="36" viewBox="0 0 36 36" fill="none" style={{ opacity: 0.3 }} aria-hidden>
        <circle cx="18" cy="18" r="16" stroke="currentColor" strokeWidth="1.5" />
        <path d="M12 18h12M18 12v12" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" opacity=".4" />
      </svg>
      {message}
    </div>
  );
}

/**
 * The portal's list. With `server`, the API pages, searches and sorts, and the table reports each
 * change through `onQueryChange` and the paging callbacks; without it, the table does all of that
 * itself over `data` (for short lists). On phone-width screens each row is a card. Columns can be
 * hidden and queries saved as views; the caller decides where those are kept.
 */
export function DataTable<T extends Record<string, unknown>>({
  columns,
  data,
  rowActions,
  onRowClick,
  rowAccent,
  pageSize: initialPageSize = 10,
  searchable = true,
  searchPlaceholder,
  toolbar,
  emptyMessage,
  isLoading,
  storageKey,
  hiddenColumns,
  onHiddenColumnsChange,
  query: controlledQuery,
  onQueryChange,
  server,
  views = [],
  onSaveView,
  onDeleteView,
  labels: labelOverrides,
  selection,
  calendar,
}: DataTableProps<T>) {
  const labels = { ...ENGLISH, ...labelOverrides };
  const narrow = useNarrow();
  const [localPage, setLocalPage] = useState(1);
  const [localPageSize, setLocalPageSize] = useState(initialPageSize);

  // The query: kept by the caller when it passes one, otherwise here.
  const [localQuery, setLocalQuery] = useState<TableQuery>(EMPTY_TABLE_QUERY);
  const query = controlledQuery ?? localQuery;
  const setQuery = (next: TableQuery) => {
    if (!controlledQuery) setLocalQuery(next);
    onQueryChange?.(next);
    if (server) server.onPage(1);
    else setLocalPage(1);
  };

  // Typing searches a moment after the last key, so a server list isn't queried per keystroke.
  const [searchText, setSearchText] = useState(query.search);
  const [shownSearch, setShownSearch] = useState(query.search);
  if (query.search !== shownSearch) {
    // A saved view or cleared filters changed the search from outside the box.
    setShownSearch(query.search);
    setSearchText(query.search);
  }
  const latest = useRef({ query, setQuery });
  useEffect(() => {
    latest.current = { query, setQuery };
  });
  useEffect(() => {
    if (searchText === latest.current.query.search) return;
    const timer = setTimeout(() => latest.current.setQuery({ ...latest.current.query, search: searchText }), server ? 300 : 0);
    return () => clearTimeout(timer);
  }, [searchText, server]);

  // Hidden columns: the caller's, or this browser's (storageKey), or each column's default.
  const defaults = useMemo(() => new Set(columns.filter((c) => c.hidden).map((c) => c.key)), [columns]);
  const [storedHidden, setStoredHidden] = useState<Set<string> | null>(null);
  useEffect(() => {
    if (storageKey && !hiddenColumns) setStoredHidden(readStoredHiddenColumns(storageKey, defaults));
  }, [storageKey, hiddenColumns, defaults]);
  // A change shows at once; the caller's saved columns take over again when they next change.
  const [pendingHidden, setPendingHidden] = useState<Set<string> | null>(null);
  const savedKey = hiddenColumns?.join("|");
  useEffect(() => setPendingHidden(null), [savedKey]);
  const hidden = pendingHidden ?? (hiddenColumns ? new Set(hiddenColumns) : storedHidden ?? defaults);
  const toggleColumn = (key: string) => {
    const next = new Set(hidden);
    if (next.has(key)) next.delete(key);
    else next.add(key);
    if (onHiddenColumnsChange) {
      setPendingHidden(next);
      onHiddenColumnsChange([...next]);
      return;
    }
    setStoredHidden(next);
    if (storageKey) {
      try { window.localStorage.setItem(`lalibela:table-columns:${storageKey}`, JSON.stringify([...next])); } catch { /* not remembered, still applied */ }
    }
  };

  const visible = columns.filter((c) => !hidden.has(c.key));
  const hasActions = !!rowActions && rowActions.length > 0;
  const keyOf = (row: T) => selection?.rowKey?.(row) ?? String(row.id);

  const filtered = useMemo(() => {
    if (server) return data;
    let rows = data;
    if (query.search.trim()) {
      const q = query.search.toLowerCase();
      rows = rows.filter((row) => Object.values(row).some((v) => String(v ?? "").toLowerCase().includes(q)));
    }
    for (const [key, val] of Object.entries(query.filters)) {
      if (!val) continue;
      const range = key.match(/^(.*)\.(from|to)$/);
      if (range) {
        // Dates compare as text (YYYY-MM-DD); "to" includes that whole day.
        const [, column, edge] = range;
        rows = rows.filter((row) => {
          const day = String(row[column] ?? "").slice(0, 10);
          return edge === "from" ? day >= val : day <= val;
        });
      } else {
        const exact = columns.find((c) => c.key === key)?.filterOptions;
        rows = rows.filter((row) => exact ? String(row[key] ?? "") === val : String(row[key] ?? "").toLowerCase().includes(val.toLowerCase()));
      }
    }
    if (query.sortKey) {
      const key = query.sortKey;
      rows = [...rows].sort((a, b) => {
        const cmp = String(a[key] ?? "").localeCompare(String(b[key] ?? ""), undefined, { numeric: true });
        return query.sortDir === "asc" ? cmp : -cmp;
      });
    }
    return rows;
  }, [data, query, server, columns]);

  const page = server?.page ?? localPage;
  const pageSize = server?.pageSize ?? localPageSize;
  const total = server?.total ?? filtered.length;
  const rows = server ? data : filtered.slice((page - 1) * pageSize, page * pageSize);

  const sort = (key: string) =>
    setQuery({ ...query, sortKey: key, sortDir: query.sortKey === key && query.sortDir === "asc" ? "desc" : "asc" });
  const setFilter = (key: string, val: string) => setQuery({ ...query, filters: { ...query.filters, [key]: val } });
  const cell = (col: Column<T>, row: T) => (col.render ? col.render(row) : String(row[col.key] ?? ""));
  const empty = emptyMessage ?? labels.empty;

  return (
    <div style={{ display: "flex", flexDirection: "column", minWidth: 0 }}>
      <div className="flex items-center gap-2 px-4 py-3 flex-wrap" style={{ background: "var(--card)", borderRadius: "12px 12px 0 0", border: "1px solid var(--border)", borderBottom: "none" }}>
        {searchable && (
          <div className="flex items-center gap-2 flex-1" style={{ minWidth: 160, maxWidth: 320, background: "var(--background)", border: "1px solid var(--border)", borderRadius: 8, padding: "7px 11px" }}>
            <SearchIcon />
            <input type="search" aria-label={searchPlaceholder ?? labels.search} value={searchText} onChange={(e) => setSearchText(e.target.value)} placeholder={searchPlaceholder ?? labels.search}
              style={{ border: "none", background: "transparent", outline: "none", fontSize: 12, color: "var(--foreground)", width: "100%", fontFamily: "var(--font-heading)" }} />
            {searchText && (
              <button type="button" aria-label={labels.clearSearch} onClick={() => setSearchText("")} style={{ background: "none", border: "none", cursor: "pointer", color: "var(--muted-foreground)", display: "flex", padding: 0 }}>
                <svg width="12" height="12" viewBox="0 0 12 12" fill="none" aria-hidden><path d="M2 2L10 10M10 2L2 10" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" /></svg>
              </button>
            )}
          </div>
        )}
        <FilterPopover columns={columns} filters={query.filters} onChange={setFilter} onClear={() => setQuery({ ...query, filters: {} })} labels={labels} calendar={calendar} />
        {!narrow && <ColumnToggle columns={columns.filter((c) => c.key !== "actions")} hidden={hidden} onChange={toggleColumn} labels={labels} />}
        {onSaveView && <ViewsMenu views={views} current={query} onApply={setQuery} onSave={onSaveView} onDelete={onDeleteView} labels={labels} />}
        {!server && filtered.length !== data.length && (
          <span style={{ fontSize: 11, color: "var(--muted-foreground)", fontFamily: "var(--font-mono)" }}>{filtered.length} / {data.length}</span>
        )}
        <div style={{ flex: 1 }} />
        {toolbar}
      </div>

      {narrow ? (
        <ul style={{ border: "1px solid var(--border)", listStyle: "none", margin: 0, padding: 8, display: "flex", flexDirection: "column", gap: 8, background: "var(--background)" }}>
          {isLoading && rows.length === 0 && Array.from({ length: 3 }).map((_, i) => (
            <li key={i} style={{ height: 84, borderRadius: 10, background: "var(--muted)" }} />
          ))}
          {!isLoading && rows.length === 0 && <li><EmptyRows message={empty} /></li>}
          {rows.map((row, i) => {
            const [title, ...rest] = visible;
            return (
              <li key={String(row.id ?? i)} className="data-table-card" data-clickable={onRowClick ? true : undefined}
                style={rowAccent?.(row) ? { boxShadow: `inset 3px 0 0 ${rowAccent(row)}` } : undefined}
                tabIndex={onRowClick ? 0 : undefined} onClick={() => onRowClick?.(row)}
                onKeyDown={(e) => { if (onRowClick && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); onRowClick(row); } }}>
                <div className="flex items-start justify-between gap-2">
                  {selection && <div onClick={(e) => e.stopPropagation()} style={{ paddingTop: 2 }}>
                    <RowCheckbox id={keyOf(row)} selection={selection} label={labels.selectRow(selection.rowLabel(row))} /></div>}
                  <div style={{ fontWeight: 600, fontSize: 14, minWidth: 0, overflowWrap: "anywhere", flex: 1 }}>{title && cell(title, row)}</div>
                  {hasActions && <div onClick={(e) => e.stopPropagation()}><RowActionsMenu row={row} actions={rowActions!} label={labels.rowActions} /></div>}
                </div>
                <dl style={{ display: "grid", gridTemplateColumns: "minmax(88px, auto) 1fr", gap: "6px 12px", margin: "8px 0 0", fontSize: 13 }}>
                  {rest.filter((c) => c.key !== "actions").map((col) => (
                    <div key={col.key} style={{ display: "contents" }}>
                      <dt style={{ color: "var(--muted-foreground)", fontSize: 11, textTransform: "uppercase", letterSpacing: "0.05em", paddingTop: 2 }}>{col.header}</dt>
                      <dd style={{ margin: 0, minWidth: 0, overflowWrap: "anywhere" }}>{cell(col, row)}</dd>
                    </div>
                  ))}
                </dl>
              </li>
            );
          })}
        </ul>
      ) : (
        // Focusable, so a keyboard can scroll a table wider than the screen.
        <div tabIndex={0} style={{ border: "1px solid var(--border)", overflowX: "auto" }}>
          <table aria-busy={isLoading && rows.length === 0 ? true : undefined} style={{ width: "100%", borderCollapse: "collapse", minWidth: 600 }}>
            <thead>
              <tr style={{ background: "var(--background)" }}>
                {selection && <th scope="col" style={{ padding: "10px 0 10px 14px", width: 34, borderBottom: "1px solid var(--border)" }}>
                  <PageCheckbox rows={rows.map(keyOf)} selection={selection} label={labels.selectPage} />
                </th>}
                {visible.map((col) => {
                  const sorted = query.sortKey === col.key;
                  return (
                    <th key={col.key} scope="col" aria-sort={sorted ? (query.sortDir === "asc" ? "ascending" : "descending") : undefined}
                      style={{ padding: "10px 14px", textAlign: "left", fontSize: 10, fontWeight: 700, color: "var(--muted-foreground)", textTransform: "uppercase",
                        letterSpacing: "0.07em", borderBottom: "1px solid var(--border)", width: col.width, whiteSpace: "nowrap" }}>
                      {col.sortable ? (
                        <button type="button" onClick={() => sort(col.key)} title={labels.sortBy(col.header)}
                          style={{ display: "flex", alignItems: "center", gap: 4, font: "inherit", letterSpacing: "inherit", textTransform: "inherit", color: "inherit", background: "none", border: 0, padding: 0, cursor: "pointer" }}>
                          {col.header}
                          <span style={{ display: "flex", flexDirection: "column", opacity: sorted ? 1 : 0.3 }}>
                            <span style={{ opacity: sorted && query.sortDir === "asc" ? 1 : 0.4 }}><Chevron up /></span>
                            <span style={{ opacity: sorted && query.sortDir === "desc" ? 1 : 0.4, marginTop: -4 }}><Chevron up={false} /></span>
                          </span>
                        </button>
                      ) : col.header}
                    </th>
                  );
                })}
                {hasActions && <th scope="col" style={{ padding: "10px 14px", width: 50, borderBottom: "1px solid var(--border)" }}><span className="sr-only">{labels.rowActions}</span></th>}
              </tr>
            </thead>
            <tbody>
              {isLoading && rows.length === 0 ? (
                Array.from({ length: Math.min(pageSize, 5) }).map((_, i) => (
                  <tr key={`skeleton-${i}`} style={{ borderBottom: "1px solid var(--border)" }}>
                    {selection && <td />}
                    {visible.map((c) => <td key={c.key} style={{ padding: "12px 14px" }}><div style={{ height: 14, width: "70%", borderRadius: 4, background: "var(--muted)" }} /></td>)}
                    {hasActions && <td />}
                  </tr>
                ))
              ) : rows.length === 0 ? (
                <tr><td colSpan={visible.length + (hasActions ? 1 : 0) + (selection ? 1 : 0)}><EmptyRows message={empty} /></td></tr>
              ) : (
                rows.map((row, i) => (
                  <tr key={String(row.id ?? i)} className="data-table-row" data-clickable={onRowClick ? true : undefined}
                    style={{ borderBottom: i < rows.length - 1 ? "1px solid var(--border)" : "none",
                      ...(selection?.selected.has(keyOf(row)) ? { background: "color-mix(in srgb, var(--primary) 6%, var(--card))" } : {}) }}
                    onClick={() => onRowClick?.(row)}>
                    {selection && <td style={{ padding: "12px 0 12px 14px", width: 34, verticalAlign: "middle" }} onClick={(e) => e.stopPropagation()}>
                      <RowCheckbox id={keyOf(row)} selection={selection} label={labels.selectRow(selection.rowLabel(row))} />
                    </td>}
                    {visible.map((col, c) => (
                      <td key={col.key} style={{ padding: "12px 14px", fontSize: 13, color: "var(--foreground)", verticalAlign: "middle",
                        ...(c === 0 && rowAccent?.(row) ? { boxShadow: `inset 3px 0 0 ${rowAccent(row)}` } : {}) }}
                        onClick={(e) => { if (col.key === "actions") e.stopPropagation(); }}>
                        {cell(col, row)}
                      </td>
                    ))}
                    {hasActions && (
                      <td style={{ padding: "12px 14px", verticalAlign: "middle", textAlign: "right" }} onClick={(e) => e.stopPropagation()}>
                        <RowActionsMenu row={row} actions={rowActions!} label={labels.rowActions} />
                      </td>
                    )}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}

      <div style={{ background: "var(--card)", borderRadius: "0 0 12px 12px", border: "1px solid var(--border)", borderTop: "none", padding: "12px 16px" }}>
        <Pagination page={page} total={total} pageSize={pageSize} labels={labels}
          onPage={server?.onPage ?? setLocalPage} onPageSize={server?.onPageSize ?? setLocalPageSize} />
      </div>
    </div>
  );
}

function RowCheckbox<T>({ id, selection, label }: { id: string; selection: TableSelection<T>; label: string }) {
  return <input type="checkbox" aria-label={label} checked={selection.selected.has(id)} style={{ accentColor: "var(--primary)", width: 16, height: 16, cursor: "pointer" }}
    onChange={(e) => {
      const next = new Set(selection.selected);
      if (e.target.checked) next.add(id); else next.delete(id);
      selection.onChange(next);
    }} />;
}

/** Ticks or clears every row on the page; shows a dash when only some are ticked. */
function PageCheckbox<T>({ rows, selection, label }: { rows: string[]; selection: TableSelection<T>; label: string }) {
  const ticked = rows.filter((id) => selection.selected.has(id)).length;
  return <input type="checkbox" aria-label={label} checked={rows.length > 0 && ticked === rows.length} disabled={rows.length === 0}
    ref={(el) => { if (el) el.indeterminate = ticked > 0 && ticked < rows.length; }}
    style={{ accentColor: "var(--primary)", width: 16, height: 16, cursor: "pointer" }}
    onChange={(e) => {
      const next = new Set(selection.selected);
      for (const id of rows) { if (e.target.checked) next.add(id); else next.delete(id); }
      selection.onChange(next);
    }} />;
}
