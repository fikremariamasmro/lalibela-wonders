"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { Plus, Tags, UserRound } from "lucide-react";
import { Badge, Button, DataTable, FormDrawer, FormSection, StatusBadge, type Column } from "@lalibela/ui";
import { LOCALES } from "@/lib/catalog";
import type { Artisan, Category } from "@/lib/shop";
import { Field } from "../form-bits";
import { Check, Grid, SelectField, TextAreaField } from "../kit";
import { ImagePicker, Thumb } from "../catalog/bits";
import { sendJson } from "../post-json";

/** The shop's shelves: name and address per language, cover photo, order. */
export function CategoriesList({ items, canEdit }: { items: Category[]; canEdit: boolean }) {
  const t = useTranslations("shop");
  const [open, setOpen] = useState<Category | "new" | null>(null);
  type Row = Category & Record<string, unknown>;
  const columns: Column<Row>[] = [
    { key: "code", header: t("category.name"), render: (r) => (
      <span className="flex items-center gap-3"><Thumb image={r.cover ?? undefined} size={56} />
        <span className="flex flex-col"><strong style={{ fontSize: 13 }}>{r.texts.en?.name ?? r.code}</strong><span style={{ fontSize: 11.5, color: "var(--muted-foreground)", fontFamily: "var(--font-mono)" }}>{r.code}</span></span></span>
    ) },
    { key: "products", header: t("category.products"), width: "110px", render: (r) => <span style={{ fontSize: 13 }}>{r.products}</span> },
    { key: "texts", header: t("product.languages"), width: "130px", render: (r) => <span className="flex gap-1">{LOCALES.map((l) => <Badge key={l.code} label={l.code.toUpperCase()} variant={r.texts[l.code]?.status === "reviewed" ? "success" : r.texts[l.code]?.name ? "warning" : "neutral"} />)}</span> },
    { key: "active", header: t("category.shown"), width: "110px", render: (r) => <StatusBadge status={r.active ? "active" : "archived"} label={r.active ? t("category.onShop") : t("category.hidden")} /> },
  ];
  return (
    <>
      <DataTable<Row> columns={columns} data={items as Row[]} storageKey="shop-categories" searchPlaceholder={t("category.search")} emptyMessage={t("category.empty")} pageSize={20}
        onRowClick={canEdit ? (r) => setOpen(r) : undefined} toolbar={canEdit ? <Button icon={<Plus className="size-4" />} onClick={() => setOpen("new")}>{t("category.add")}</Button> : undefined} />
      {open ? <CategoryDrawer category={open === "new" ? null : open} onClose={() => setOpen(null)} /> : null}
    </>
  );
}

function CategoryDrawer({ category: c, onClose }: { category: Category | null; onClose: () => void }) {
  const t = useTranslations("shop");
  const router = useRouter();
  const [code, setCode] = useState(c?.code ?? "");
  const [cover, setCover] = useState<string | null>(c?.coverImageId ?? null);
  const [sort, setSort] = useState(String(c?.sortOrder ?? 1));
  const [active, setActive] = useState(c?.active ?? true);
  const [texts, setTexts] = useState(Object.fromEntries(LOCALES.map((l) => [l.code, { name: c?.texts[l.code]?.name ?? "", summary: c?.texts[l.code]?.summary ?? "", slug: c?.texts[l.code]?.slug ?? "", reviewed: c?.texts[l.code]?.status === "reviewed" }])));
  const [errors, setErrors] = useState<Record<string, string[]>>({});
  const [busy, setBusy] = useState(false);
  const setText = (l: string, patch: Partial<(typeof texts)[string]>) => setTexts((x) => ({ ...x, [l]: { ...x[l]!, ...patch } }));
  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    const body = { version: c?.version, code, coverImageId: cover, sortOrder: Number(sort) || 0, active,
      texts: Object.fromEntries(Object.entries(texts).map(([l, x]) => [l, { name: x.name || null, summary: x.summary || null, slug: x.slug || null, status: x.reviewed ? "reviewed" : "draft" }])) };
    const result = await sendJson(c ? `/api/shop/categories/${c.id}` : "/api/shop/categories", body, c ? "PUT" : "POST");
    setBusy(false);
    if (result.success) { toast.success(result.message); onClose(); router.refresh(); } else { setErrors(result.errors ?? {}); toast.error(result.message); }
  }
  return (
    <FormDrawer onClose={onClose} title={c ? t("category.edit") : t("category.add")} subtitle={t("category.lead")} icon={<Tags className="size-4" />} width={640}
      onSubmit={submit} submitLabel={busy ? t("saving") : t("save")} cancelLabel={t("cancel")} pending={busy}>
      <FormSection title={t("product.details")}>
        <Grid min={180}>
          <Field label={t("category.code")} name="code" value={code} onChange={(x) => setCode(x.toUpperCase())} maxLength={20} placeholder="CROSSES" error={errors.code?.[0]} />
          <Field label={t("product.sortOrder")} name="sort" inputMode="numeric" value={sort} onChange={setSort} placeholder="1" />
        </Grid>
        <ImagePicker label={t("category.cover")} value={cover} images={c?.cover ? { [c.cover.id]: c.cover } : {}} scope="shop" onChange={(id) => setCover(id)} />
        <Check label={t("category.showOnShop")} checked={active} onChange={setActive} />
      </FormSection>
      {LOCALES.map((l) => (
        <FormSection key={l.code} title={l.name}>
          <Grid min={200}>
            <Field label={t("category.name")} name={`name-${l.code}`} value={texts[l.code]!.name} onChange={(x) => setText(l.code, { name: x })} maxLength={60} placeholder={t("category.namePlaceholder")} error={errors[`texts.${l.code}.name`]?.[0]} />
            <Field label={t("product.slug")} name={`slug-${l.code}`} value={texts[l.code]!.slug} onChange={(x) => setText(l.code, { slug: x })} maxLength={80} placeholder={t("category.slugPlaceholder")} error={errors[`texts.${l.code}.slug`]?.[0]} />
          </Grid>
          <TextAreaField label={t("product.summary")} value={texts[l.code]!.summary} onChange={(x) => setText(l.code, { summary: x })} rows={2} placeholder={t("category.summaryPlaceholder")} error={errors[`texts.${l.code}.summary`]?.[0]} />
          <Check label={t("product.reviewed")} checked={texts[l.code]!.reviewed} onChange={(x) => setText(l.code, { reviewed: x })} />
        </FormSection>
      ))}
    </FormDrawer>
  );
}

