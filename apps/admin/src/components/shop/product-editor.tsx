"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { Archive, Eye, EyeOff, PackagePlus, Plus, Trash2 } from "lucide-react";
import { Button, FormDrawer, FormSection, Input, StatusBadge } from "@lalibela/ui";
import { LOCALES } from "@/lib/catalog";
import { money } from "@/lib/bookings";
import { grams, type Artisan, type Category, type ProductDetail, type StockMovement, type Variant } from "@/lib/shop";
import { Alert, Field } from "../form-bits";
import { Check, Grid, Hint, Section, SelectField } from "../kit";
import { GalleryPicker, ImagePicker, LinesField, TextField, useSave } from "../catalog/bits";
import { sendJson } from "../post-json";
import { Tabbed } from "../shell/tabbed";

interface Can { edit: boolean }
type Place = { id: string; name: string };

/** One product: its details and photos, its texts per language, and its variants with stock (docs/modules/shop/workflows.md). */
export function ProductEditor({ product: p, categories, artisans, places, stock, shopUrl, can }: {
  product: ProductDetail; categories: Category[]; artisans: Artisan[]; places: Place[]; stock: StockMovement[]; shopUrl: string; can: Can;
}) {
  const t = useTranslations("shop");
  return (
    <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_300px]">
      <div className="min-w-0">
        <Tabbed label={t("product.tabs.label")} idPrefix="product" tabs={[
          { key: "details", label: t("product.tabs.details"), content: <DetailsForm key={p.version} product={p} categories={categories} artisans={artisans} places={places} canEdit={can.edit} /> },
          ...LOCALES.map((l) => ({ key: l.code, label: l.name, content: <TextsForm key={`${l.code}-${p.version}`} product={p} locale={l.code} localeName={l.name} canEdit={can.edit} /> })),
          { key: "variants", label: t("product.tabs.variants", { count: p.variants.filter((v) => v.active).length }), content: <VariantsPanel key={p.version} product={p} stock={stock} canEdit={can.edit} /> },
        ]} />
      </div>
      <PublishCard product={p} shopUrl={shopUrl} canEdit={can.edit} />
    </div>
  );
}

function PublishCard({ product: p, shopUrl, canEdit }: { product: ProductDetail; shopUrl: string; canEdit: boolean }) {
  const t = useTranslations("shop");
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  async function act(action: string) {
    setBusy(true);
    const result = await sendJson(`/api/shop/products/${p.id}/${action}`, {});
    setBusy(false);
    if (result.success) { toast.success(result.message); router.refresh(); } else toast.error(result.message);
  }
  const slug = p.texts.en?.slug;
  return (
    <aside className="flex flex-col gap-3 rounded-2xl border p-5 xl:sticky xl:top-14" style={{ background: "var(--card)", borderColor: "var(--border)" }}>
      <div className="flex items-center justify-between"><span style={{ fontFamily: "var(--font-mono)", fontSize: 13, fontWeight: 600 }}>{p.code}</span><StatusBadge status={p.status} label={t(`productStatus.${p.status}`)} /></div>
      {p.problems.length > 0 ? (
        <div className="flex flex-col gap-1.5">
          <strong style={{ fontSize: 12.5 }}>{t("product.toPublish")}</strong>
          <ul className="flex flex-col gap-1" style={{ margin: 0, paddingLeft: 18, fontSize: 12.5, color: "var(--muted-foreground)" }}>{p.problems.map((x) => <li key={x.code}>{x.message}</li>)}</ul>
        </div>
      ) : <p style={{ margin: 0, fontSize: 12.5, color: "#2f8f4e" }}>{t("product.ready")}</p>}
      {canEdit ? (
        <div className="flex flex-col gap-2">
          {p.status !== "published" ? <Button disabled={busy || !p.ready} icon={<Eye className="size-4" />} onClick={() => void act("publish")}>{t("product.publish")}</Button>
            : <Button variant="secondary" disabled={busy} icon={<EyeOff className="size-4" />} onClick={() => void act("unpublish")}>{t("product.unpublish")}</Button>}
          {p.status !== "archived" ? <Button variant="ghost" disabled={busy} icon={<Archive className="size-4" />} onClick={() => void act("archive")}>{t("product.archive")}</Button> : null}
        </div>
      ) : null}
      {p.status === "published" && slug ? <a href={`${shopUrl}/en/products/${slug}`} target="_blank" rel="noreferrer" className="hover:underline" style={{ fontSize: 12.5, color: "var(--primary)", fontWeight: 600 }}>{t("product.viewOnShop")}</a> : null}
    </aside>
  );
}

