"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Sparkles } from "lucide-react";
import { Button, FormField, StatusBadge } from "@lalibela/ui";
import type { LocaleState, RecordType, Texts, Translations } from "@/lib/catalog";
import { RowItem, RowList, Section } from "../kit";
import { sendJson } from "../post-json";
import { LinesField, TextField, useSave } from "./bits";

/** The API's limits (docs/modules/catalog/data-model.md#translations-column). */
const MAX = { heading: 120, summary: 300, body: 20_000, meetingPoint: 300, seoTitle: 70, seoDescription: 170, dayTitle: 120, dayText: 2_000, question: 200, answer: 2_000 };

export interface Child { id: string; label: string; translations: Translations }

const clip = (text: string, max: number) => (text.length > max ? `${text.slice(0, max - 1).trimEnd()}…` : text);

/** How the page may look in search results, from what is typed now. */
export function SearchPreview({ url, title, description }: { url: string; title: string; description: string }) {
  const t = useTranslations("catalog");
  return (
    <figure aria-label={t("translation.preview")} className="m-0 flex flex-col gap-1 rounded-xl border p-4" style={{ background: "#fff", borderColor: "var(--border)", fontFamily: "Arial, sans-serif", maxWidth: 640 }}>
      <figcaption style={{ fontSize: 11, fontWeight: 600, letterSpacing: "0.06em", textTransform: "uppercase", color: "var(--muted-foreground)", fontFamily: "var(--font-sans)", marginBottom: 4 }}>{t("translation.preview")}</figcaption>
      <p style={{ margin: 0, fontSize: 12, color: "#4d5156", wordBreak: "break-all" }}>{url}</p>
      <p style={{ margin: 0, fontSize: 19, color: "#1a0dab", lineHeight: 1.3 }}>{clip(title || t("translation.noTitle"), 60)}</p>
      <p style={{ margin: 0, fontSize: 13.5, color: "#4d5156", lineHeight: 1.5 }}>{clip(description || t("translation.noDescription"), 160)}</p>
    </figure>
  );
}

