"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useFormatter, useTranslations } from "next-intl";
import { toast } from "sonner";
import { Bell, Mail, RotateCw, Smartphone } from "lucide-react";
import { Badge, Button, DataTable, DetailPanel, Tabs, type BadgeVariant, type Column } from "@lalibela/ui";
import { sendJson } from "../post-json";

export type Delivery = {
  id: string; event: string; channel: string; recipient: string; status: string; attempts: number; lastResult: string | null; createdAtUtc: string; sentAtUtc: string | null;
};
type Row = Delivery & { statusLabel: string; channelLabel: string };

export const DELIVERY_STATUSES = ["", "pending", "sent", "failed", "skipped"] as const;
const TONE: Record<string, { variant: BadgeVariant; color: string }> = {
  pending: { variant: "info", color: "#2563eb" },
  sent: { variant: "success", color: "#2f8f4e" },
  failed: { variant: "danger", color: "#dc2626" },
  skipped: { variant: "neutral", color: "#94a3b8" },
};
const CHANNEL_ICON = { email: Mail, push: Smartphone, in_app: Bell } as const;

/** Every message the system tried to send: filter by status, open one to read its last result, retry a failure. */
export function DeliveryLog({ locale, rows, status, manage }: { locale: string; rows: Delivery[]; status: string; manage: boolean }) {
  const t = useTranslations("notifications");
  const format = useFormatter();
  const router = useRouter();
  const [open, setOpen] = useState<Delivery | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const when = (iso: string) => format.dateTime(new Date(iso), { dateStyle: "medium", timeStyle: "short" });

  async function retry(d: Delivery) {
    setBusy(d.id);
    const result = await sendJson(`/api/notifications/deliveries/${d.id}/retry`);
    setBusy(null);
    if (result.success) { toast.success(t("retried")); setOpen(null); router.refresh(); }
    else toast.error(result.message);
  }

  const data: Row[] = rows.map((d) => ({ ...d, statusLabel: t(`statusFilter.${d.status}`), channelLabel: t(`channel.${d.channel}`) }));
  const columns: Column<Row>[] = [
    { key: "createdAtUtc", header: t("when"), width: "170px", render: (r) => <time dateTime={r.createdAtUtc} style={{ whiteSpace: "nowrap", fontSize: 12.5, fontVariantNumeric: "tabular-nums" }}>{when(r.createdAtUtc)}</time> },
    { key: "event", header: t("event"), render: (r) => {
      const Icon = CHANNEL_ICON[r.channel as keyof typeof CHANNEL_ICON] ?? Bell;
      return (
        <span className="flex items-center gap-2.5">
          <span className="flex size-8 shrink-0 items-center justify-center rounded-lg" style={{ background: "var(--secondary)", color: "var(--primary)" }}><Icon className="size-4" aria-hidden /></span>
          <span className="flex min-w-0 flex-col"><span style={{ fontWeight: 600, fontSize: 13, fontFamily: "var(--font-mono)" }}>{r.event}</span><span style={{ fontSize: 11.5, color: "var(--muted-foreground)" }}>{r.channelLabel}</span></span>
        </span>
      );
    } },
    { key: "recipient", header: t("recipient"), render: (r) => <span className="block max-w-64 truncate" title={r.recipient} style={{ fontSize: 13 }}>{r.recipient}</span> },
    { key: "statusLabel", header: t("statusLabel"), width: "140px", render: (r) => (
      <span className="inline-flex items-center gap-1.5"><Badge label={r.statusLabel} variant={TONE[r.status]?.variant ?? "neutral"} dot />
        {r.attempts > 1 ? <span style={{ fontSize: 11, color: "var(--muted-foreground)" }}>×{r.attempts}</span> : null}</span>
    ) },
    { key: "lastResult", header: t("result"), render: (r) => <span className="block max-w-72 truncate" title={r.lastResult ?? undefined} style={{ fontSize: 12, color: "var(--muted-foreground)" }}>{r.lastResult ?? "—"}</span> },
  ];

  return (
    <div className="flex min-w-0 flex-col gap-4">
      <Tabs<string> label={t("filter")} variant="pill" value={status || "all"}
        items={DELIVERY_STATUSES.map((s) => ({ value: s || "all", label: t(`statusFilter.${s || "all"}`) }))}
        onChange={(s) => router.push(`/${locale}/notifications/log${s !== "all" ? `?status=${s}` : ""}`)} />
      <DataTable<Row>
        columns={columns}
        data={data}
        pageSize={25}
        storageKey="delivery-log"
        searchPlaceholder={t("searchDeliveries")}
        emptyMessage={t("noDeliveries")}
        rowAccent={(r) => TONE[r.status]?.color}
        onRowClick={(r) => setOpen(r)}
        rowActions={manage ? [{ label: t("retry"), icon: <RotateCw className="size-4" />, onClick: (r) => void retry(r), hidden: (r) => r.status !== "failed" }] : undefined}
      />
      {open ? (
        <DetailPanel open onClose={() => setOpen(null)} title={open.event} subtitle={when(open.createdAtUtc)}
          actions={manage && open.status === "failed"
            ? <Button size="xs" icon={<RotateCw className="size-3.5" />} disabled={busy === open.id} onClick={() => void retry(open)}>{t("retry")}</Button> : undefined}
          fields={[
            { label: t("statusLabel"), value: <Badge label={t(`statusFilter.${open.status}`)} variant={TONE[open.status]?.variant ?? "neutral"} dot /> },
            { label: t("channelLabel"), value: t(`channel.${open.channel}`) },
            { label: t("recipient"), value: open.recipient, wide: true },
            { label: t("attempts"), value: String(open.attempts) },
            { label: t("sentAt"), value: open.sentAtUtc ? when(open.sentAtUtc) : "—" },
            { label: t("result"), value: open.lastResult ?? "—", wide: true, mono: true },
          ]}
        />
      ) : null}
    </div>
  );
}