/** Who makes the pieces: name, place, photo and their story per language. */
export function ArtisansList({ items, places, canEdit }: { items: Artisan[]; places: { id: string; name: string }[]; canEdit: boolean }) {
  const t = useTranslations("shop");
  const [open, setOpen] = useState<Artisan | "new" | null>(null);
  type Row = Artisan & Record<string, unknown>;
  const columns: Column<Row>[] = [
    { key: "name", header: t("artisan.name"), render: (r) => <span className="flex items-center gap-3"><Thumb image={r.photo ?? undefined} size={56} /><span className="flex flex-col"><strong style={{ fontSize: 13 }}>{r.name}</strong><span style={{ fontSize: 11.5, color: "var(--muted-foreground)" }}>{r.place ?? "—"}</span></span></span> },
    { key: "products", header: t("category.products"), width: "110px", render: (r) => <span style={{ fontSize: 13 }}>{r.products}</span> },
    { key: "stories", header: t("artisan.story"), width: "130px", render: (r) => <span className="flex gap-1">{LOCALES.map((l) => <Badge key={l.code} label={l.code.toUpperCase()} variant={r.stories[l.code] ? "success" : "neutral"} />)}</span> },
    { key: "active", header: t("category.shown"), width: "110px", render: (r) => <StatusBadge status={r.active ? "active" : "archived"} label={r.active ? t("category.onShop") : t("category.hidden")} /> },
  ];
  return (
    <>
      <DataTable<Row> columns={columns} data={items as Row[]} storageKey="shop-artisans" searchPlaceholder={t("artisan.search")} emptyMessage={t("artisan.empty")} pageSize={20}
        onRowClick={canEdit ? (r) => setOpen(r) : undefined} toolbar={canEdit ? <Button icon={<Plus className="size-4" />} onClick={() => setOpen("new")}>{t("artisan.add")}</Button> : undefined} />
      {open ? <ArtisanDrawer artisan={open === "new" ? null : open} places={places} onClose={() => setOpen(null)} /> : null}
    </>
  );
}

function ArtisanDrawer({ artisan: a, places, onClose }: { artisan: Artisan | null; places: { id: string; name: string }[]; onClose: () => void }) {
  const t = useTranslations("shop");
  const router = useRouter();
  const [name, setName] = useState(a?.name ?? "");
  const [place, setPlace] = useState(a?.destinationId ?? "");
  const [photo, setPhoto] = useState<string | null>(a?.photoId ?? null);
  const [active, setActive] = useState(a?.active ?? true);
  const [stories, setStories] = useState<Record<string, string>>(Object.fromEntries(LOCALES.map((l) => [l.code, a?.stories[l.code] ?? ""])));
  const [errors, setErrors] = useState<Record<string, string[]>>({});
  const [busy, setBusy] = useState(false);
  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    const body = { version: a?.version, name, destinationId: place || null, photoId: photo, sortOrder: a?.sortOrder ?? 0, active, stories: Object.fromEntries(Object.entries(stories).map(([l, s]) => [l, s || null])) };
    const result = await sendJson(a ? `/api/shop/artisans/${a.id}` : "/api/shop/artisans", body, a ? "PUT" : "POST");
    setBusy(false);
    if (result.success) { toast.success(result.message); onClose(); router.refresh(); } else { setErrors(result.errors ?? {}); toast.error(result.message); }
  }
  return (
    <FormDrawer onClose={onClose} title={a ? t("artisan.edit") : t("artisan.add")} subtitle={t("artisan.lead")} icon={<UserRound className="size-4" />} width={620}
      onSubmit={submit} submitLabel={busy ? t("saving") : t("save")} cancelLabel={t("cancel")} pending={busy} submitDisabled={!name.trim()}>
      <FormSection title={t("product.details")}>
        <Grid min={200}>
          <Field label={t("artisan.name")} name="name" value={name} onChange={setName} maxLength={120} placeholder={t("artisan.namePlaceholder")} error={errors.name?.[0]} />
          <SelectField label={t("artisan.place")} value={place} onChange={setPlace} options={[{ value: "", label: t("product.noOrigin") }, ...places.map((p) => ({ value: p.id, label: p.name }))]} />
        </Grid>
        <ImagePicker label={t("artisan.photo")} value={photo} images={a?.photo ? { [a.photo.id]: a.photo } : {}} scope="shop" onChange={(id) => setPhoto(id)} />
        <Check label={t("category.showOnShop")} checked={active} onChange={setActive} />
      </FormSection>
      <FormSection title={t("artisan.story")}>
        {LOCALES.map((l) => (
          <TextAreaField key={l.code} lang={l.code} label={l.name} value={stories[l.code] ?? ""} rows={4} placeholder={t("artisan.storyPlaceholder")}
            onChange={(s) => setStories((x) => ({ ...x, [l.code]: s }))} error={errors[`stories.${l.code}`]?.[0]} />
        ))}
      </FormSection>
    </FormDrawer>
  );
}
