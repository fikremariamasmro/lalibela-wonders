"use client";

import { useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { DataTable, StatusBadge, type Column, type TableQuery } from "@lalibela/ui";
import { flag, money } from "@/lib/bookings";
import { ORDER_STATUSES, type OrderSummary } from "@/lib/shop";

type Row = OrderSummary & Record<string, unknown>;
export interface OrderListState { status: string; search: string; page: number; pageSize: number }

/** Shop orders in the shared table, paged on the server: to pack first, then waiting for payment, then the rest. */
export function OrdersList({ locale, rows, total, state }: { locale: string; rows: OrderSummary[]; total: number; state: OrderListState }) {
  const t = useTranslations("shop");
  const router = useRouter();
  const latest = useRef(state);
  useEffect(() => { latest.current = state; }, [state]);
  const go = (next: Partial<OrderListState>) => {
    const s = { ...latest.current, ...next };
    latest.current = s;
    const q = new URLSearchParams();
    if (s.status) q.set("status", s.status);
    if (s.search) q.set("search", s.search);
    if (s.page > 1) q.set("page", String(s.page));
    if (s.pageSize !== 25) q.set("pageSize", String(s.pageSize));
    router.push(`/${locale}/shop/orders${q.size ? `?${q}` : ""}`, { scroll: false });
  };
  const columns: Column<Row>[] = [
    {
      key: "name", header: t("order.customer"),
      render: (r) => (
        <span className="flex min-w-0 flex-col">
          <span className="truncate" style={{ fontWeight: 600 }}>{flag(r.country)} {r.name}</span>
          <span className="truncate" style={{ fontSize: 11.5, color: "var(--muted-foreground)" }}><span style={{ fontFamily: "var(--font-mono)" }}>{r.reference}</span> · {r.email}</span>
        </span>
      ),
    },
    { key: "itemCount", header: t("order.items"), width: "90px", render: (r) => <span style={{ fontSize: 13 }}>{t("order.pieces", { count: r.itemCount })}</span> },
    {
      key: "totalCents", header: t("order.total"), width: "150px",
      render: (r) => (
        <span className="flex flex-col" style={{ fontSize: 13, fontVariantNumeric: "tabular-nums" }}>
          <span style={{ fontWeight: 600 }}>{money(r.totalCents)}</span>
          <span style={{ fontSize: 11.5, color: r.paidCents >= r.totalCents ? "#2f8f4e" : "var(--muted-foreground)" }}>{r.paidCents >= r.totalCents ? t("order.paidInFull") : t("order.paidSoFar", { paid: money(r.paidCents) })}</span>
        </span>
      ),
    },
    {
      key: "status", header: t("order.status"), width: "160px", filterOptions: ORDER_STATUSES.map((s) => ({ value: s, label: t(`status.${s}`) })),
      render: (r) => (
        <span className="flex flex-col gap-0.5">
          <StatusBadge status={r.status === "placed" ? "queued" : r.status === "paid" ? "pending" : r.status} label={t(`status.${r.status}`)} />
          {r.status === "placed" && !r.shippingConfirmed ? <span style={{ fontSize: 11, fontWeight: 600, color: "#9a6700" }}>{t("order.toConfirm")}</span>
            : r.status === "placed" ? <span style={{ fontSize: 11, color: "var(--muted-foreground)" }}>{t("order.heldUntil", { date: new Date(r.reservedUntilUtc).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Africa/Addis_Ababa" }) })}</span> : null}
        </span>
      ),
    },
    { key: "method", header: t("order.method"), width: "110px", render: (r) => <span style={{ fontSize: 12.5 }}>{t(`method.${r.method}`)}</span> },
    {
      key: "createdAtUtc", header: t("order.placed"), width: "120px",
      render: (r) => <time dateTime={r.createdAtUtc} style={{ fontSize: 12, color: "var(--muted-foreground)" }}>{new Date(r.createdAtUtc).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}</time>,
    },
  ];
  const query: TableQuery = { search: state.search, filters: state.status ? { status: state.status } : {}, sortKey: null, sortDir: "desc" };
  return (
    <DataTable<Row>
      columns={columns} data={rows as Row[]} storageKey="shop-orders" searchPlaceholder={t("order.search")} emptyMessage={t("order.empty")}
      query={query} onQueryChange={(q) => go({ search: q.search.trim(), status: q.filters.status ?? "", page: 1 })}
      server={{ total, page: state.page, pageSize: state.pageSize, onPage: (page) => go({ page }), onPageSize: (pageSize) => go({ pageSize, page: 1 }) }}
      onRowClick={(r) => router.push(`/${locale}/shop/orders/${r.id}`)}
      rowAccent={(r) => (r.status === "paid" || r.status === "cleared" ? "var(--lw-accent)" : r.status === "delivered" ? "#2f8f4e" : undefined)}
    />
  );
}
