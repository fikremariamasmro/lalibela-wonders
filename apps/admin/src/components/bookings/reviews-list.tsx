"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { Eye, EyeOff, Plus, Star } from "lucide-react";
import { Badge, Button, DataTable, FormDrawer, FormField, FormSection, StatusBadge, Textarea, type Column, type TableQuery } from "@lalibela/ui";
import { LOCALES } from "@/lib/catalog";
import { flag, REVIEW_STATUSES, type Review } from "@/lib/bookings";
import { Alert, Field } from "../form-bits";
import { Grid, Hint, SelectField } from "../kit";
import { sendJson } from "../post-json";
import type { TourOption } from "./booking-list";

type Row = Review & Record<string, unknown>;
export interface ReviewListState { status: string; search: string; page: number; pageSize: number }

export function Stars({ value, size = 14 }: { value: number; size?: number }) {
  return (
    <span className="inline-flex" aria-label={`${value} / 5`} role="img">
      {[1, 2, 3, 4, 5].map((n) => <Star key={n} size={size} aria-hidden="true" style={{ color: n <= value ? "#d99a00" : "var(--border)", fill: n <= value ? "#e2a400" : "transparent" }} />)}
    </span>
  );
}

/** Reviews to read and publish (docs/modules/bookings/workflows.md#reviews): pending first. */
export function ReviewsList({ locale, rows, total, state, canManage, tours }: {
  locale: string; rows: Review[]; total: number; state: ReviewListState; canManage: boolean; tours: TourOption[];
}) {
  const t = useTranslations("reviews");
  const router = useRouter();
  const latest = useRef(state);
  useEffect(() => { latest.current = state; }, [state]);
  const [open, setOpen] = useState<Review | "new" | null>(null);
  const go = (next: Partial<ReviewListState>) => {
    const s = { ...latest.current, ...next };
    latest.current = s;
    const q = new URLSearchParams();
    if (s.status) q.set("status", s.status);
    if (s.search) q.set("search", s.search);
    if (s.page > 1) q.set("page", String(s.page));
    if (s.pageSize !== 25) q.set("pageSize", String(s.pageSize));
    router.push(`/${locale}/travel/reviews${q.size ? `?${q}` : ""}`, { scroll: false });
  };
  const columns: Column<Row>[] = [
    { key: "rating", header: t("rating"), width: "110px", render: (r) => <Stars value={r.rating} /> },
    {
      key: "text", header: t("review"),
      render: (r) => (
        <span className="flex min-w-0 flex-col">
          {r.title ? <span className="truncate" style={{ fontWeight: 600 }}>{r.title}</span> : null}
          <span className="line-clamp-2" style={{ fontSize: 12.5, color: "var(--muted-foreground)", whiteSpace: "normal" }}>{r.text}</span>
        </span>
      ),
    },
    {
      key: "displayName", header: t("by"), width: "200px",
      render: (r) => (
        <span className="flex flex-col">
          <span style={{ fontWeight: 600 }}>{flag(r.country)} {r.displayName}</span>
          <span style={{ fontSize: 11.5, color: "var(--muted-foreground)" }}>{r.source === "guest" ? t("fromBooking", { reference: r.bookingReference ?? "" }) : r.sourceNote}</span>
        </span>
      ),
    },
    { key: "tourTitle", header: t("tour"), width: "200px", render: (r) => <span style={{ fontSize: 12.5 }}>{r.tourTitle ?? "—"}</span> },
    {
      key: "status", header: t("status"), width: "130px", filterOptions: REVIEW_STATUSES.map((s) => ({ value: s, label: t(`state.${s}`) })),
      render: (r) => <StatusBadge status={r.status === "pending" ? "queued" : r.status} label={t(`state.${r.status}`)} />,
    },
    { key: "createdAtUtc", header: t("received"), width: "110px", render: (r) => <time style={{ fontSize: 12, color: "var(--muted-foreground)" }}>{new Date(r.createdAtUtc).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}</time> },
  ];
  const query: TableQuery = { search: state.search, filters: state.status ? { status: state.status } : {}, sortKey: null, sortDir: "desc" };
  return (
    <>
      <DataTable<Row>
        columns={columns} data={rows as Row[]} storageKey="reviews-travel" searchPlaceholder={t("search")} emptyMessage={t("empty")}
        query={query} onQueryChange={(q) => go({ search: q.search.trim(), status: q.filters.status ?? "", page: 1 })}
        server={{ total, page: state.page, pageSize: state.pageSize, onPage: (page) => go({ page }), onPageSize: (pageSize) => go({ pageSize, page: 1 }) }}
        onRowClick={(r) => setOpen(r)}
        rowAccent={(r) => (r.status === "pending" ? "var(--lw-accent)" : r.status === "published" ? "#2f8f4e" : undefined)}
        toolbar={canManage ? <Button icon={<Plus className="size-4" />} onClick={() => setOpen("new")}>{t("add.button")}</Button> : undefined}
      />
      {open === "new" ? <AddDrawer tours={tours} onClose={() => setOpen(null)} /> : open ? <ReviewDrawer review={open} canManage={canManage} onClose={() => setOpen(null)} /> : null}
    </>
  );
}

