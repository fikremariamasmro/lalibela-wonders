"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { Plus } from "lucide-react";
import { Button, DataTable, DateField, FormDrawer, FormField, FormSection, StatusBadge, type Column, type TableQuery } from "@lalibela/ui";
import { LOCALES } from "@/lib/catalog";
import { day, flag, INTERESTS, KIND_STATUSES, money, party, type BookingSummary, type ListKind } from "@/lib/bookings";
export type { ListKind };
import { Field } from "../form-bits";
import { Check, ChipGroup, Grid, NumberField, SelectField, TextAreaField } from "../kit";
import { sendJson } from "../post-json";

type Row = BookingSummary & Record<string, unknown>;
export interface ListState { status: string; search: string; page: number; pageSize: number; sort: string }
export interface TourOption { id: string; title: string }


/** Enquiries or bookings in the shared table, paged on the server; the address keeps the filter, search and page. */
export function BookingList({ locale, kind, rows, total, state, canAdd, tours }: {
  locale: string; kind: ListKind; rows: BookingSummary[]; total: number; state: ListState; canAdd: boolean; tours: TourOption[];
}) {
  const t = useTranslations("bookings");
  const router = useRouter();
  const latest = useRef(state);
  useEffect(() => { latest.current = state; }, [state]);
  const [adding, setAdding] = useState(false);

  const go = (next: Partial<ListState>) => {
    const s = { ...latest.current, ...next };
    latest.current = s;
    const q = new URLSearchParams();
    if (s.status) q.set("status", s.status);
    if (s.search) q.set("search", s.search);
    if (s.sort) q.set("sort", s.sort);
    if (s.page > 1) q.set("page", String(s.page));
    if (s.pageSize !== 25) q.set("pageSize", String(s.pageSize));
    router.push(`/${locale}/travel/${kind}${q.size ? `?${q}` : ""}`, { scroll: false });
  };

  const columns: Column<Row>[] = [
    {
      key: "name", header: t("traveller"),
      render: (r) => (
        <span className="flex min-w-0 flex-col">
          <span className="flex items-center gap-1.5 truncate" style={{ fontWeight: 600 }}>
            {flag(r.country) ? <span aria-hidden>{flag(r.country)}</span> : null}{r.name}
          </span>
          <span className="truncate" style={{ fontSize: 11.5, color: "var(--muted-foreground)" }}>
            <span style={{ fontFamily: "var(--font-mono)" }}>{r.reference}</span> · {r.email}
          </span>
        </span>
      ),
    },
    { key: "tourTitle", header: t("trip"), render: (r) => <span className="flex flex-col" style={{ fontSize: 13 }}><span className="truncate">{r.tourTitle ?? (r.source === "web_builder" ? t("customTrip") : t("privateTrip"))}</span><span style={{ fontSize: 11.5, color: "var(--muted-foreground)" }}>{party(r.adults, r.children)}</span></span> },
    { key: "startDate", header: t("starts"), width: "130px", sortable: true, render: (r) => <span style={{ fontSize: 13, fontVariantNumeric: "tabular-nums" }}>{day(r.startDate)}</span> },
    {
      key: "status", header: t("statusLabel"), width: "150px", filterOptions: KIND_STATUSES[kind].map((s) => ({ value: s, label: t(`status.${s}`) })),
      render: (r) => <StatusBadge status={r.status} label={t(`status.${r.status}`)} />,
    },
    {
      key: "totalCents", header: kind === "bookings" ? t("paidOfTotal") : t("quoteTotal"), width: "170px",
      render: (r) => r.totalCents === 0 ? <span style={{ color: "var(--muted-foreground)" }}>—</span> : (
        <span className="flex flex-col" style={{ fontSize: 13, fontVariantNumeric: "tabular-nums" }}>
          <span>{kind === "bookings" ? `${money(r.paidCents)} / ${money(r.totalCents)}` : money(r.totalCents)}</span>
          {kind === "bookings" ? <Progress value={r.paidCents} max={r.totalCents} /> : null}
        </span>
      ),
    },
    { key: "locale", header: t("language"), width: "90px", render: (r) => <span style={{ fontSize: 12, fontWeight: 600, color: "var(--muted-foreground)" }}>{r.locale.toUpperCase()}</span> },
    {
      key: "createdAtUtc", header: t("received"), width: "120px", sortable: true,
      render: (r) => <time dateTime={r.createdAtUtc} style={{ fontSize: 12, color: "var(--muted-foreground)" }}>{new Date(r.createdAtUtc).toLocaleDateString("en-GB", { day: "numeric", month: "short" })}</time>,
    },
  ];
  const sortKey = state.sort === "start" ? "startDate" : "createdAtUtc";
  const query: TableQuery = {
    search: state.search, filters: KIND_STATUSES[kind].includes(state.status) ? { status: state.status } : {},
    sortKey, sortDir: state.sort === "oldest" || state.sort === "start" ? "asc" : "desc",
  };

  return (
    <>
      <DataTable<Row>
        columns={columns}
        data={rows as Row[]}
        storageKey={`bookings-${kind}`}
        searchPlaceholder={t("search")}
        emptyMessage={t(`empty.${kind}`)}
        query={query}
        onQueryChange={(q) => go({
          search: q.search.trim(), status: q.filters.status ?? "", page: 1,
          sort: q.sortKey === "startDate" ? "start" : q.sortKey === "createdAtUtc" && q.sortDir === "asc" ? "oldest" : "",
        })}
        server={{ total, page: state.page, pageSize: state.pageSize, onPage: (page) => go({ page }), onPageSize: (pageSize) => go({ pageSize, page: 1 }) }}
        onRowClick={(r) => router.push(`/${locale}/travel/${kind}/${r.id}`)}
        rowAccent={(r) => (r.status === "enquiry" ? "var(--lw-accent)" : r.status === "confirmed" ? "#2f8f4e" : undefined)}
        toolbar={canAdd && kind === "enquiries" ? <Button icon={<Plus className="size-4" />} onClick={() => setAdding(true)}>{t("add.button")}</Button> : undefined}
      />
      {adding ? <AddEnquiryDrawer locale={locale} tours={tours} onClose={() => setAdding(false)} /> : null}
    </>
  );
}

