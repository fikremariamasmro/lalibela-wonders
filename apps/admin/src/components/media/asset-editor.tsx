"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { Alert } from "../form-bits";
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
    <div className="lw-stack">
      {message ? <Alert kind={message.kind}>{message.text}</Alert> : null}
      <form className="lw-stack lw-card" onSubmit={save} noValidate>
        <h2>{t("describe")}</h2>
        <p className="lw-hint">{t("altHelp")}</p>
        {locales.map((l) => {
          const error = errors[`texts.${l.code}.alt`]?.[0] ?? errors[`texts.${l.code}`]?.[0];
          return (
            <fieldset key={l.code} className="lw-fieldset lw-fieldset-stack" disabled={!canManage}>
              <legend>{l.name}{l.code === "en" ? ` (${t("required")})` : ""}</legend>
              <div className="lw-field">
                <label htmlFor={`alt-${l.code}`}>{t("alt")}</label>
                <textarea id={`alt-${l.code}`} rows={2} maxLength={MAX_ALT} value={texts[l.code].alt} onChange={(e) => set(l.code, "alt", e.target.value)}
                  aria-invalid={error ? true : undefined} aria-describedby={`alt-${l.code}-count`} lang={l.code} />
                <p id={`alt-${l.code}-count`} className="lw-hint">{t("count", { used: texts[l.code].alt.length, max: MAX_ALT })}</p>
                {error ? <p className="lw-error">{error}</p> : null}
              </div>
              <div className="lw-field">
                <label htmlFor={`caption-${l.code}`}>{t("caption")}</label>
                <textarea id={`caption-${l.code}`} rows={2} maxLength={MAX_CAPTION} value={texts[l.code].caption} onChange={(e) => set(l.code, "caption", e.target.value)} lang={l.code} />
              </div>
            </fieldset>
          );
        })}
        <div className="lw-field">
          <label htmlFor="credit">{t("credit")}</label>
          <input id="credit" value={credit} maxLength={200} onChange={(e) => setCredit(e.target.value)} disabled={!canManage} />
        </div>
        <div className="lw-field">
          <label htmlFor="tags">{t("tags")}</label>
          <input id="tags" value={tags} onChange={(e) => setTags(e.target.value)} disabled={!canManage} aria-describedby="tags-hint" aria-invalid={errors.tags ? true : undefined} />
          <p id="tags-hint" className="lw-hint">{t("tagsHint")}</p>
          {errors.tags?.[0] ? <p className="lw-error">{errors.tags[0]}</p> : null}
        </div>
        {canManage ? <button type="submit" className="lw-button" disabled={busy}>{busy ? t("saving") : t("save")}</button> : null}
      </form>
      {canManage ? (
        <div className="lw-row-actions">
          {asset.status !== "processing" ? <button type="button" className="lw-button lw-button-quiet lw-button-small" disabled={busy} onClick={() => act("reprocess")}>{t("reprocess")}</button> : null}
          {asset.archived
            ? <button type="button" className="lw-button lw-button-quiet lw-button-small" disabled={busy} onClick={() => act("restore")}>{t("restore")}</button>
            : <button type="button" className="lw-button lw-button-danger lw-button-small" disabled={busy} onClick={() => act("archive")}>{t("archive")}</button>}
        </div>
      ) : null}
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
