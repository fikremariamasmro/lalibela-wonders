"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { useFormatter, useTranslations } from "next-intl";
import { toast } from "sonner";
import { AlertTriangle, CheckCircle2, ChevronLeft, ChevronRight, Copy, Download, Filter, History, Info, Link2, UserRound, X, XOctagon } from "lucide-react";
import { Badge, Button, DataTable, DateField, DetailPanel, FieldRow, FormDrawer, FormField, FormSection, Input, Select, type Column } from "@lalibela/ui";
import { AUDIT_FILTERS, OUTCOMES, auditHref, type AuditFilterKey, type AuditFilters } from "@/lib/audit";

export interface AuditEntry {
  id: string; createdAtUtc: string; action: string; module: string; description: string; outcome: string;
  actor: { id: string; name: string | null; email: string | null } | null;
  entityType: string; entityId: string; details: unknown; correlationId: string | null; ipAddress: string | null;
}
export interface AuditAction { code: string; module: string; description: string; outcome: string }

type Outcome = (typeof OUTCOMES)[number];
/** Colour never stands alone: each outcome has its icon and its words too. */
const LOOK = {
  success: { color: "#2f8f4e", icon: CheckCircle2, variant: "success" },
  change: { color: "#94a3b8", icon: Info, variant: "neutral" },
  warning: { color: "#d97706", icon: AlertTriangle, variant: "warning" },
  critical: { color: "#dc2626", icon: XOctagon, variant: "danger" },
} as const;
const look = (o: string) => LOOK[(OUTCOMES as readonly string[]).includes(o) ? (o as Outcome) : "change"];

type Row = {
  id: string; when: string; who: string; whoEmail: string; what: string; action: string; record: string; recordId: string; outcome: string; entry: AuditEntry;
};

/**
 * The audit log as rows and columns, like BranaPay's: outcome edge and badge, who, what, record. Filters open
 * in a drawer and live in the address (the API filters and pages them); an entry opens with everything about it.
 */