function ReviewDrawer({ review: r, canManage, onClose }: { review: Review; canManage: boolean; onClose: () => void }) {
  const t = useTranslations("reviews");
  const router = useRouter();
  const [v, setV] = useState({ displayName: r.displayName, title: r.title ?? "", text: r.text });
  const [errors, setErrors] = useState<Record<string, string[]>>({});
  const [busy, setBusy] = useState(false);
  async function save(status: Review["status"]) {
    setBusy(true);
    const result = await sendJson(`/api/bookings/reviews/${r.id}`, { version: r.version, status, ...v, title: v.title || null }, "PUT");
    setBusy(false);
    if (result.success) { toast.success(result.message); onClose(); router.refresh(); } else { setErrors(result.errors ?? {}); toast.error(result.message); }
  }
  const err = (k: string) => errors[k]?.[0];
  return (
    <FormDrawer onClose={onClose} title={t("drawer.title", { name: r.displayName })} subtitle={r.tourTitle ?? undefined} icon={<Star className="size-4" />} width={620}
      onSubmit={(e: FormEvent) => { e.preventDefault(); void save(r.status); }} submitLabel={busy ? t("saving") : t("drawer.save")} cancelLabel={t("close")} pending={busy}
      submitDisabled={!canManage}
      footerStart={canManage ? (
        r.status === "published"
          ? <Button type="button" variant="secondary" icon={<EyeOff className="size-4" />} disabled={busy} onClick={() => void save("hidden")}>{t("drawer.hide")}</Button>
          : <Button type="button" icon={<Eye className="size-4" />} disabled={busy} onClick={() => void save("published")}>{t("drawer.publish")}</Button>
      ) : undefined}>
      <div className="flex flex-wrap items-center gap-2">
        <Stars value={r.rating} size={18} />
        <StatusBadge status={r.status === "pending" ? "queued" : r.status} label={t(`state.${r.status}`)} />
        <Badge label={r.source === "guest" ? t("fromBooking", { reference: r.bookingReference ?? "" }) : r.sourceNote ?? t("imported")} variant="neutral" />
        <Badge label={LOCALES.find((l) => l.code === r.locale)?.name ?? r.locale} variant="info" />
      </div>
      {r.source === "imported" ? <Alert kind="info">{t("drawer.importedHint")}</Alert> : null}
      <FormSection title={t("drawer.content")}>
        <fieldset disabled={!canManage} className="flex flex-col gap-4" style={{ border: 0, margin: 0, padding: 0 }}>
          <Field label={t("name")} name="displayName" value={v.displayName} onChange={(x) => setV((s) => ({ ...s, displayName: x }))} maxLength={80} placeholder="Anna S." error={err("displayName")} />
          <Field label={t("titleLabel")} name="title" value={v.title} onChange={(x) => setV((s) => ({ ...s, title: x }))} maxLength={120} placeholder={t("titlePlaceholder")} error={err("title")} />
          <FormField label={t("text")} htmlFor="review-text" error={err("text")} hint={t("drawer.editHint")}>
            <Textarea id="review-text" rows={8} value={v.text} maxLength={2000} placeholder={t("textPlaceholder")} onChange={(e) => setV((s) => ({ ...s, text: e.target.value }))} />
          </FormField>
        </fieldset>
      </FormSection>
      {r.moderatedByName ? <Hint>{t("drawer.moderatedBy", { name: r.moderatedByName })}</Hint> : null}
    </FormDrawer>
  );
}

