"use client";

import { useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { Plus } from "lucide-react";
import { Badge, Button, DataTable, FormDrawer, FormField, Input, StatusBadge, type Column } from "@lalibela/ui";
import { LOCALES, type RecordSummary, type RecordType } from "@/lib/catalog";
import { sendJson } from "../post-json";

type Row = RecordSummary & Record<string, unknown>;

const LOCALE_TONE = { reviewed: "success", draft: "warning", missing: "neutral" } as const;

/** Tours, destinations or festivals: one searchable, filterable table, and a drawer for a new draft. */
export function RecordList({ type, locale, items, canCreate }: { type: RecordType; locale: string; items: RecordSummary[]; canCreate: boolean }) {
  const t = useTranslations("catalog");
  const router = useRouter();
  // Home's "Create a tour" opens the list with the new-record drawer open (?new=1).
  const askedNew = useSearchParams().get("new") === "1";
  const [creating, setCreating] = useState(askedNew && canCreate);
  const [heading, setHeading] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const open = (row: RecordSummary) => router.push(`/${locale}/travel/${type}s/${row.id}`);

  async function create() {
    setBusy(true);
    setError("");
    const result = await sendJson<{ id: string }>(`/api/catalog/${type}s`, { heading });
    setBusy(false);
    if (result.success && result.data) router.push(`/${locale}/travel/${type}s/${result.data.id}`);
    else setError(result.errors?.heading?.[0] ?? result.errors?.code?.[0] ?? result.message);
  }

  const columns: Column<Row>[] = [
    {
      key: "heading", header: t("name"), sortable: true,
      render: (r) => (
        <span className="flex items-center gap-3">
          {/* eslint-disable-next-line @next/next/no-img-element -- a stored variant, already sized */}
          {r.preview ? <img src={r.preview} alt="" width={56} height={42} style={{ width: 56, height: 42, objectFit: "cover", borderRadius: 8, flex: "none" }} />
            : <span aria-hidden style={{ width: 56, height: 42, borderRadius: 8, background: "var(--muted)", flex: "none" }} />}
          <span className="flex min-w-0 flex-col">
            <span style={{ fontWeight: 600, color: "var(--foreground)" }}>{r.heading ?? t("untitled")}</span>
            <span className="flex items-center gap-2" style={{ fontSize: 11, color: "var(--muted-foreground)" }}>
              {r.code ? <code className="mono">{r.code}</code> : null}
              {r.featured ? <Badge label={t("structure.featured")} variant="warning" /> : null}
            </span>
          </span>
        </span>
      ),
    },
    {
      key: "status", header: t("statusLabel"), sortable: true, filterable: true,
      filterOptions: (["draft", "published", "archived"] as const).map((s) => ({ value: s, label: t(`status.${s}`) })),
      render: (r) => <StatusBadge status={r.status} label={t(`status.${r.status}`)} />,
    },
    {
      key: "languages", header: t("languages"),
      render: (r) => (
        <span className="flex flex-wrap items-center gap-1">
          {LOCALES.map((l) => (
            <span key={l.code} title={`${l.name}: ${t(`locale.${r.locales[l.code]}`)}`}>
              <Badge label={l.code.toUpperCase()} variant={LOCALE_TONE[r.locales[l.code] as keyof typeof LOCALE_TONE] ?? "neutral"} />
            </span>
          ))}
          {r.status === "published" && Object.values(r.locales).includes("draft") ? <span style={{ fontSize: 11, color: "var(--lw-warning)" }}>{t("needsUpdate")}</span> : null}
        </span>
      ),
    },
    ...(type === "tour" ? [{ key: "days", header: t("structure.days"), sortable: true, width: "90px" } as Column<Row>] : []),
    {
      key: "updatedAtUtc", header: t("updated"), sortable: true, width: "130px",
      render: (r) => <time dateTime={r.updatedAtUtc} style={{ color: "var(--muted-foreground)", fontSize: 12 }}>{new Date(r.updatedAtUtc).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}</time>,
    },
  ];

  return (
    <>
      <DataTable<Row>
        columns={columns}
        data={items as Row[]}
        onRowClick={(r) => open(r)}
        storageKey={`catalog-${type}`}
        searchPlaceholder={t("searchPlaceholder")}
        emptyMessage={t("empty")}
        pageSize={20}
        toolbar={canCreate ? <Button icon={<Plus className="size-4" />} onClick={() => { setHeading(""); setError(""); setCreating(true); }}>{t(`new.${type}`)}</Button> : undefined}
      />
      <FormDrawer open={creating} onClose={() => setCreating(false)} title={t(`new.${type}`)} subtitle={t(`new.${type}Lead`)}
        onSubmit={create} submitLabel={busy ? t("saving") : t("new.create")} cancelLabel={t("cancel")} pending={busy} submitDisabled={!heading.trim()}>
        <FormField label={t(type === "tour" ? "new.title" : "new.name")} htmlFor="new-heading" error={error || undefined} hint={t("new.hint")}>
          <Input id="new-heading" value={heading} maxLength={120} placeholder={t(`placeholder.new.${type}`)} onChange={(e) => setHeading(e.target.value)} invalid={Boolean(error)} autoFocus />
        </FormField>
      </FormDrawer>
    </>
  );
}
