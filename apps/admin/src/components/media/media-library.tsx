"use client";

import { useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { ArrowDownUp, ExternalLink, ImageOff } from "lucide-react";
import { Badge, DataTable, Select, StatusBadge, type Column, type TableQuery } from "@lalibela/ui";

export type MediaRow = {
  id: string; status: string; originalName: string; width: number; height: number; color: string | null;
  placeholder: string | null; preview: string | null; alt: string | null; needsAlt: boolean; archived: boolean; tags: string[]; createdAtUtc: string;
};

export interface MediaListState {
  search: string; tag: string; status: string; needsAlt: boolean; archived: boolean; sort: "newest" | "oldest" | "name"; page: number; pageSize: number;
}

/** The library as the shared table, like every list in the admin: server-paged, searchable, filtered by tag and status. */
export function MediaLibrary({ locale, basePath, rows, total, state, tags }: { locale: string; basePath: string; rows: MediaRow[]; total: number; state: MediaListState; tags: { tag: string; count: number }[] }) {
  const t = useTranslations("media");
  const router = useRouter();
  // The newest address state: the table reports a query change and then page 1 in one go.
  const latest = useRef(state);
  useEffect(() => { latest.current = state; }, [state]);

  const go = (next: Partial<MediaListState>) => {
    const s = { ...latest.current, ...next };
    latest.current = s;
    const q = new URLSearchParams();
    if (s.search) q.set("search", s.search);
    if (s.tag) q.set("tag", s.tag);
    if (s.status) q.set("status", s.status);
    if (s.needsAlt) q.set("needsAlt", "true");
    if (s.archived) q.set("archived", "true");
    if (s.sort !== "newest") q.set("sort", s.sort);
    if (s.page > 1) q.set("page", String(s.page));
    if (s.pageSize !== 25) q.set("pageSize", String(s.pageSize));
    router.push(`/${locale}${basePath}${q.size ? `?${q}` : ""}`, { scroll: false });
  };

  const query: TableQuery = { search: state.search, filters: { tags: state.tag, status: state.status }, sortKey: null, sortDir: "asc" };
  const columns: Column<MediaRow>[] = [
    {
      key: "originalName", header: t("image"),
      render: (a) => (
        <span className="flex min-w-0 items-center gap-3">
          <span className="relative block shrink-0 overflow-hidden rounded-lg" style={{ width: 88, height: 62, backgroundColor: a.color ?? "var(--muted)", backgroundImage: a.placeholder ? `url("${a.placeholder}")` : undefined, backgroundSize: "cover" }}>
            {a.preview
              // eslint-disable-next-line @next/next/no-img-element -- a stored variant, already sized
              ? <img src={a.preview} alt="" width={88} height={62} loading="lazy" decoding="async" className="size-full object-cover" />
              : <span className="flex size-full items-center justify-center" style={{ color: "var(--muted-foreground)" }}><ImageOff className="size-4" aria-hidden /></span>}
          </span>
          <span className="flex min-w-0 flex-col gap-0.5">
            <span className="truncate" style={{ fontWeight: 600, fontSize: 13 }}>{a.alt ?? a.originalName}</span>
            <span className="truncate" style={{ fontSize: 11.5, color: a.alt ? "var(--muted-foreground)" : "#b45309", fontStyle: a.alt ? undefined : "italic" }}>{a.alt ? a.originalName : t("noAlt")}</span>
          </span>
        </span>
      ),
    },
    {
      key: "tags", header: t("tags"), filterOptions: tags.map((x) => ({ value: x.tag, label: `${x.tag} (${x.count})` })),
      render: (a) => a.tags.length ? (
        <span className="flex max-w-64 flex-wrap gap-1">{a.tags.slice(0, 4).map((tag) => <Badge key={tag} label={tag} variant="neutral" />)}{a.tags.length > 4 ? <span style={{ fontSize: 11, color: "var(--muted-foreground)" }}>+{a.tags.length - 4}</span> : null}</span>
      ) : <span style={{ color: "var(--muted-foreground)" }}>—</span>,
    },
    {
      key: "status", header: t("statusLabel"), width: "190px",
      filterOptions: ["ready", "processing", "failed"].map((s) => ({ value: s, label: t(`state.${s}`) })),
      render: (a) => (
        <span className="flex flex-wrap gap-1">
          <StatusBadge status={a.status === "failed" ? "failed" : a.status === "ready" ? "active" : "processing"} label={t(`state.${a.status}`)} />
          {a.needsAlt ? <Badge label={t("needsAlt")} variant="warning" /> : null}
          {a.archived ? <Badge label={t("archived")} variant="neutral" /> : null}
        </span>
      ),
    },
    { key: "createdAtUtc", header: t("uploaded"), width: "130px", render: (a) => <time dateTime={a.createdAtUtc} style={{ fontSize: 12.5, color: "var(--muted-foreground)", whiteSpace: "nowrap" }}>{new Date(a.createdAtUtc).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}</time> },
    { key: "size", header: t("size"), width: "130px", render: (a) => <span style={{ fontSize: 12.5, fontVariantNumeric: "tabular-nums", color: "var(--muted-foreground)" }}>{a.width} × {a.height}</span> },
  ];

  const toggle = (key: "needsAlt" | "archived", label: string) => {
    const on = state[key];
    return (
      <button type="button" aria-pressed={on} onClick={() => go({ [key]: !on, page: 1 })}
        className="inline-flex h-[34px] items-center rounded-lg border px-3 transition-colors"
        style={{ fontSize: 12.5, fontWeight: 600, cursor: "pointer", borderColor: on ? "var(--primary)" : "var(--border)", background: on ? "var(--secondary)" : "var(--card)", color: on ? "var(--primary)" : "var(--foreground)" }}>
        {label}
      </button>
    );
  };

  return (
    <DataTable<MediaRow>
      columns={columns}
      data={rows}
      storageKey="media-library"
      searchPlaceholder={t("searchPlaceholder")}
      emptyMessage={t("empty")}
      onRowClick={(a) => router.push(`/${locale}${basePath}/${a.id}`)}
      rowAccent={(a) => (a.status === "failed" ? "#dc2626" : a.needsAlt ? "#d97706" : undefined)}
      rowActions={[{ label: t("open"), icon: <ExternalLink className="size-4" />, onClick: (a) => router.push(`/${locale}${basePath}/${a.id}`) }]}
      query={query}
      onQueryChange={(q) => go({ search: q.search.trim(), tag: q.filters.tags ?? "", status: q.filters.status ?? "", page: 1 })}
      server={{ total, page: state.page, pageSize: state.pageSize, onPage: (page) => go({ page }), onPageSize: (pageSize) => go({ pageSize, page: 1 }) }}
      toolbar={
        <div className="flex flex-wrap items-center gap-2">
          {toggle("needsAlt", t("needsAlt"))}
          {toggle("archived", t("archivedOnly"))}
          <label className="flex items-center gap-1.5" style={{ fontSize: 12.5, color: "var(--muted-foreground)" }}>
            <ArrowDownUp className="size-3.5" aria-hidden /><span className="sr-only">{t("sort")}</span>
            <Select aria-label={t("sort")} value={state.sort} onChange={(e) => go({ sort: e.target.value as MediaListState["sort"], page: 1 })} style={{ width: "auto", padding: "6px 28px 6px 10px", fontSize: 12.5 }}>
              {(["newest", "oldest", "name"] as const).map((s) => <option key={s} value={s}>{t(`sortBy.${s}`)}</option>)}
            </Select>
          </label>
        </div>
      }
    />
  );
}
