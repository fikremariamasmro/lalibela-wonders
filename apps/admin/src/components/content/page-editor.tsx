"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { ArrowDown, ArrowUp, CircleCheck, CircleDashed, Plus, Trash2 } from "lucide-react";
import { Button, FormField, Input, StatusBadge, TabPanel, Tabs } from "@lalibela/ui";
import { LOCALES, type MediaImage } from "@/lib/catalog";
import { PLACEMENTS, type PageDetail, type PageTexts } from "@/lib/content";
import { Alert } from "../form-bits";
import { Check, Grid, Hint, IconButton, NumberField, RowItem, RowList, Section, SelectField } from "../kit";
import { ImagePicker, TextField, useSave } from "../catalog/bits";
import { SearchPreview } from "../catalog/translation-form";

export interface LinkOption { type: "tour" | "destination"; id: string; heading: string; published: boolean }

const DOT = { reviewed: "var(--lw-success)", draft: "var(--lw-warning)", missing: "var(--border)" } as const;
const MAX = { title: 120, summary: 300, answer: 300, body: 30_000, seoTitle: 70, seoDescription: 170, question: 200, faqAnswer: 2_000 };

/** One page: its structure, each language, and publishing, each saved on its own (as the catalog editor). */
export function PageEditor({ page, images, linkOptions, siteUrl, can }: {
  page: PageDetail; images: Record<string, MediaImage>; linkOptions: LinkOption[]; siteUrl: string; can: { edit: boolean; publish: boolean };
}) {
  const t = useTranslations("content");
  const [tab, setTab] = useState(page.status === "draft" && page.locales.en?.status !== "reviewed" ? "en" : "structure");
  const archived = page.status === "archived";
  const editable = can.edit && !archived;
  const tabs = [
    { value: "structure", label: t("tab.structure") },
    ...LOCALES.map((l) => {
      const status = page.locales[l.code]?.status ?? "missing";
      return { value: l.code, label: <span className="flex items-center gap-1.5"><span aria-hidden style={{ width: 8, height: 8, borderRadius: 4, background: DOT[status] }} />{l.name}<span className="sr-only"> ({t(`locale.${status}`)})</span></span> };
    }),
  ];
  return (
    <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_300px]">
      <div className="flex min-w-0 flex-col gap-5">
        <Tabs label={t("tab.label")} items={tabs} value={tab} onChange={setTab} idPrefix="page" />
        {archived ? <Alert kind="info">{t("archivedReadOnly")}</Alert> : null}
        <TabPanel value="structure" idPrefix="page" className={tab === "structure" ? "" : "hidden"}>
          <StructureForm key={page.version} page={page} images={images} linkOptions={linkOptions} canEdit={editable} />
        </TabPanel>
        {LOCALES.map((l) => (
          <TabPanel key={l.code} value={l.code} idPrefix="page" className={tab === l.code ? "" : "hidden"}>
            <TranslationForm key={page.version} page={page} locale={l.code} localeName={l.name} siteUrl={siteUrl} canEdit={editable} />
          </TabPanel>
        ))}
      </div>
      <aside className="flex flex-col gap-4 xl:sticky xl:top-0">
        <PublishPanel page={page} canPublish={can.publish} />
        {page.key ? <Hint>{t("keyedHint", { key: t(`key.${page.key}`) })}</Hint> : null}
      </aside>
    </div>
  );
}