function AddDrawer({ tours, onClose }: { tours: TourOption[]; onClose: () => void }) {
  const t = useTranslations("reviews");
  const router = useRouter();
  const [v, setV] = useState({ tourId: "", rating: "5", displayName: "", country: "", locale: "en", title: "", text: "", sourceNote: "" });
  const [errors, setErrors] = useState<Record<string, string[]>>({});
  const [busy, setBusy] = useState(false);
  const field = (k: keyof typeof v) => (x: string) => setV((s) => ({ ...s, [k]: x }));
  const err = (k: string) => errors[k]?.[0];
  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    const result = await sendJson("/api/bookings/reviews", { ...v, tourId: v.tourId || null, rating: Number(v.rating), country: v.country || null, title: v.title || null });
    setBusy(false);
    if (result.success) { toast.success(result.message); onClose(); router.refresh(); } else { setErrors(result.errors ?? {}); toast.error(result.message); }
  }
  return (
    <FormDrawer onClose={onClose} title={t("add.title")} subtitle={t("add.lead")} icon={<Plus className="size-4" />} width={620} onSubmit={submit}
      submitLabel={busy ? t("saving") : t("add.submit")} cancelLabel={t("close")} pending={busy}>
      <FormSection title={t("add.where")}>
        <Field label={t("sourceNote")} name="sourceNote" value={v.sourceNote} onChange={field("sourceNote")} maxLength={200} placeholder={t("sourcePlaceholder")} hint={t("sourceHint")} error={err("sourceNote")} />
        <SelectField label={t("tour")} value={v.tourId} onChange={field("tourId")} options={[{ value: "", label: t("noTour") }, ...tours.map((x) => ({ value: x.id, label: x.title }))]} error={err("tourId")} />
      </FormSection>
      <FormSection title={t("drawer.content")}>
        <Grid min={170}>
          <SelectField label={t("rating")} value={v.rating} onChange={field("rating")} options={[5, 4, 3, 2, 1].map((n) => ({ value: String(n), label: "★".repeat(n) + "☆".repeat(5 - n) }))} error={err("rating")} />
          <Field label={t("name")} name="displayName" value={v.displayName} onChange={field("displayName")} maxLength={80} placeholder="Sylvio M." error={err("displayName")} />
          <Field label={t("country")} name="country" value={v.country} onChange={(x) => field("country")(x.toUpperCase())} maxLength={2} placeholder="FR" error={err("country")} />
          <SelectField label={t("language")} value={v.locale} onChange={field("locale")} options={LOCALES.map((l) => ({ value: l.code, label: l.name }))} error={err("locale")} />
        </Grid>
        <Field label={t("titleLabel")} name="title" value={v.title} onChange={field("title")} maxLength={120} placeholder={t("titlePlaceholder")} error={err("title")} />
        <FormField label={t("text")} htmlFor="add-review-text" error={err("text")}>
          <Textarea id="add-review-text" rows={6} value={v.text} maxLength={2000} placeholder={t("textPlaceholder")} onChange={(e) => field("text")(e.target.value)} />
        </FormField>
      </FormSection>
    </FormDrawer>
  );
}