/** One language of a record: its texts, address, every day and question (tours) or attraction (destinations), and its review status. */
export function TranslationForm({ type, id, version, locale, localeName, state, translations, days, faqs, attractions, siteUrl, canEdit }: {
  type: RecordType; id: string; version: string; locale: string; localeName: string; state: LocaleState; translations: Translations;
  days: Child[]; faqs: Child[]; attractions: Child[]; siteUrl: string; canEdit: boolean;
}) {
  const t = useTranslations("catalog");
  const save = useSave();
  const english = translations.en ?? {};
  const own = translations[locale] ?? {};
  const isTour = type === "tour";
  const [texts, setTexts] = useState<Texts>(() => ({ ...own }));
  const [slug, setSlug] = useState(state.slug ?? "");
  const [children, setChildren] = useState<Record<string, Texts>>(() =>
    Object.fromEntries([...days, ...faqs, ...attractions].map((c) => [c.id, { ...(c.translations[locale] ?? {}) }])));
  const set = (k: keyof Texts, v: string | string[]) => setTexts((x) => ({ ...x, [k]: v }));
  const setChild = (childId: string, k: keyof Texts, v: string) => setChildren((all) => ({ ...all, [childId]: { ...all[childId], [k]: v } }));
  const ref = (value: string | undefined) => (locale !== "en" && value ? t("translation.english", { text: clip(value, 200) }) : undefined);
  const headingKey = isTour ? "title" : "name";

  async function suggest() {
    const text = (isTour ? texts.title : texts.name) ?? "";
    if (!text.trim()) return;
    const result = await sendJson<{ slug: string }>(`/api/catalog/slugs/suggest?${new URLSearchParams({ type, locale, text, id })}`, undefined, "GET");
    if (result.data) setSlug(result.data.slug);
  }

  async function submit(status: "draft" | "reviewed") {
    const kids = (list: Child[], fields: (keyof Texts)[]) =>
      list.map((c) => ({ id: c.id, texts: Object.fromEntries(fields.map((f) => [f, children[c.id]?.[f] ?? ""])) }));
    await save.run(`/api/catalog/${type}s/${id}/translations/${locale}`, {
      version, status, slug: slug || null,
      texts: {
        title: texts.title, name: texts.name, summary: texts.summary, body: texts.body, highlights: texts.highlights, includes: texts.includes,
        excludes: texts.excludes, meetingPoint: texts.meetingPoint, seoTitle: texts.seoTitle, seoDescription: texts.seoDescription,
      },
      days: kids(days, ["title", "description"]),
      faqs: kids(faqs, ["question", "answer"]),
      attractions: kids(attractions, ["name", "description"]),
    }, "PUT");
  }

  const path = `${siteUrl.replace(/\/$/, "")}/${locale}/${type}s/${slug || "…"}`;
  return (
    <form className="flex flex-col gap-5" onSubmit={(e) => { e.preventDefault(); void submit("draft"); }} noValidate lang={locale}>
      {save.feedback}
      <div className="flex flex-wrap items-center gap-2" style={{ fontSize: 13, color: "var(--muted-foreground)" }}>
        <StatusBadge status={state.status} label={t(`locale.${state.status}`)} />
        <span>{t(`translation.status.${state.status}`)}</span>
      </div>
      <fieldset disabled={!canEdit} className="flex flex-col gap-5" style={{ border: 0, margin: 0, padding: 0, minWidth: 0 }}>
      <Section title={t("translation.page", { language: localeName })} description={locale !== "en" ? t("translation.englishBeside") : undefined}>
        <TextField label={t(`translation.${headingKey}`)} value={texts[headingKey] ?? ""} onChange={(v) => set(headingKey, v)} max={MAX.heading} lang={locale} placeholder={english[headingKey] || t(`placeholder.${headingKey}`)}
          hint={ref(english[headingKey])} error={save.error(`texts.${headingKey}`)} required />
        <FormField label={`${t("translation.slug")} *`} htmlFor={`slug-${locale}`} error={save.error("slug")}
          hint={state.formerSlugs.length > 0 ? t("translation.former", { slugs: state.formerSlugs.join(", ") }) : t("translation.slugHint")}>
          <div className="flex gap-2">
            <div className="flex flex-1 items-stretch overflow-hidden rounded-lg border" style={{ borderColor: save.error("slug") ? "var(--destructive)" : "var(--border)", background: "var(--card)" }}>
              <span className="hidden items-center px-3 sm:flex" style={{ fontSize: 12, color: "var(--muted-foreground)", background: "var(--muted)", borderRight: "1px solid var(--border)" }}>/{locale}/{type}s/</span>
              <input id={`slug-${locale}`} value={slug} maxLength={80} onChange={(e) => setSlug(e.target.value.toLowerCase())}
                placeholder={t("placeholder.slug")} className="mono min-w-0 flex-1 px-3 py-2 outline-none" style={{ fontSize: 13, background: "transparent" }} aria-invalid={save.error("slug") ? true : undefined} />
            </div>
            {canEdit ? <Button variant="secondary" icon={<Sparkles className="size-3.5" />} onClick={suggest}>{t("translation.suggest")}</Button> : null}
          </div>
        </FormField>
        <TextField label={t("translation.summary")} value={texts.summary ?? ""} onChange={(v) => set("summary", v)} max={MAX.summary} rows={3} lang={locale} placeholder={t("placeholder.summary")}
          hint={ref(english.summary)} error={save.error("texts.summary")} required />
        <TextField label={t("translation.body")} value={texts.body ?? ""} onChange={(v) => set("body", v)} max={MAX.body} rows={12} lang={locale} placeholder={t("placeholder.body")}
          hint={t("translation.bodyHint")} error={save.error("texts.body")} />
        <LinesField label={t("translation.highlights")} value={texts.highlights ?? []} onChange={(v) => set("highlights", v)} lang={locale} hint={t("translation.linesHint")} error={save.error("texts.highlights")} />
        {isTour ? (
          <>
            <LinesField label={t("translation.includes")} value={texts.includes ?? []} onChange={(v) => set("includes", v)} lang={locale} hint={t("translation.linesHint")} error={save.error("texts.includes")} />
            <LinesField label={t("translation.excludes")} value={texts.excludes ?? []} onChange={(v) => set("excludes", v)} lang={locale} hint={t("translation.linesHint")} error={save.error("texts.excludes")} />
            <TextField label={t("translation.meetingPoint")} value={texts.meetingPoint ?? ""} onChange={(v) => set("meetingPoint", v)} max={MAX.meetingPoint} lang={locale} placeholder={t("placeholder.meetingPoint")} hint={ref(english.meetingPoint)} />
          </>
        ) : null}
      </Section>

      {[{ list: days, kind: "day" as const }, { list: faqs, kind: "faq" as const }, { list: attractions, kind: "attraction" as const }]
        .filter((g) => g.list.length > 0).map(({ list, kind }) => (
          <Section key={kind} title={t(`translation.${kind}s`)}>
            <RowList>
              {list.map((c) => {
                const en = c.translations.en ?? {};
                const [a, b] = kind === "day" ? (["title", "description"] as const) : kind === "faq" ? (["question", "answer"] as const) : (["name", "description"] as const);
                const [maxA, maxB] = kind === "faq" ? [MAX.question, MAX.answer] : [MAX.dayTitle, MAX.dayText];
                const problem = save.error(`${kind}s.${c.id}`);
                return (
                  <RowItem key={c.id} block>
                    <span className="self-start rounded-md px-2 py-0.5" style={{ background: problem ? "var(--destructive)" : "var(--secondary)", color: problem ? "#fff" : "var(--secondary-foreground)", fontSize: 11, fontWeight: 700 }}>{c.label}</span>
                    <TextField label={t(`translation.${a}`)} value={children[c.id]?.[a] ?? ""} onChange={(v) => setChild(c.id, a, v)} max={maxA} lang={locale} placeholder={en[a] || undefined} hint={ref(en[a])} />
                    <TextField label={t(`translation.${b}`)} value={children[c.id]?.[b] ?? ""} onChange={(v) => setChild(c.id, b, v)} max={maxB} rows={4} lang={locale} placeholder={en[b] || undefined} hint={ref(en[b])} error={problem} />
                  </RowItem>
                );
              })}
            </RowList>
          </Section>
        ))}

      <Section title={t("translation.seo")} description={t("translation.seoLead")}>
        <div className="grid gap-5 lg:grid-cols-2">
          <div className="flex flex-col gap-4">
            <TextField label={t("translation.seoTitle")} value={texts.seoTitle ?? ""} onChange={(v) => set("seoTitle", v)} max={MAX.seoTitle} lang={locale} placeholder={texts[headingKey] || undefined}
              hint={t("translation.seoTitleHint")} error={save.error("texts.seoTitle")} />
            <TextField label={t("translation.seoDescription")} value={texts.seoDescription ?? ""} onChange={(v) => set("seoDescription", v)} max={MAX.seoDescription} rows={3} lang={locale} placeholder={texts.summary || undefined}
              hint={t("translation.seoDescriptionHint")} error={save.error("texts.seoDescription")} />
          </div>
          <SearchPreview url={path} title={texts.seoTitle || (texts[headingKey] ?? "")} description={texts.seoDescription || (texts.summary ?? "")} />
        </div>
      </Section>
      </fieldset>

      {canEdit ? (
        <div className="sticky bottom-0 z-[4] flex flex-wrap items-center justify-end gap-3 rounded-xl border px-4 py-3 shadow-sm"
          style={{ background: "color-mix(in srgb, var(--card) 94%, transparent)", backdropFilter: "blur(6px)", borderColor: "var(--border)" }}>
          <span className="min-w-[220px] flex-1" style={{ fontSize: 12, color: "var(--muted-foreground)" }}>{t("translation.reviewHint")}</span>
          <Button type="submit" variant="ghost" size="md" disabled={save.busy}>{t("translation.saveDraft")}</Button>
          <Button size="md" disabled={save.busy} onClick={() => submit("reviewed")}>{t("translation.saveReviewed")}</Button>
        </div>
      ) : null}
    </form>
  );
}