function StructureForm({ page, images, linkOptions, canEdit }: { page: PageDetail; images: Record<string, MediaImage>; linkOptions: LinkOption[]; canEdit: boolean }) {
  const t = useTranslations("content");
  const save = useSave();
  const [cover, setCover] = useState(page.coverImageId);
  const [placement, setPlacement] = useState(page.placement);
  const [sortOrder, setSortOrder] = useState(page.sortOrder);
  const [faqs, setFaqs] = useState<{ id: string | null; key: string; label: string }[]>(
    page.faqs.map((f) => ({ id: f.id, key: f.id, label: f.translations.en?.question ?? "" })));
  const [links, setLinks] = useState(page.links.map((l) => l.entityId));
  const hasFaqs = page.kind === "faq" || page.kind === "guide";
  const move = (i: number, by: number) => setFaqs((list) => { const next = [...list]; [next[i], next[i + by]] = [next[i + by]!, next[i]!]; return next; });

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    await save.run(`/api/content/pages/${page.id}`, {
      version: page.version, coverImageId: cover, placement, sortOrder,
      faqs: faqs.map((f) => ({ id: f.id })),
      links: links.map((id) => ({ entityType: linkOptions.find((o) => o.id === id)?.type ?? page.links.find((l) => l.entityId === id)?.entityType, entityId: id })),
    }, "PUT");
  }

  return (
    <form className="flex flex-col gap-5" onSubmit={submit} noValidate>
      {save.feedback}
      <fieldset disabled={!canEdit} className="flex flex-col gap-5" style={{ border: 0, margin: 0, padding: 0, minWidth: 0 }}>
        <Section title={t("structure.basics")} description={t(`kindHint.${page.kind}`)}>
          <ImagePicker label={page.kind === "guide" ? `${t("structure.cover")} *` : t("structure.cover")} value={cover} images={images}
            onChange={(id) => setCover(id)} disabled={!canEdit} error={save.error("coverImageId")} scope={page.site} />
          <Grid min={200}>
            <SelectField label={t("placementLabel")} value={placement} onChange={setPlacement} hint={t("placementHint")}
              options={PLACEMENTS.map((p) => ({ value: p, label: t(`placement.${p}`) }))} error={save.error("placement")} />
            <NumberField label={t("structure.sortOrder")} min={0} max={1000} value={sortOrder} onChange={(v) => setSortOrder(Number(v))} hint={t("structure.sortOrderHint")} error={save.error("sortOrder")} />
          </Grid>
        </Section>
        {hasFaqs ? (
          <Section title={t("structure.questions")} description={t("structure.questionsHint")}
            actions={canEdit ? <Button variant="secondary" icon={<Plus className="size-4" />} onClick={() => setFaqs((l) => [...l, { id: null, key: crypto.randomUUID(), label: "" }])}>{t("structure.addQuestion")}</Button> : undefined}>
            {faqs.length === 0 ? <Hint>{t("structure.noQuestions")}</Hint> : (
              <RowList>
                {faqs.map((f, i) => (
                  <RowItem key={f.key}>
                    <span className="flex min-w-0 flex-1 flex-col">
                      <span style={{ fontSize: 13, fontWeight: 600 }}>{t("structure.question", { number: i + 1 })}</span>
                      <span className="truncate" style={{ fontSize: 12, color: "var(--muted-foreground)" }}>{f.label || (f.id ? t("structure.unwritten") : t("structure.newQuestion"))}</span>
                    </span>
                    {canEdit ? (
                      <span className="flex gap-1">
                        <IconButton label={t("structure.up")} onClick={() => move(i, -1)} disabled={i === 0}><ArrowUp className="size-4" /></IconButton>
                        <IconButton label={t("structure.down")} onClick={() => move(i, 1)} disabled={i === faqs.length - 1}><ArrowDown className="size-4" /></IconButton>
                        <IconButton label={t("structure.remove")} danger onClick={() => setFaqs((l) => l.filter((x) => x.key !== f.key))}><Trash2 className="size-4" /></IconButton>
                      </span>
                    ) : null}
                  </RowItem>
                ))}
              </RowList>
            )}
          </Section>
        ) : null}
        {page.kind === "guide" ? (
          <Section title={t("structure.links")} description={t("structure.linksHint")}>
            {linkOptions.length === 0 ? <Hint>{t("structure.noLinkOptions")}</Hint> : (
              <div className="grid gap-1" style={{ gridTemplateColumns: "repeat(auto-fill, minmax(260px, 1fr))" }}>
                {linkOptions.map((o) => (
                  <Check key={o.id} checked={links.includes(o.id)} disabled={!canEdit}
                    onChange={(on) => setLinks((l) => (on ? [...l, o.id] : l.filter((x) => x !== o.id)))}
                    label={<span>{o.heading} <span style={{ color: "var(--muted-foreground)", fontSize: 12 }}>· {t(`linkType.${o.type}`)}{o.published ? "" : ` · ${t("status.draft")}`}</span></span>} />
                ))}
              </div>
            )}
            {save.error("links") ? <p role="alert" style={{ margin: 0, fontSize: 12, color: "var(--destructive)" }}>{save.error("links")}</p> : null}
          </Section>
        ) : null}
      </fieldset>
      {canEdit ? <div className="flex justify-end"><Button type="submit" size="md" disabled={save.busy}>{save.busy ? t("saving") : t("save")}</Button></div> : null}
    </form>
  );
}