function DetailsForm({ product: p, categories, artisans, places, canEdit }: { product: ProductDetail; categories: Category[]; artisans: Artisan[]; places: Place[]; canEdit: boolean }) {
  const t = useTranslations("shop");
  const save = useSave();
  const [v, setV] = useState({
    code: p.code, categoryId: p.categoryId ?? "", artisanId: p.artisanId ?? "", originDestinationId: p.originDestinationId ?? "", hsCode: p.hsCode ?? "",
    coverImageId: p.coverImageId, galleryImageIds: p.galleryImageIds, materials: p.materials, featured: p.featured, sortOrder: String(p.sortOrder),
  });
  async function submit(e: FormEvent) {
    e.preventDefault();
    await save.run(`/api/shop/products/${p.id}`, {
      version: p.version, ...v, categoryId: v.categoryId || null, artisanId: v.artisanId || null, originDestinationId: v.originDestinationId || null,
      hsCode: v.hsCode || null, sortOrder: Number(v.sortOrder) || 0,
    }, "PUT");
  }
  return (
    <form className="flex flex-col gap-5" onSubmit={submit} noValidate>
      {save.feedback}
      <fieldset disabled={!canEdit} className="flex flex-col gap-5" style={{ border: 0, margin: 0, padding: 0, minWidth: 0 }}>
        <Section title={t("product.details")}>
          <Grid min={220}>
            <Field label={t("product.code")} name="code" value={v.code} onChange={(x) => setV((s) => ({ ...s, code: x.toUpperCase() }))} maxLength={20} placeholder="LWS-001" error={save.error("code")} />
            <SelectField label={t("product.category")} value={v.categoryId} onChange={(x) => setV((s) => ({ ...s, categoryId: x }))} error={save.error("categoryId")}
              options={[{ value: "", label: t("product.noCategory") }, ...categories.map((c) => ({ value: c.id, label: c.texts.en?.name ?? c.code }))]} />
            <SelectField label={t("product.artisan")} value={v.artisanId} onChange={(x) => setV((s) => ({ ...s, artisanId: x }))} error={save.error("artisanId")}
              options={[{ value: "", label: t("product.noArtisan") }, ...artisans.map((a) => ({ value: a.id, label: a.name, hint: a.place ?? undefined }))]} />
            <SelectField label={t("product.origin")} value={v.originDestinationId} onChange={(x) => setV((s) => ({ ...s, originDestinationId: x }))}
              options={[{ value: "", label: t("product.noOrigin") }, ...places.map((x) => ({ value: x.id, label: x.name }))]} />
            <Field label={t("product.hsCode")} name="hsCode" value={v.hsCode} onChange={(x) => setV((s) => ({ ...s, hsCode: x }))} maxLength={12} placeholder="4420.10" hint={t("product.hsHint")} error={save.error("hsCode")} />
            <Field label={t("product.sortOrder")} name="sortOrder" inputMode="numeric" value={v.sortOrder} onChange={(x) => setV((s) => ({ ...s, sortOrder: x }))} placeholder="1" />
          </Grid>
          <LinesField label={t("product.materials")} value={v.materials} onChange={(x) => setV((s) => ({ ...s, materials: x }))} placeholder={t("product.materialsPlaceholder")} error={save.error("materials")} />
          <Check label={t("product.featuredLabel")} hint={t("product.featuredHint")} checked={v.featured} onChange={(x) => setV((s) => ({ ...s, featured: x }))} />
        </Section>
        <Section title={t("product.photos")} description={t("product.photosLead")}>
          <ImagePicker label={t("product.cover")} value={v.coverImageId} images={p.images} scope="shop" onChange={(id) => setV((s) => ({ ...s, coverImageId: id }))} error={save.error("coverImageId")} />
          <GalleryPicker label={t("product.gallery")} value={v.galleryImageIds} images={p.images} scope="shop" onChange={(ids) => setV((s) => ({ ...s, galleryImageIds: ids }))} error={save.error("galleryImageIds")} />
        </Section>
      </fieldset>
      {canEdit ? <div className="flex justify-end"><Button type="submit" size="md" disabled={save.busy}>{save.busy ? t("saving") : t("save")}</Button></div> : null}
    </form>
  );
}

