"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { Plus } from "lucide-react";
import { Badge, Button, DataTable, FormDrawer, FormSection, StatusBadge, type Column } from "@lalibela/ui";
import { LOCALES } from "@/lib/catalog";
import { money } from "@/lib/bookings";
import type { Category, ProductSummary } from "@/lib/shop";
import { Field } from "../form-bits";
import { SelectField } from "../kit";
import { sendJson } from "../post-json";
import { Thumb } from "../catalog/bits";

type Row = ProductSummary & Record<string, unknown>;
const LOCALE_TONE = { reviewed: "success", draft: "warning", missing: "neutral" } as const;

/** The shop's products: photo, price, what is free to sell, languages and status; new ones start as drafts. */
export function ProductsList({ locale, items, categories, canCreate }: { locale: string; items: ProductSummary[]; categories: Category[]; canCreate: boolean }) {
  const t = useTranslations("shop");
  const router = useRouter();
  const [adding, setAdding] = useState(false);
  const columns: Column<Row>[] = [
    {
      key: "title", header: t("product.product"), sortable: true,
      render: (r) => (
        <span className="flex min-w-0 items-center gap-3">
          <Thumb image={r.preview ? { id: r.id, preview: r.preview, alt: null, color: null } : undefined} size={56} />
          <span className="flex min-w-0 flex-col">
            <span className="truncate" style={{ fontWeight: 600 }}>{r.title ?? t("product.untitled")}</span>
            <span className="flex items-center gap-2" style={{ fontSize: 11.5, color: "var(--muted-foreground)" }}><span style={{ fontFamily: "var(--font-mono)" }}>{r.code}</span>{r.featured ? <Badge label={t("product.featured")} variant="warning" /> : null}</span>
          </span>
        </span>
      ),
    },
    { key: "category", header: t("product.category"), width: "150px", filterOptions: categories.map((c) => ({ value: c.texts.en?.name ?? c.code, label: c.texts.en?.name ?? c.code })), render: (r) => <span style={{ fontSize: 13 }}>{r.category ?? "—"}</span> },
    { key: "priceFromCents", header: t("product.price"), width: "120px", sortable: true, render: (r) => <span style={{ fontSize: 13, fontVariantNumeric: "tabular-nums" }}>{r.priceFromCents == null ? "—" : `${r.variantCount > 1 ? t("product.from") + " " : ""}${money(r.priceFromCents)}`}</span> },
    {
      key: "available", header: t("product.inStock"), width: "110px", sortable: true,
      render: (r) => <span style={{ fontSize: 13, fontWeight: 600, color: r.available === 0 ? "var(--destructive)" : r.available <= 2 ? "#b45309" : "inherit" }}>{r.available === 0 ? t("product.soldOut") : r.available}</span>,
    },
    { key: "locales", header: t("product.languages"), width: "130px", render: (r) => <span className="flex gap-1">{LOCALES.map((l) => <Badge key={l.code} label={l.code.toUpperCase()} variant={LOCALE_TONE[(r.locales[l.code] ?? "missing") as keyof typeof LOCALE_TONE]} />)}</span> },
    { key: "status", header: t("product.status"), width: "120px", filterOptions: ["draft", "published", "archived"].map((s) => ({ value: s, label: t(`productStatus.${s}`) })), render: (r) => <StatusBadge status={r.status} label={t(`productStatus.${r.status}`)} /> },
  ];
  return (
    <>
      <DataTable<Row> columns={columns} data={items as Row[]} storageKey="shop-products" searchPlaceholder={t("product.search")} emptyMessage={t("product.empty")} pageSize={20}
        onRowClick={(r) => router.push(`/${locale}/shop/products/${r.id}`)} rowAccent={(r) => (r.status === "published" ? "#2f8f4e" : undefined)}
        toolbar={canCreate ? <Button icon={<Plus className="size-4" />} onClick={() => setAdding(true)}>{t("product.add")}</Button> : undefined} />
      {adding ? <AddProduct locale={locale} categories={categories} onClose={() => setAdding(false)} /> : null}
    </>
  );
}

function AddProduct({ locale, categories, onClose }: { locale: string; categories: Category[]; onClose: () => void }) {
  const t = useTranslations("shop");
  const router = useRouter();
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState(categories[0]?.id ?? "");
  const [error, setError] = useState<string | undefined>();
  const [busy, setBusy] = useState(false);
  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    const result = await sendJson<{ id: string }>("/api/shop/products", { title, categoryId: category || null });
    setBusy(false);
    if (result.success && result.data) router.push(`/${locale}/shop/products/${result.data.id}`); else setError(result.errors?.title?.[0] ?? result.message);
  }
  return (
    <FormDrawer onClose={onClose} title={t("product.addTitle")} subtitle={t("product.addLead")} icon={<Plus className="size-4" />} onSubmit={submit}
      submitLabel={busy ? t("saving") : t("product.add")} cancelLabel={t("cancel")} pending={busy} submitDisabled={!title.trim()}>
      <FormSection title={t("product.details")}>
        <Field label={t("product.englishTitle")} name="title" value={title} onChange={setTitle} maxLength={120} placeholder={t("product.titlePlaceholder")} autoFocus error={error} />
        <SelectField label={t("product.category")} value={category} onChange={setCategory} options={[{ value: "", label: t("product.noCategory") }, ...categories.map((c) => ({ value: c.id, label: c.texts.en?.name ?? c.code }))]} />
      </FormSection>
    </FormDrawer>
  );
}
