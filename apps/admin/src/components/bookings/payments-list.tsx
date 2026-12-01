"use client";

import { useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { DataTable, StatusBadge, type Column, type TableQuery } from "@lalibela/ui";
import { day, money, PAYMENT_STATUSES, type Payment } from "@/lib/bookings";

type Row = Payment & Record<string, unknown>;
export interface PaymentListState { status: string; search: string; page: number; pageSize: number }

/** Every payment and refund on Tours & Travel bookings, newest first; one opens its booking (docs/modules/payments/workflows.md). */
export function PaymentsList({ locale, rows, total, state }: { locale: string; rows: Payment[]; total: number; state: PaymentListState }) {
  const t = useTranslations("bookings");
  const router = useRouter();
  const latest = useRef(state);
  useEffect(() => { latest.current = state; }, [state]);
  const go = (next: Partial<PaymentListState>) => {
    const s = { ...latest.current, ...next };
    latest.current = s;
    const q = new URLSearchParams();
    if (s.status) q.set("status", s.status);
    if (s.search) q.set("search", s.search);
    if (s.page > 1) q.set("page", String(s.page));
    if (s.pageSize !== 25) q.set("pageSize", String(s.pageSize));
    router.push(`/${locale}/travel/payments${q.size ? `?${q}` : ""}`, { scroll: false });
  };

  const columns: Column<Row>[] = [
    { key: "receivedOn", header: t("pay.date"), width: "120px", render: (r) => <span style={{ fontSize: 13, fontVariantNumeric: "tabular-nums" }}>{day(r.receivedOn)}</span> },
    {
      key: "ownerReference", header: t("pay.booking"),
      render: (r) => (
        <span className="flex flex-col">
          <span style={{ fontFamily: "var(--font-mono)", fontSize: 13, fontWeight: 600 }}>{r.ownerReference}</span>
          <span style={{ fontSize: 11.5, color: "var(--muted-foreground)" }}>{r.kind === "refund" ? t("pay.refundLabel") : t(`pay.method.${r.method}`)}{r.reference ? ` · ${r.reference}` : ""}</span>
        </span>
      ),
    },
    {
      key: "amountUsdCents", header: t("pay.amount"), width: "160px",
      render: (r) => (
        <span className="flex flex-col" style={{ fontVariantNumeric: "tabular-nums", color: r.kind === "refund" ? "var(--destructive)" : undefined }}>
          <span style={{ fontWeight: 600 }}>{r.kind === "refund" ? "− " : ""}{money(r.amountUsdCents)}</span>
          {r.currency !== "USD" ? <span style={{ fontSize: 11.5, color: "var(--muted-foreground)" }}>{money(r.amountCents, r.currency)}</span> : null}
        </span>
      ),
    },
    {
      key: "status", header: t("pay.status"), width: "190px", filterOptions: PAYMENT_STATUSES.map((s) => ({ value: s, label: t(`pay.paymentStatus.${s}`) })),
      render: (r) => <StatusBadge status={r.status} label={t(`pay.paymentStatus.${r.status}`)} />,
    },
    { key: "recordedByName", header: t("pay.recordedBy"), width: "170px", render: (r) => <span style={{ fontSize: 12.5, color: "var(--muted-foreground)" }}>{r.recordedByName ?? "—"}{r.confirmedByName ? ` · ${t("pay.confirmedBy", { name: r.confirmedByName })}` : ""}</span> },
  ];
  const query: TableQuery = { search: state.search, filters: state.status ? { status: state.status } : {}, sortKey: null, sortDir: "desc" };
  return (
    <DataTable<Row>
      columns={columns}
      data={rows as Row[]}
      storageKey="payments-travel"
      searchPlaceholder={t("pay.search")}
      emptyMessage={t("pay.emptyList")}
      query={query}
      onQueryChange={(q) => go({ search: q.search.trim(), status: q.filters.status ?? "", page: 1 })}
      server={{ total, page: state.page, pageSize: state.pageSize, onPage: (page) => go({ page }), onPageSize: (pageSize) => go({ pageSize, page: 1 }) }}
      onRowClick={(r) => router.push(`/${locale}/travel/bookings/${r.ownerId}?tab=payments`)}
      rowAccent={(r) => (r.status === "awaiting_confirmation" ? "#d97706" : r.status === "rejected" ? "var(--destructive)" : undefined)}
    />
  );
}