function TextsForm({ product: p, locale, localeName, canEdit }: { product: ProductDetail; locale: string; localeName: string; canEdit: boolean }) {
  const t = useTranslations("shop");
  const save = useSave();
  const x = p.texts[locale];
  const [v, setV] = useState({ title: x?.title ?? "", summary: x?.summary ?? "", body: x?.body ?? "", care: x?.care ?? "", seoTitle: x?.seoTitle ?? "", seoDescription: x?.seoDescription ?? "", slug: x?.slug ?? "" });
  const [reviewed, setReviewed] = useState(x?.status === "reviewed");
  const [options, setOptions] = useState<Record<string, string>>(Object.fromEntries(p.variants.map((variant) => [variant.id, variant.options[locale] ?? ""])));
  const field = (k: keyof typeof v) => (value: string) => setV((s) => ({ ...s, [k]: value }));
  async function submit(e: FormEvent) {
    e.preventDefault();
    await save.run(`/api/shop/products/${p.id}/translations/${locale}`, {
      version: p.version, status: reviewed ? "reviewed" : "draft", slug: v.slug || null,
      texts: { title: v.title, summary: v.summary || null, body: v.body || null, care: v.care || null, seoTitle: v.seoTitle || null, seoDescription: v.seoDescription || null },
      options: Object.fromEntries(Object.entries(options).map(([id, o]) => [id, o || null])),
    }, "PUT");
  }
  const english = p.texts.en;
  return (
    <form className="flex flex-col gap-5" onSubmit={submit} noValidate>
      {save.feedback}
      {locale !== "en" && english?.title ? <Hint>{t("product.translateFrom", { title: english.title })}</Hint> : null}
      <fieldset disabled={!canEdit} className="flex flex-col gap-5" style={{ border: 0, margin: 0, padding: 0, minWidth: 0 }}>
        <Section title={t("product.textsIn", { language: localeName })}>
          <TextField label={t("product.title")} value={v.title} onChange={field("title")} max={120} lang={locale} required placeholder={t("product.titlePlaceholder")} error={save.error("texts.title")} />
          <TextField label={t("product.summary")} value={v.summary} onChange={field("summary")} max={300} rows={2} lang={locale} placeholder={t("product.summaryPlaceholder")} hint={t("product.summaryHint")} error={save.error("texts.summary")} />
          <TextField label={t("product.body")} value={v.body} onChange={field("body")} max={8000} rows={8} lang={locale} placeholder={t("product.bodyPlaceholder")} hint={t("product.bodyHint")} error={save.error("texts.body")} />
          <TextField label={t("product.care")} value={v.care} onChange={field("care")} max={1000} rows={3} lang={locale} placeholder={t("product.carePlaceholder")} error={save.error("texts.care")} />
        </Section>
        {p.variants.length > 0 ? (
          <Section title={t("product.optionLabels")} description={t("product.optionLabelsLead")}>
            <Grid min={240}>
              {p.variants.map((variant) => (
                <Field key={variant.id} label={variant.sku} name={`option-${variant.id}`} value={options[variant.id] ?? ""} maxLength={120}
                  placeholder={variant.options.en ?? t("variant.optionPlaceholder")} onChange={(o) => setOptions((s) => ({ ...s, [variant.id]: o }))} error={save.error(`options.${variant.id}`)} />
              ))}
            </Grid>
          </Section>
        ) : null}
        <Section title={t("product.search")}>
          <Grid min={240}>
            <Field label={t("product.slug")} name="slug" value={v.slug} onChange={field("slug")} maxLength={80} placeholder={t("product.slugPlaceholder")} hint={t("product.slugHint")} error={save.error("slug")} />
          </Grid>
          <TextField label={t("product.seoTitle")} value={v.seoTitle} onChange={field("seoTitle")} max={70} lang={locale} placeholder={v.title || t("product.seoTitlePlaceholder")} error={save.error("texts.seoTitle")} />
          <TextField label={t("product.seoDescription")} value={v.seoDescription} onChange={field("seoDescription")} max={170} rows={2} lang={locale} placeholder={v.summary || t("product.seoDescriptionPlaceholder")} error={save.error("texts.seoDescription")} />
        </Section>
        <Check label={t("product.reviewed")} hint={t("product.reviewedHint")} checked={reviewed} onChange={setReviewed} />
      </fieldset>
      {canEdit ? <div className="flex justify-end"><Button type="submit" size="md" disabled={save.busy}>{save.busy ? t("saving") : t("save")}</Button></div> : null}
    </form>
  );
}

