"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { Button, FormField, Input } from "@lalibela/ui";
import { Alert } from "../form-bits";
import { Section, TextAreaField } from "../kit";
import { sendJson } from "../post-json";

export interface EditableAsset {
  id: string; version: string; credit: string | null; tags: string[]; archived: boolean; status: string;
  texts: { locale: string; alt: string | null; caption: string | null }[];
}

const MAX_ALT = 250;
const MAX_CAPTION = 500;

/** Alt text and caption in each language, credit and tags, plus archive, restore and reprocess. */
export function AssetEditor({ asset, locales, canManage }: { asset: EditableAsset; locales: { code: string; name: string }[]; canManage: boolean }) {
  const t = useTranslations("media");
  const router = useRouter();
  const initial = Object.fromEntries(locales.map((l) => {
    const row = asset.texts.find((x) => x.locale === l.code);
    return [l.code, { alt: row?.alt ?? "", caption: row?.caption ?? "" }];
  }));
  const [texts, setTexts] = useState<Record<string, { alt: string; caption: string }>>(initial);
  const [credit, setCredit] = useState(asset.credit ?? "");
  const [tags, setTags] = useState(asset.tags.join(", "));
  const [errors, setErrors] = useState<Record<string, string[]>>({});
  const [message, setMessage] = useState<{ kind: "success" | "error"; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setErrors({}); setMessage(null);
    const result = await sendJson(`/api/media/assets/${asset.id}`, {
      version: asset.version,
      credit,
      tags: tags.split(",").map((x) => x.trim()).filter(Boolean),
      texts: locales.map((l) => ({ locale: l.code, alt: texts[l.code].alt, caption: texts[l.code].caption })),
    }, "PUT");
    setBusy(false);
    if (result.success) { setMessage({ kind: "success", text: t("saved") }); router.refresh(); }
    else { setErrors(result.errors ?? {}); setMessage({ kind: "error", text: result.code === "conflict" ? t("conflict") : result.message }); }
  }

  async function act(action: "archive" | "restore" | "reprocess") {
    setBusy(true); setMessage(null);
    const result = await sendJson(`/api/media/assets/${asset.id}/${action}`, {});
    setBusy(false);
    setMessage({ kind: result.success ? "success" : "error", text: result.message });
    if (result.success) router.refresh();
  }

  const set = (locale: string, field: "alt" | "caption", value: string) => setTexts((all) => ({ ...all, [locale]: { ...all[locale], [field]: value } }));

  return (
    <div className="flex flex-col gap-5">
      {message ? <Alert kind={message.kind}>{message.text}</Alert> : null}
      <form className="flex flex-col gap-5" onSubmit={save} noValidate>
        <Section title={t("describe")} description={t("altHelp")}>
          <fieldset disabled={!canManage} className="grid gap-4 lg:grid-cols-3" style={{ border: 0, margin: 0, padding: 0, minWidth: 0 }}>
            {locales.map((l) => {
              const error = errors[`texts.${l.code}.alt`]?.[0] ?? errors[`texts.${l.code}`]?.[0];
              return (
                <div key={l.code} className="flex flex-col gap-3 rounded-xl border p-4" style={{ borderColor: "var(--border)" }}>
                  <span style={{ fontSize: 13, fontWeight: 700 }}>{l.name}{l.code === "en" ? <span style={{ color: "var(--destructive)" }}> *</span> : null}</span>
                  <TextAreaField label={t("alt")} rows={3} placeholder={t("altPlaceholder")} lang={l.code} value={texts[l.code].alt} onChange={(v) => set(l.code, "alt", v.slice(0, MAX_ALT))}
                    error={error} hint={t("count", { used: texts[l.code].alt.length, max: MAX_ALT })} />
                  <TextAreaField label={t("caption")} rows={2} placeholder={t("captionPlaceholder")} lang={l.code} value={texts[l.code].caption} onChange={(v) => set(l.code, "caption", v.slice(0, MAX_CAPTION))} />
                </div>
              );
            })}
          </fieldset>
        </Section>
        <Section title={t("details")}>
          <fieldset disabled={!canManage} className="grid gap-4 sm:grid-cols-2" style={{ border: 0, margin: 0, padding: 0, minWidth: 0 }}>
            <FormField label={t("credit")} htmlFor="credit"><Input id="credit" value={credit} maxLength={200} placeholder={t("creditPlaceholder")} onChange={(e) => setCredit(e.target.value)} /></FormField>
            <FormField label={t("tags")} htmlFor="tags" hint={t("tagsHint")} error={errors.tags?.[0]}><Input id="tags" value={tags} placeholder="lalibela, timket, rock-churches" onChange={(e) => setTags(e.target.value)} invalid={Boolean(errors.tags)} /></FormField>
          </fieldset>
        </Section>
        {canManage ? (
          <div className="flex flex-wrap items-center justify-end gap-2">
            {asset.status !== "processing" ? <Button variant="ghost" disabled={busy} onClick={() => act("reprocess")}>{t("reprocess")}</Button> : null}
            {asset.archived
              ? <Button variant="secondary" disabled={busy} onClick={() => act("restore")}>{t("restore")}</Button>
              : <Button variant="danger" disabled={busy} onClick={() => act("archive")}>{t("archive")}</Button>}
            <Button type="submit" size="md" disabled={busy}>{busy ? t("saving") : t("save")}</Button>
          </div>
        ) : null}
      </form>
    </div>
  );
}

/** While an image's sizes are being made, look again every few seconds (for up to two minutes). */
export function RefreshWhileProcessing({ processing }: { processing: boolean }) {
  const router = useRouter();
  const [started] = useState(() => Date.now());
  useEffect(() => {
    if (!processing) return;
    const timer = window.setTimeout(() => { if (Date.now() - started < 120_000) router.refresh(); }, 3000);
    return () => window.clearTimeout(timer);
  });
  return null;
}