export function Progress({ value, max }: { value: number; max: number }) {
  const pct = max > 0 ? Math.min(100, Math.round((value / max) * 100)) : 0;
  return (
    <span aria-hidden className="mt-1 block h-1.5 w-full overflow-hidden rounded-full" style={{ background: "var(--muted)" }}>
      <span className="block h-full rounded-full" style={{ width: `${pct}%`, background: pct >= 100 ? "#2f8f4e" : "var(--lw-accent)" }} />
    </span>
  );
}

/** An enquiry that came by WhatsApp, phone or email, added by staff (docs/modules/bookings/workflows.md#staff-add-an-enquiry). */
function AddEnquiryDrawer({ locale, tours, onClose }: { locale: string; tours: TourOption[]; onClose: () => void }) {
  const t = useTranslations("bookings");
  const router = useRouter();
  const [v, setV] = useState({ name: "", email: "", phone: "", country: "", locale: "en", tourId: "", startDate: "", message: "" });
  const [flexible, setFlexible] = useState(true);
  const [adults, setAdults] = useState("2");
  const [children, setChildren] = useState("0");
  const [interests, setInterests] = useState<string[]>([]);
  const [errors, setErrors] = useState<Record<string, string[]>>({});
  const [failure, setFailure] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const field = (k: keyof typeof v) => (value: string) => setV((x) => ({ ...x, [k]: value }));
  const err = (k: string) => errors[k]?.[0];

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true); setFailure(null);
    const result = await sendJson<{ reference: string }>("/api/bookings/bookings", {
      ...v, country: v.country || null, phone: v.phone || null, tourId: v.tourId || null, startDate: v.startDate || null, message: v.message || null,
      flexibleDates: flexible, adults: Number(adults) || 0, children: Number(children) || 0, interests, consent: true,
    });
    setBusy(false);
    if (result.success) { onClose(); router.push(`/${locale}/travel/enquiries?search=${result.data?.reference ?? ""}`); router.refresh(); }
    else { setErrors(result.errors ?? {}); setFailure(result.message); }
  }

  return (
    <FormDrawer onClose={onClose} title={t("add.title")} subtitle={t("add.lead")} icon={<Plus className="size-4" />} width={600}
      onSubmit={submit} submitLabel={busy ? t("saving") : t("add.submit")} cancelLabel={t("cancel")} pending={busy} submitDisabled={!v.name.trim() || !v.email.trim()}>
      {failure && Object.keys(errors).length === 0 ? <p role="alert" style={{ margin: 0, color: "var(--destructive)", fontSize: 13 }}>{failure}</p> : null}
      <FormSection title={t("contact")}>
        <Grid min={220}>
          <Field label={t("name")} name="name" value={v.name} onChange={field("name")} maxLength={120} autoFocus placeholder={t("ph.name")} error={err("name")} />
          <Field label={t("email")} name="email" type="email" inputMode="email" value={v.email} onChange={field("email")} maxLength={254} placeholder={t("ph.email")} error={err("email")} />
          <Field label={t("phone")} name="phone" type="tel" value={v.phone} onChange={field("phone")} maxLength={20} placeholder={t("ph.phone")} error={err("phone")} />
          <Field label={t("country")} name="country" value={v.country} onChange={(x) => field("country")(x.toUpperCase())} maxLength={2} placeholder="DE" hint={t("countryHint")} error={err("country")} />
          <SelectField label={t("language")} value={v.locale} onChange={field("locale")} options={LOCALES.map((l) => ({ value: l.code, label: l.name }))} hint={t("languageHint")} error={err("locale")} />
        </Grid>
      </FormSection>
      <FormSection title={t("tripSection")}>
        <SelectField label={t("tour")} value={v.tourId} onChange={field("tourId")} options={[{ value: "", label: t("privateTrip") }, ...tours.map((x) => ({ value: x.id, label: x.title }))]} />
        <Grid min={160}>
          <FormField label={t("startDate")} htmlFor="enquiry-start" error={err("startDate")}>
            <DateField id="enquiry-start" value={v.startDate} onChange={field("startDate")} invalid={Boolean(err("startDate"))} />
          </FormField>
          <NumberField label={t("adults")} value={adults} onChange={setAdults} min={1} max={30} error={err("adults")} />
          <NumberField label={t("children")} value={children} onChange={setChildren} min={0} max={20} error={err("children")} />
        </Grid>
        <Check label={t("flexibleDates")} checked={flexible} onChange={setFlexible} />
        <ChipGroup label={t("interests")} options={INTERESTS.map((i) => ({ value: i, label: t(`interest.${i}`) }))} value={interests} onChange={setInterests} />
        <TextAreaField label={t("message")} value={v.message} onChange={field("message")} rows={4} placeholder={t("ph.message")} hint={t("messageHint")} error={err("message")} />
      </FormSection>
    </FormDrawer>
  );
}