function TranslationForm({ page, locale, localeName, siteUrl, canEdit }: { page: PageDetail; locale: string; localeName: string; siteUrl: string; canEdit: boolean }) {
  const t = useTranslations("content");
  const save = useSave();
  const english = page.translations.en ?? {};
  const state = page.locales[locale] ?? { status: "missing", slug: null, formerSlugs: [], reviewedAtUtc: null };
  const [texts, setTexts] = useState<PageTexts>(page.translations[locale] ?? {});
  const [slug, setSlug] = useState(state.slug ?? "");
  const [faqs, setFaqs] = useState(Object.fromEntries(page.faqs.map((f) => [f.id, { question: f.translations[locale]?.question ?? "", answer: f.translations[locale]?.answer ?? "" }])));
  const set = (k: keyof PageTexts, v: string) => setTexts((x) => ({ ...x, [k]: v }));
  const ref = (text: string | undefined) => (locale !== "en" && text ? t("translation.english", { text: text.length > 140 ? `${text.slice(0, 140)}…` : text }) : undefined);

  async function submit(status: "draft" | "reviewed") {
    await save.run(`/api/content/pages/${page.id}/translations/${locale}`, {
      version: page.version, status, slug: slug || null,
      texts: { title: texts.title, summary: texts.summary, answer: texts.answer, body: texts.body, seoTitle: texts.seoTitle, seoDescription: texts.seoDescription },
      faqs: page.faqs.map((f) => ({ id: f.id, question: faqs[f.id]?.question, answer: faqs[f.id]?.answer })),
    }, "PUT");
  }

  const path = `${siteUrl.replace(/\/$/, "")}/${locale}/${slug || "…"}`;
  return (
    <form className="flex flex-col gap-5" onSubmit={(e) => { e.preventDefault(); void submit("draft"); }} noValidate lang={locale}>
      {save.feedback}
      <div className="flex flex-wrap items-center gap-2" style={{ fontSize: 13, color: "var(--muted-foreground)" }}>
        <StatusBadge status={state.status === "reviewed" ? "active" : state.status === "draft" ? "pending" : "draft"} label={t(`locale.${state.status}`)} />
        {state.reviewedAtUtc ? <span>{t("translation.reviewedOn", { date: new Date(state.reviewedAtUtc).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" }) })}</span> : null}
      </div>
      <fieldset disabled={!canEdit} className="flex flex-col gap-5" style={{ border: 0, margin: 0, padding: 0, minWidth: 0 }}>
        <Section title={t("translation.page", { language: localeName })} description={locale !== "en" ? t("translation.englishBeside") : undefined}>
          <TextField label={page.kind === "guide" ? t("translation.question") : t("translation.title")} value={texts.title ?? ""} onChange={(v) => set("title", v)} max={MAX.title} lang={locale} required
            placeholder={english.title || t(`new.placeholder.${page.kind}`)} hint={ref(english.title)} error={save.error("texts.title")} />
          <FormField label={`${t("translation.slug")} *`} htmlFor={`slug-${locale}`} error={save.error("slug")}
            hint={state.formerSlugs.length > 0 ? t("translation.former", { slugs: state.formerSlugs.join(", ") }) : t("translation.slugHint")}>
            <div className="flex items-stretch overflow-hidden rounded-lg border" style={{ borderColor: save.error("slug") ? "var(--destructive)" : "var(--border)", background: "var(--card)" }}>
              <span className="hidden items-center px-3 sm:flex" style={{ fontSize: 12, color: "var(--muted-foreground)", background: "var(--muted)", borderRight: "1px solid var(--border)" }}>/{locale}/</span>
              <Input id={`slug-${locale}`} value={slug} maxLength={80} placeholder={t("translation.slugPlaceholder")} onChange={(e) => setSlug(e.target.value.toLowerCase())}
                style={{ border: 0, borderRadius: 0, fontFamily: "var(--font-mono)" }} />
            </div>
          </FormField>
          {page.kind === "guide" ? (
            <TextField label={t("translation.answer")} value={texts.answer ?? ""} onChange={(v) => set("answer", v)} max={MAX.answer} rows={3} lang={locale} required
              placeholder={t("translation.answerPlaceholder")} hint={ref(english.answer) ?? t("translation.answerHint")} error={save.error("texts.answer")} />
          ) : null}
          {page.kind !== "legal" ? (
            <TextField label={t("translation.summary")} value={texts.summary ?? ""} onChange={(v) => set("summary", v)} max={MAX.summary} rows={3} lang={locale} required
              placeholder={t("translation.summaryPlaceholder")} hint={ref(english.summary)} error={save.error("texts.summary")} />
          ) : null}
          <TextField label={page.kind === "faq" ? t("translation.intro") : t("translation.body")} value={texts.body ?? ""} onChange={(v) => set("body", v)} max={MAX.body} rows={14} lang={locale}
            required={page.kind !== "faq"} placeholder={t("translation.bodyPlaceholder")} hint={t("translation.bodyHint")} error={save.error("texts.body")} />
        </Section>

        {page.faqs.length > 0 ? (
          <Section title={t("structure.questions")}>
            <RowList>
              {page.faqs.map((f, i) => {
                const en = f.translations.en ?? {};
                const problem = save.error(`faqs.${f.id}`);
                return (
                  <RowItem key={f.id} block>
                    <span className="self-start rounded-md px-2 py-0.5" style={{ background: problem ? "var(--destructive)" : "var(--secondary)", color: problem ? "#fff" : "var(--secondary-foreground)", fontSize: 11, fontWeight: 700 }}>{t("structure.question", { number: i + 1 })}</span>
                    <TextField label={t("translation.faqQuestion")} value={faqs[f.id]?.question ?? ""} max={MAX.question} lang={locale} placeholder={en.question || t("translation.faqQuestionPlaceholder")}
                      onChange={(v) => setFaqs((x) => ({ ...x, [f.id]: { ...x[f.id]!, question: v } }))} hint={ref(en.question)} />
                    <TextField label={t("translation.faqAnswer")} value={faqs[f.id]?.answer ?? ""} max={MAX.faqAnswer} rows={4} lang={locale} placeholder={en.answer || undefined}
                      onChange={(v) => setFaqs((x) => ({ ...x, [f.id]: { ...x[f.id]!, answer: v } }))} hint={ref(en.answer)} error={problem} />
                  </RowItem>
                );
              })}
            </RowList>
          </Section>
        ) : null}

        <Section title={t("translation.seo")} description={t("translation.seoLead")}>
          <div className="grid gap-5 lg:grid-cols-2">
            <div className="flex flex-col gap-4">
              <TextField label={t("translation.seoTitle")} value={texts.seoTitle ?? ""} onChange={(v) => set("seoTitle", v)} max={MAX.seoTitle} lang={locale} placeholder={texts.title || undefined} hint={t("translation.seoTitleHint")} />
              <TextField label={t("translation.seoDescription")} value={texts.seoDescription ?? ""} onChange={(v) => set("seoDescription", v)} max={MAX.seoDescription} rows={3} lang={locale} placeholder={texts.summary || undefined} hint={t("translation.seoDescriptionHint")} />
            </div>
            <SearchPreview url={path} title={texts.seoTitle || texts.title || ""} description={texts.seoDescription || texts.answer || texts.summary || ""} />
          </div>
        </Section>
      </fieldset>
      {canEdit ? (
        <div className="sticky bottom-0 z-[4] flex flex-wrap items-center justify-end gap-3 rounded-xl border px-4 py-3 shadow-sm"
          style={{ background: "color-mix(in srgb, var(--card) 94%, transparent)", backdropFilter: "blur(6px)", borderColor: "var(--border)" }}>
          <span className="min-w-[220px] flex-1" style={{ fontSize: 12, color: "var(--muted-foreground)" }}>{t("translation.reviewHint")}</span>
          <Button type="submit" variant="ghost" size="md" disabled={save.busy}>{t("translation.saveDraft")}</Button>
          <Button size="md" disabled={save.busy} onClick={() => void submit("reviewed")}>{t("translation.saveReviewed")}</Button>
        </div>
      ) : null}
    </form>
  );
}

function PublishPanel({ page, canPublish }: { page: PageDetail; canPublish: boolean }) {
  const t = useTranslations("content");
  const save = useSave();
  const act = (action: "publish" | "unpublish" | "archive" | "restore") => save.run(`/api/content/pages/${page.id}/${action}`, {});
  const status = page.status;
  return (
    <section aria-labelledby="publish-heading" className="flex flex-col gap-4 rounded-2xl border p-5" style={{ background: "var(--card)", borderColor: "var(--border)" }}>
      <div className="flex items-center justify-between gap-2">
        <h2 id="publish-heading" style={{ margin: 0, fontSize: 15, fontWeight: 700 }}>{t("publish.title")}</h2>
        <StatusBadge status={status === "published" ? "active" : status} label={t(`status.${status}`)} />
      </div>
      {save.feedback}
      {status !== "archived" ? (
        page.check.ready ? (
          <p className="flex items-center gap-2" style={{ margin: 0, fontSize: 13, color: "var(--lw-success)", fontWeight: 600 }}><CircleCheck className="size-4" />{t("publish.ready")}</p>
        ) : (
          <ul className="flex flex-col gap-2" style={{ listStyle: "none", margin: 0, padding: 0 }}>
            {page.check.problems.map((p) => (
              <li key={p.code} className="flex items-start gap-2" style={{ fontSize: 13, lineHeight: 1.45 }}><CircleDashed className="mt-0.5 size-4 shrink-0" style={{ color: "var(--lw-warning)" }} />{p.message}</li>
            ))}
          </ul>
        )
      ) : <Hint>{t("publish.archivedHint")}</Hint>}
      {canPublish ? (
        <div className="flex flex-col gap-2">
          {status === "draft" ? <Button size="md" disabled={save.busy || !page.check.ready} onClick={() => act("publish")} style={{ justifyContent: "center" }}>{t("publish.publish")}</Button> : null}
          {status === "published" ? <Button size="md" variant="secondary" disabled={save.busy} onClick={() => act("unpublish")} style={{ justifyContent: "center" }}>{t("publish.unpublish")}</Button> : null}
          {status !== "archived" && !page.key ? <Button variant="danger" disabled={save.busy} onClick={() => act("archive")} style={{ justifyContent: "center" }}>{t("publish.archive")}</Button> : null}
          {status === "archived" ? <Button size="md" variant="secondary" disabled={save.busy} onClick={() => act("restore")} style={{ justifyContent: "center" }}>{t("publish.restore")}</Button> : null}
        </div>
      ) : null}
    </section>
  );
}