export function AuditLog({ locale, entries, actions, staff, filters, cursor, next, canExport }: {
  locale: string; entries: AuditEntry[]; actions: AuditAction[]; staff: { id: string; fullName: string }[];
  filters: AuditFilters; cursor: string | null; next: string | null; canExport: boolean;
}) {
  const t = useTranslations("audit");
  const format = useFormatter();
  const router = useRouter();
  const [filtering, setFiltering] = useState(false);
  const [open, setOpen] = useState<AuditEntry | null>(null);
  const when = (iso: string) => format.dateTime(new Date(iso), { dateStyle: "medium", timeStyle: "short", timeZone: "UTC" });
  const go = (f: AuditFilters, extra: Record<string, string> = {}) => router.push(auditHref(locale, f, extra));
  const modules = [...new Set(actions.map((a) => a.module))];
  const moduleName = (code: string) => (t.has(`module.${code}`) ? t(`module.${code}`) : code);
  const staffName = (id: string) => (id === "system" ? t("system") : staff.find((s) => s.id === id)?.fullName ?? t("formerStaff"));
  const active = AUDIT_FILTERS.filter((k) => filters[k]);

  const rows: Row[] = entries.map((e) => ({
    id: e.id, when: e.createdAtUtc, who: e.actor ? e.actor.name ?? t("formerStaff") : t("system"), whoEmail: e.actor?.email ?? "",
    what: e.description, action: e.action, record: e.entityType, recordId: e.entityId, outcome: t(`outcomes.${(OUTCOMES as readonly string[]).includes(e.outcome) ? e.outcome : "change"}`), entry: e,
  }));

  const columns: Column<Row>[] = [
    { key: "when", header: t("when"), width: "170px",
      render: (r) => <time dateTime={r.when} style={{ whiteSpace: "nowrap", fontVariantNumeric: "tabular-nums", fontSize: 12.5 }}>{when(r.when)}</time> },
    { key: "who", header: t("who"), render: (r) => (
      <span className="flex min-w-0 flex-col">
        <span style={{ fontWeight: 600, fontSize: 13 }}>{r.who}</span>
        {r.whoEmail ? <span className="truncate" style={{ fontSize: 11.5, color: "var(--muted-foreground)" }}>{r.whoEmail}</span> : null}
      </span>
    ) },
    { key: "what", header: t("what"), render: (r) => (
      <span className="flex flex-col gap-0.5" style={{ minWidth: 180 }}>
        <span style={{ fontWeight: 600, fontSize: 13 }}>{r.what}</span>
        <span style={{ fontFamily: "var(--font-mono)", fontSize: 11, color: "var(--muted-foreground)" }}>
          {r.action.split(".").map((part, i, parts) => <span key={i}>{part}{i < parts.length - 1 && <>.<wbr /></>}</span>)}
        </span>
      </span>
    ) },
    { key: "record", header: t("record"), render: (r) => (
      <span className="flex flex-col">
        <span style={{ fontSize: 13 }}>{r.record}</span>
        <span style={{ fontFamily: "var(--font-mono)", fontSize: 11, color: "var(--muted-foreground)" }} title={r.recordId}>{r.recordId.slice(0, 8)}…</span>
      </span>
    ) },
    { key: "outcome", header: t("outcome"), width: "170px", render: (r) => {
      const l = look(r.entry.outcome);
      return <span className="inline-flex items-center gap-1.5" style={{ whiteSpace: "nowrap" }}><l.icon aria-hidden size={14} style={{ color: l.color }} /><Badge label={r.outcome} variant={l.variant} /></span>;
    } },
  ];

  const chip = (key: AuditFilterKey) => {
    const v = filters[key]!;
    const value = key === "actor" ? staffName(v) : key === "outcome" ? t(`outcomes.${v}`) : key === "action" ? (v.endsWith(".") ? t("allIn", { module: moduleName(v.slice(0, -1)) }) : actions.find((a) => a.code === v)?.description ?? v) : v;
    const label = { from: t("from"), to: t("to"), action: t("what"), outcome: t("outcome"), actor: t("who"), entityType: t("recordType"), entityId: t("recordId"), correlationId: t("requestId") }[key];
    const rest = { ...filters }; delete rest[key];
    return (
      <span key={key} className="inline-flex items-center gap-1.5 rounded-full border py-1 pl-3 pr-1.5" style={{ fontSize: 12, borderColor: "var(--border)", background: "var(--card)" }}>
        <span style={{ color: "var(--muted-foreground)" }}>{label}:</span><strong className="max-w-48 truncate" style={{ fontWeight: 600 }}>{value}</strong>
        <button type="button" aria-label={t("removeFilter", { name: label })} onClick={() => go(rest)} className="flex size-5 items-center justify-center rounded-full hover:bg-[var(--muted)]"
          style={{ border: 0, background: "transparent", cursor: "pointer", color: "var(--muted-foreground)" }}><X className="size-3.5" /></button>
      </span>
    );
  };

  return (
    <div className="flex min-w-0 flex-col gap-4">
      <ul aria-label={t("outcome")} className="flex flex-wrap gap-x-5 gap-y-1" style={{ listStyle: "none", margin: 0, padding: 0, fontSize: 12 }}>
        {OUTCOMES.map((o) => {
          const l = LOOK[o];
          return <li key={o} className="flex items-center gap-1.5"><l.icon aria-hidden size={13} style={{ color: l.color }} /><strong>{t(`outcomes.${o}`)}</strong><span style={{ color: "var(--muted-foreground)" }}>{t(`outcomeHints.${o}`)}</span></li>;
        })}
      </ul>
      {active.length ? (
        <div className="flex flex-wrap items-center gap-2">
          {active.map(chip)}
          <Button size="xs" variant="ghost" onClick={() => go({})}>{t("clear")}</Button>
        </div>
      ) : null}
      <DataTable<Row>
        columns={columns}
        data={rows}
        pageSize={50}
        storageKey="audit-log"
        searchPlaceholder={t("searchPage")}
        emptyMessage={t("empty")}
        rowAccent={(r) => look(r.entry.outcome).color}
        onRowClick={(r) => setOpen(r.entry)}
        toolbar={
          <div className="flex items-center gap-2">
            <Button variant="secondary" icon={<Filter className="size-4" />} onClick={() => setFiltering(true)}>
              {t("filtersButton")}{active.length ? ` · ${active.length}` : ""}
            </Button>
            {canExport ? (
              <form method="post" action="/api/audit/export">
                <input type="hidden" name="locale" value={locale} />
                {active.map((key) => <input key={key} type="hidden" name={key} value={filters[key]} />)}
                <Button type="submit" variant="secondary" icon={<Download className="size-4" />} disabled={entries.length === 0}>{t("export")}</Button>
              </form>
            ) : null}
          </div>
        }
      />
      <nav aria-label={t("pages")} className="flex flex-wrap items-center justify-between gap-2" style={{ fontSize: 12, color: "var(--muted-foreground)" }}>
        <span>{t("utc")}</span>
        <span className="flex gap-2">
          <Button size="xs" variant="secondary" disabled={!cursor} icon={<ChevronLeft className="size-3.5" />} onClick={() => go(filters)}>{t("newest")}</Button>
          <Button size="xs" variant="secondary" disabled={!next} onClick={() => next && go(filters, { cursor: next })}>{t("older")}<ChevronRight className="size-3.5" /></Button>
        </span>
      </nav>

      {filtering ? (
        <FilterDrawer filters={filters} actions={actions} modules={modules} moduleName={moduleName} staff={staff}
          onClose={() => setFiltering(false)} onApply={(f) => { setFiltering(false); go(f); }} />
      ) : null}
      {open ? <EntryPanel key={open.id} entry={open} when={when} onClose={() => setOpen(null)} onFilter={(f) => { setOpen(null); go(f); }} /> : null}
    </div>
  );
}

