"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import type { LocaleState, RecordType, Texts, Translations } from "@/lib/catalog";
import { sendJson } from "../post-json";
import { ErrorText, LinesField, TextField, useSave } from "./bits";

/** The API's limits (docs/modules/catalog/data-model.md#translations-column). */
const MAX = { heading: 120, summary: 300, body: 20_000, meetingPoint: 300, seoTitle: 70, seoDescription: 170, dayTitle: 120, dayText: 2_000, question: 200, answer: 2_000 };

export interface Child { id: string; label: string; translations: Translations }

const clip = (text: string, max: number) => (text.length > max ? `${text.slice(0, max - 1).trimEnd()}…` : text);

/** How the page may look in search results, from what is typed now. */
function SearchPreview({ url, title, description }: { url: string; title: string; description: string }) {
  const t = useTranslations("catalog");
  return (
    <figure className="lw-serp" aria-label={t("translation.preview")}>
      <figcaption className="lw-hint">{t("translation.preview")}</figcaption>
      <p className="lw-serp-url">{url}</p>
      <p className="lw-serp-title">{clip(title || t("translation.noTitle"), 60)}</p>
      <p className="lw-serp-text">{clip(description || t("translation.noDescription"), 160)}</p>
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
    <form className="lw-stack" onSubmit={(e) => { e.preventDefault(); void submit("draft"); }} noValidate lang={locale}>
      {save.feedback}
      <p className="lw-hint">{t(`translation.status.${state.status}`)}</p>
      <fieldset className="lw-fieldset lw-fieldset-stack" disabled={!canEdit}>
        <legend>{localeName}</legend>
        <TextField label={t(`translation.${headingKey}`)} value={texts[headingKey] ?? ""} onChange={(v) => set(headingKey, v)} max={MAX.heading} lang={locale}
          hint={ref(english[headingKey])} error={save.error(`texts.${headingKey}`)} required />
        <div className="lw-field">
          <label htmlFor={`slug-${locale}`}>{t("translation.slug")} *</label>
          <div className="lw-row-actions">
            <input id={`slug-${locale}`} value={slug} maxLength={80} onChange={(e) => setSlug(e.target.value.toLowerCase())} aria-invalid={save.error("slug") ? true : undefined} />
            {canEdit ? <button type="button" className="lw-button lw-button-quiet lw-button-small" onClick={suggest}>{t("translation.suggest")}</button> : null}
          </div>
          {state.formerSlugs.length > 0 ? <p className="lw-hint">{t("translation.former", { slugs: state.formerSlugs.join(", ") })}</p> : null}
          <ErrorText text={save.error("slug")} />
        </div>
        <TextField label={t("translation.summary")} value={texts.summary ?? ""} onChange={(v) => set("summary", v)} max={MAX.summary} rows={3} lang={locale}
          hint={ref(english.summary)} error={save.error("texts.summary")} required />
        <TextField label={t("translation.body")} value={texts.body ?? ""} onChange={(v) => set("body", v)} max={MAX.body} rows={12} lang={locale}
          hint={t("translation.bodyHint")} error={save.error("texts.body")} />
        <LinesField label={t("translation.highlights")} value={texts.highlights ?? []} onChange={(v) => set("highlights", v)} lang={locale} hint={t("translation.linesHint")} error={save.error("texts.highlights")} />
        {isTour ? (
          <>
            <LinesField label={t("translation.includes")} value={texts.includes ?? []} onChange={(v) => set("includes", v)} lang={locale} error={save.error("texts.includes")} />
            <LinesField label={t("translation.excludes")} value={texts.excludes ?? []} onChange={(v) => set("excludes", v)} lang={locale} error={save.error("texts.excludes")} />
            <TextField label={t("translation.meetingPoint")} value={texts.meetingPoint ?? ""} onChange={(v) => set("meetingPoint", v)} max={MAX.meetingPoint} lang={locale} hint={ref(english.meetingPoint)} />
          </>
        ) : null}
      </fieldset>

      {[{ list: days, kind: "day" as const }, { list: faqs, kind: "faq" as const }, { list: attractions, kind: "attraction" as const }]
        .filter((g) => g.list.length > 0).map(({ list, kind }) => (
          <fieldset key={kind} className="lw-fieldset lw-fieldset-stack" disabled={!canEdit}>
            <legend>{t(`translation.${kind}s`)}</legend>
            {list.map((c) => {
              const en = c.translations.en ?? {};
              const [a, b] = kind === "day" ? (["title", "description"] as const) : kind === "faq" ? (["question", "answer"] as const) : (["name", "description"] as const);
              const [maxA, maxB] = kind === "faq" ? [MAX.question, MAX.answer] : [MAX.dayTitle, MAX.dayText];
              return (
                <div key={c.id} className="lw-card lw-stack">
                  <strong>{c.label}</strong>
                  <TextField label={t(`translation.${a}`)} value={children[c.id]?.[a] ?? ""} onChange={(v) => setChild(c.id, a, v)} max={maxA} lang={locale} hint={ref(en[a])} />
                  <TextField label={t(`translation.${b}`)} value={children[c.id]?.[b] ?? ""} onChange={(v) => setChild(c.id, b, v)} max={maxB} rows={4} lang={locale} hint={ref(en[b])} />
                  <ErrorText text={save.error(`${kind}s.${c.id}`)} />
                </div>
              );
            })}
          </fieldset>
        ))}

      <fieldset className="lw-fieldset lw-fieldset-stack" disabled={!canEdit}>
        <legend>{t("translation.seo")}</legend>
        <TextField label={t("translation.seoTitle")} value={texts.seoTitle ?? ""} onChange={(v) => set("seoTitle", v)} max={MAX.seoTitle} lang={locale}
          hint={t("translation.seoTitleHint")} error={save.error("texts.seoTitle")} />
        <TextField label={t("translation.seoDescription")} value={texts.seoDescription ?? ""} onChange={(v) => set("seoDescription", v)} max={MAX.seoDescription} rows={3} lang={locale}
          hint={t("translation.seoDescriptionHint")} error={save.error("texts.seoDescription")} />
        <SearchPreview url={path} title={texts.seoTitle || (texts[headingKey] ?? "")} description={texts.seoDescription || (texts.summary ?? "")} />
      </fieldset>

      {canEdit ? (
        <div className="lw-sticky-actions">
          <button type="submit" className="lw-button lw-button-quiet" disabled={save.busy}>{t("translation.saveDraft")}</button>
          <button type="button" className="lw-button" disabled={save.busy} onClick={() => submit("reviewed")}>{t("translation.saveReviewed")}</button>
          <p className="lw-hint">{t("translation.reviewHint")}</p>
        </div>
      ) : null}
    </form>
  );
}