interface VariantRow { key: string; id: string | null; sku: string; option: string; price: string; weight: string; active: boolean }

function VariantsPanel({ product: p, stock, canEdit }: { product: ProductDetail; stock: StockMovement[]; canEdit: boolean }) {
  const t = useTranslations("shop");
  const save = useSave();
  const [rows, setRows] = useState<VariantRow[]>(p.variants.map((v) => ({ key: v.id, id: v.id, sku: v.sku, option: v.options.en ?? "", price: (v.priceCents / 100).toString(), weight: String(v.weightGrams), active: v.active })));
  const [stocking, setStocking] = useState<Variant | null>(null);
  const set = (key: string, patch: Partial<VariantRow>) => setRows((all) => all.map((r) => (r.key === key ? { ...r, ...patch } : r)));
  async function submit(e: FormEvent) {
    e.preventDefault();
    await save.run(`/api/shop/products/${p.id}/variants`, {
      version: p.version,
      variants: rows.map((r) => ({ id: r.id, sku: r.sku, option: r.option || null, priceCents: Math.round((Number(r.price.replace(/,/g, "")) || 0) * 100), weightGrams: Number(r.weight) || 0, active: r.active })),
    }, "PUT");
  }
  const cols = "minmax(0,1fr) minmax(0,1.4fr) 110px 100px 70px 36px";
  return (
    <div className="flex flex-col gap-5">
      <form onSubmit={submit} noValidate>
        <Section title={t("variant.title")} description={t("variant.lead")}
          actions={canEdit ? <Button type="submit" disabled={save.busy}>{save.busy ? t("saving") : t("variant.save")}</Button> : undefined}>
          {save.feedback}
          <div className="flex flex-col gap-2 overflow-x-auto">
            <div className="grid gap-2" style={{ gridTemplateColumns: cols, minWidth: 640, fontSize: 11, fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.05em", color: "var(--muted-foreground)" }}>
              <span>{t("variant.sku")}</span><span>{t("variant.option")}</span><span>{t("variant.price")}</span><span>{t("variant.weight")}</span><span>{t("variant.active")}</span><span />
            </div>
            {rows.map((r, i) => (
              <fieldset key={r.key} disabled={!canEdit} className="grid items-center gap-2" style={{ gridTemplateColumns: cols, minWidth: 640, border: 0, margin: 0, padding: 0 }}>
                <Input aria-label={t("variant.sku")} value={r.sku} maxLength={40} placeholder="LWS-001-S" onChange={(e) => set(r.key, { sku: e.target.value.toUpperCase() })} invalid={Boolean(save.error(`variants.${i}.sku`))} />
                <Input aria-label={t("variant.option")} value={r.option} maxLength={120} placeholder={t("variant.optionPlaceholder")} onChange={(e) => set(r.key, { option: e.target.value })} invalid={Boolean(save.error(`variants.${i}.option`))} />
                <Input aria-label={t("variant.price")} inputMode="decimal" value={r.price} placeholder="120" onChange={(e) => set(r.key, { price: e.target.value })} invalid={Boolean(save.error(`variants.${i}.priceCents`))} />
                <Input aria-label={t("variant.weight")} inputMode="numeric" value={r.weight} placeholder="400" onChange={(e) => set(r.key, { weight: e.target.value })} invalid={Boolean(save.error(`variants.${i}.weightGrams`))} />
                <input type="checkbox" aria-label={t("variant.active")} className="size-4 accent-[var(--primary)]" checked={r.active} onChange={(e) => set(r.key, { active: e.target.checked })} />
                {canEdit && !r.id ? <button type="button" aria-label={t("variant.remove")} className="flex size-8 items-center justify-center rounded-lg hover:bg-[var(--muted)]" onClick={() => setRows((all) => all.filter((x) => x.key !== r.key))}><Trash2 className="size-4" style={{ color: "var(--muted-foreground)" }} /></button> : <span />}
              </fieldset>
            ))}
            {save.error("variants") ? <p role="alert" style={{ margin: 0, fontSize: 12.5, color: "var(--destructive)" }}>{save.error("variants")}</p> : null}
            {canEdit ? <div><Button type="button" variant="ghost" icon={<Plus className="size-4" />} onClick={() => setRows((all) => [...all, { key: `new-${Date.now()}`, id: null, sku: `${p.code}-${all.length + 1}`, option: "", price: "", weight: "", active: true }])}>{t("variant.add")}</Button></div> : null}
          </div>
        </Section>
      </form>
      <Section title={t("stock.title")} description={t("stock.lead")}>
        {p.variants.length === 0 ? <Hint>{t("stock.noVariants")}</Hint> : (
          <ul className="grid gap-3" style={{ listStyle: "none", margin: 0, padding: 0, gridTemplateColumns: "repeat(auto-fill, minmax(220px, 1fr))" }}>
            {p.variants.filter((v) => v.active).map((v) => (
              <li key={v.id} className="flex flex-col gap-2 rounded-xl border p-4" style={{ borderColor: "var(--border)" }}>
                <span className="flex flex-col"><strong style={{ fontSize: 13 }}>{v.options.en ?? v.sku}</strong><span style={{ fontSize: 11.5, color: "var(--muted-foreground)", fontFamily: "var(--font-mono)" }}>{v.sku} · {money(v.priceCents)} · {grams(v.weightGrams)}</span></span>
                <span className="flex items-baseline gap-3" style={{ fontVariantNumeric: "tabular-nums" }}>
                  <span style={{ fontSize: 22, fontWeight: 700, color: v.onHand - v.reserved === 0 ? "var(--destructive)" : "inherit" }}>{v.onHand - v.reserved}</span>
                  <span style={{ fontSize: 12, color: "var(--muted-foreground)" }}>{t("stock.free", { onHand: v.onHand, reserved: v.reserved })}</span>
                </span>
                {canEdit ? <Button variant="secondary" size="sm" icon={<PackagePlus className="size-4" />} onClick={() => setStocking(v)}>{t("stock.change")}</Button> : null}
              </li>
            ))}
          </ul>
        )}
        {stock.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="w-full" style={{ borderCollapse: "collapse", fontSize: 12.5, minWidth: 520 }}>
              <thead><tr style={{ textAlign: "left", fontSize: 11, textTransform: "uppercase", letterSpacing: "0.05em", color: "var(--muted-foreground)" }}>
                <th style={{ padding: 6 }}>{t("stock.when")}</th><th style={{ padding: 6 }}>{t("variant.sku")}</th><th style={{ padding: 6 }}>{t("stock.what")}</th><th style={{ padding: 6, textAlign: "right" }}>{t("stock.changeCol")}</th><th style={{ padding: 6 }}>{t("stock.by")}</th>
              </tr></thead>
              <tbody>{stock.slice(0, 30).map((m) => (
                <tr key={m.id} style={{ borderTop: "1px solid var(--border)" }}>
                  <td style={{ padding: 6, whiteSpace: "nowrap" }}>{new Date(m.atUtc).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Africa/Addis_Ababa" })}</td>
                  <td style={{ padding: 6, fontFamily: "var(--font-mono)" }}>{m.sku}</td>
                  <td style={{ padding: 6 }}>{t(`stock.reason.${m.reason}`)}{m.orderReference ? ` · ${m.orderReference}` : ""}{m.note ? ` · ${m.note}` : ""}</td>
                  <td style={{ padding: 6, textAlign: "right", fontVariantNumeric: "tabular-nums", color: m.change < 0 ? "var(--destructive)" : m.change > 0 ? "#2f8f4e" : undefined }}>{m.change > 0 ? `+${m.change}` : m.change}</td>
                  <td style={{ padding: 6, color: "var(--muted-foreground)" }}>{m.byName ?? "—"}</td>
                </tr>
              ))}</tbody>
            </table>
          </div>
        ) : null}
      </Section>
      {stocking ? <StockDrawer variant={stocking} onClose={() => setStocking(null)} /> : null}
    </div>
  );
}

function StockDrawer({ variant: v, onClose }: { variant: Variant; onClose: () => void }) {
  const t = useTranslations("shop");
  const router = useRouter();
  const [reason, setReason] = useState("received");
  const [change, setChange] = useState("");
  const [note, setNote] = useState("");
  const [errors, setErrors] = useState<Record<string, string[]>>({});
  const [failure, setFailure] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true); setFailure(null);
    const result = await sendJson(`/api/shop/variants/${v.id}/stock`, { change: Number(change) || 0, reason, note: note || null });
    setBusy(false);
    if (result.success) { toast.success(result.message); onClose(); router.refresh(); } else { setErrors(result.errors ?? {}); setFailure(result.message); }
  }
  return (
    <FormDrawer onClose={onClose} title={t("stock.drawerTitle", { sku: v.sku })} subtitle={t("stock.free", { onHand: v.onHand, reserved: v.reserved })} icon={<PackagePlus className="size-4" />} width={480}
      onSubmit={submit} submitLabel={busy ? t("saving") : t("stock.save")} cancelLabel={t("cancel")} pending={busy} submitDisabled={!Number(change)}>
      {failure && Object.keys(errors).length === 0 ? <Alert kind="error">{failure}</Alert> : null}
      <FormSection title={t("stock.change")}>
        <SelectField label={t("stock.reasonLabel")} value={reason} onChange={setReason} options={[{ value: "received", label: t("stock.reason.received"), hint: t("stock.receivedHint") }, { value: "adjusted", label: t("stock.reason.adjusted"), hint: t("stock.adjustedHint") }]} />
        <Field label={t("stock.quantity")} name="change" inputMode="numeric" value={change} onChange={setChange} placeholder={reason === "received" ? "5" : "-1"} hint={t("stock.quantityHint")} error={errors.change?.[0]} />
        <Field label={t("stock.note")} name="note" value={note} onChange={setNote} maxLength={200} placeholder={reason === "received" ? t("stock.notePlaceholderReceived") : t("stock.notePlaceholderAdjusted")} error={errors.note?.[0]} />
      </FormSection>
    </FormDrawer>
  );
}