function FilterDrawer({ filters, actions, modules, moduleName, staff, onClose, onApply }: {
  filters: AuditFilters; actions: AuditAction[]; modules: string[]; moduleName: (m: string) => string; staff: { id: string; fullName: string }[];
  onClose: () => void; onApply: (filters: AuditFilters) => void;
}) {
  const t = useTranslations("audit");
  const [draft, setDraft] = useState<AuditFilters>(filters);
  const set = (key: AuditFilterKey) => (value: string) => setDraft((d) => ({ ...d, [key]: value || undefined }));
  const submit = (e: FormEvent) => {
    e.preventDefault();
    onApply(Object.fromEntries(Object.entries(draft).filter(([, v]) => v && v.trim()).map(([k, v]) => [k, v!.trim()])));
  };
  return (
    <FormDrawer onClose={onClose} title={t("filters")} subtitle={t("filtersLead")} icon={<Filter className="size-4" />}
      onSubmit={submit} submitLabel={t("search")} cancelLabel={t("cancel")}
      footerStart={<Button variant="ghost" onClick={() => setDraft({})}>{t("reset")}</Button>}>
      <FormSection title={t("period")} description={t("utc")}>
        <FieldRow min={150}>
          <FormField label={t("from")} htmlFor="audit-from"><DateField id="audit-from" value={draft.from ?? ""} onChange={set("from")} /></FormField>
          <FormField label={t("to")} htmlFor="audit-to"><DateField id="audit-to" value={draft.to ?? ""} onChange={set("to")} /></FormField>
        </FieldRow>
      </FormSection>
      <FormSection title={t("whatAndWho")}>
        <FormField label={t("what")} htmlFor="audit-action">
          <Select id="audit-action" value={draft.action ?? ""} onChange={(e) => set("action")(e.target.value)}>
            <option value="">{t("everything")}</option>
            {modules.map((m) => (
              <optgroup key={m} label={moduleName(m)}>
                <option value={`${m}.`}>{t("allIn", { module: moduleName(m) })}</option>
                {actions.filter((a) => a.module === m).map((a) => <option key={a.code} value={a.code}>{a.description}</option>)}
              </optgroup>
            ))}
          </Select>
        </FormField>
        <FieldRow min={150}>
          <FormField label={t("outcome")} htmlFor="audit-outcome">
            <Select id="audit-outcome" value={draft.outcome ?? ""} onChange={(e) => set("outcome")(e.target.value)}>
              <option value="">{t("anyOutcome")}</option>
              {OUTCOMES.map((o) => <option key={o} value={o}>{t(`outcomes.${o}`)}</option>)}
            </Select>
          </FormField>
          <FormField label={t("who")} htmlFor="audit-actor">
            <Select id="audit-actor" value={draft.actor ?? ""} onChange={(e) => set("actor")(e.target.value)}>
              <option value="">{t("anyone")}</option>
              <option value="system">{t("system")}</option>
              {staff.map((u) => <option key={u.id} value={u.id}>{u.fullName}</option>)}
            </Select>
          </FormField>
        </FieldRow>
      </FormSection>
      <FormSection title={t("recordSection")} description={t("recordLead")}>
        <FieldRow min={150}>
          <FormField label={t("recordType")} htmlFor="audit-type">
            <Input id="audit-type" value={draft.entityType ?? ""} maxLength={100} placeholder={t("recordTypePlaceholder")} onChange={(e) => set("entityType")(e.target.value)} />
          </FormField>
          <FormField label={t("recordId")} htmlFor="audit-id">
            <Input id="audit-id" value={draft.entityId ?? ""} maxLength={100} placeholder={t("idPlaceholder")} onChange={(e) => set("entityId")(e.target.value)} />
          </FormField>
        </FieldRow>
        <FormField label={t("requestId")} htmlFor="audit-request" hint={t("requestHint")}>
          <Input id="audit-request" value={draft.correlationId ?? ""} maxLength={100} placeholder={t("idPlaceholder")} onChange={(e) => set("correlationId")(e.target.value)} />
        </FormField>
      </FormSection>
    </FormDrawer>
  );
}

/** One entry in full, with the ways on from it: the record's whole history, the same request, the same person. */
function EntryPanel({ entry, when, onClose, onFilter }: { entry: AuditEntry; when: (iso: string) => string; onClose: () => void; onFilter: (f: AuditFilters) => void }) {
  const t = useTranslations("audit");
  const l = look(entry.outcome);
  const mono = { fontFamily: "var(--font-mono)", fontSize: 12, overflowWrap: "anywhere" } as const;
  const copy = (value: string) => void navigator.clipboard?.writeText(value).then(() => toast.success(t("copied")));
  const withCopy = (value: string) => (
    <span className="inline-flex items-start gap-1.5" style={mono}>
      <span>{value}</span>
      <button type="button" aria-label={t("copy")} title={t("copy")} onClick={() => copy(value)}
        style={{ border: 0, background: "transparent", padding: 2, cursor: "pointer", color: "var(--muted-foreground)", flexShrink: 0 }}><Copy aria-hidden size={13} /></button>
    </span>
  );
  const row = (label: string, value: React.ReactNode) => <><dt style={{ color: "var(--muted-foreground)" }}>{label}</dt><dd style={{ margin: 0, minWidth: 0 }}>{value}</dd></>;

  return (
    <DetailPanel open onClose={onClose} title={entry.description} subtitle={`${when(entry.createdAtUtc)} UTC`}
      actions={
        <div className="flex flex-wrap gap-2">
          <Button size="xs" variant="secondary" icon={<History className="size-3.5" />} onClick={() => onFilter({ entityType: entry.entityType, entityId: entry.entityId })}>{t("recordHistory")}</Button>
          {entry.correlationId ? <Button size="xs" variant="secondary" icon={<Link2 className="size-3.5" />} onClick={() => onFilter({ correlationId: entry.correlationId! })}>{t("sameRequest")}</Button> : null}
          {entry.actor ? <Button size="xs" variant="secondary" icon={<UserRound className="size-3.5" />} onClick={() => onFilter({ actor: entry.actor!.id })}>{t("byPerson")}</Button> : null}
        </div>
      }
      tabs={[
        { key: "entry", label: t("entry"), content: (
          <div className="flex min-w-0 flex-col gap-4">
            <span className="inline-flex items-center gap-2"><l.icon aria-hidden size={16} style={{ color: l.color }} />
              <Badge label={t(`outcomes.${(OUTCOMES as readonly string[]).includes(entry.outcome) ? entry.outcome : "change"}`)} variant={l.variant} />
              <span style={{ fontSize: 12, color: "var(--muted-foreground)" }}>{t(`outcomeHints.${(OUTCOMES as readonly string[]).includes(entry.outcome) ? entry.outcome : "change"}`)}</span></span>
            <dl className="grid gap-x-4 gap-y-2.5" style={{ gridTemplateColumns: "max-content minmax(0, 1fr)", fontSize: 13, margin: 0 }}>
              {row(t("action"), <span style={mono}>{entry.action}</span>)}
              {row(t("who"), entry.actor ? <span>{entry.actor.name ?? t("formerStaff")}{entry.actor.email ? <span style={{ color: "var(--muted-foreground)" }}> · {entry.actor.email}</span> : null}</span> : t("system"))}
              {row(t("recordType"), entry.entityType)}
              {row(t("recordId"), withCopy(entry.entityId))}
              {row(t("requestId"), entry.correlationId ? withCopy(entry.correlationId) : "—")}
              {row(t("ip"), <span style={mono}>{entry.ipAddress ?? "—"}</span>)}
            </dl>
          </div>
        ) },
        { key: "details", label: t("details"), content: entry.details !== null && entry.details !== undefined
          ? <pre style={{ margin: 0, padding: 12, borderRadius: 10, background: "var(--muted)", fontSize: 12, lineHeight: 1.5, overflowX: "auto", whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>{JSON.stringify(entry.details, null, 2)}</pre>
          : <p style={{ margin: 0, fontSize: 13, color: "var(--muted-foreground)" }}>{t("noDetails")}</p> },
      ]}
    />
  );
}
