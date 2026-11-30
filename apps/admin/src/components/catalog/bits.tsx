"use client";

import { useId, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import type { MediaImage } from "@/lib/catalog";
import { Alert } from "../form-bits";
import { sendJson, type Envelope } from "../post-json";

/** One form's save: busy state, the API's message, and its field errors. A stale save says so plainly. */
export function useSave() {
  const t = useTranslations("catalog");
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [errors, setErrors] = useState<Record<string, string[]>>({});
  const [message, setMessage] = useState<{ kind: "success" | "error"; text: string } | null>(null);

  async function run<T>(url: string, body: unknown, method = "POST"): Promise<Envelope<T> | null> {
    setBusy(true); setErrors({}); setMessage(null);
    const result = await sendJson<T>(url, body, method);
    setBusy(false);
    if (result.success) {
      setMessage({ kind: "success", text: result.message || t("saved") });
      router.refresh();
      return result;
    }
    setErrors(result.errors ?? {});
    setMessage({ kind: "error", text: result.code === "network" ? t("network") : result.code === "conflict" ? `${result.message} ${t("conflictHint")}` : result.message });
    return null;
  }

  const error = (...keys: string[]) => keys.map((k) => errors[k]?.[0]).find(Boolean);
  const feedback = message ? <Alert kind={message.kind}>{message.text}</Alert> : null;
  return { busy, errors, error, run, feedback };
}

export function ErrorText({ text }: { text?: string }) {
  return text ? <p className="lw-error">{text}</p> : null;
}

const previewOf = (image: MediaImage | undefined) =>
  image?.sources.filter((s) => s.format === "webp").sort((a, b) => Math.abs(a.width - 320) - Math.abs(b.width - 320))[0]?.url ?? null;

/** An image from the library at thumbnail size, with its placeholder colour while it loads or is still being made. */
export function Thumb({ image, size = 96 }: { image: MediaImage | { id: string; preview: string | null; alt: string | null; color: string | null } | undefined; size?: number }) {
  if (!image) return <span className="lw-thumb lw-thumb-empty" style={{ width: size, height: (size * 3) / 4 }} aria-hidden="true" />;
  const url = "sources" in image ? previewOf(image) : image.preview;
  const alt = "sources" in image ? image.alt.en ?? "" : image.alt ?? "";
  return (
    <span className="lw-thumb" style={{ width: size, height: (size * 3) / 4, backgroundColor: image.color ?? undefined }}>
      {/* eslint-disable-next-line @next/next/no-img-element -- a stored variant, already sized */}
      {url ? <img src={url} alt={alt} loading="lazy" decoding="async" /> : null}
    </span>
  );
}

interface LibraryItem { id: string; preview: string | null; alt: string | null; color: string | null; originalName: string; needsAlt: boolean }

/** Choose one image from the library: a searchable grid in a dialog. */
export function ImagePicker({ label, value, images, onChange, disabled, error }: {
  label: string; value: string | null; images: Record<string, MediaImage>; onChange: (id: string | null, picked?: LibraryItem) => void; disabled?: boolean; error?: string;
}) {
  const t = useTranslations("catalog");
  const dialog = useRef<HTMLDialogElement>(null);
  const [search, setSearch] = useState("");
  const [items, setItems] = useState<LibraryItem[] | null>(null);
  const [picked, setPicked] = useState<LibraryItem | null>(null);
  const id = useId();

  async function load(query: string) {
    const result = await sendJson<{ items: LibraryItem[] }>(`/api/media/assets?search=${encodeURIComponent(query)}`, undefined, "GET");
    setItems(result.data?.items ?? []);
  }
  function open() { dialog.current?.showModal(); if (items === null) void load(""); }
  const shown = value ? images[value] ?? (picked?.id === value ? picked : undefined) : undefined;

  return (
    <div className="lw-field">
      <span id={id} className="lw-label">{label}</span>
      <div className="lw-row-actions" aria-labelledby={id}>
        <Thumb image={shown} />
        {!disabled ? <button type="button" className="lw-button lw-button-quiet lw-button-small" onClick={open}>{value ? t("image.change") : t("image.choose")}</button> : null}
        {!disabled && value ? <button type="button" className="lw-button lw-button-quiet lw-button-small" onClick={() => onChange(null)}>{t("image.remove")}</button> : null}
        {shown && "hasAlt" in shown && !shown.hasAlt ? <span className="lw-badge lw-badge-invited">{t("image.needsAlt")}</span> : null}
      </div>
      <ErrorText text={error} />
      <dialog ref={dialog} className="lw-dialog" aria-label={t("image.library")}>
        <form method="dialog" className="lw-stack">
          <div className="lw-row-actions">
            <label className="lw-visually-hidden" htmlFor={`${id}-search`}>{t("image.search")}</label>
            <input id={`${id}-search`} type="search" value={search} placeholder={t("image.search")} onChange={(e) => setSearch(e.target.value)}
              onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); void load(search); } }} />
            <button type="button" className="lw-button lw-button-small" onClick={() => load(search)}>{t("image.find")}</button>
            <button type="submit" className="lw-button lw-button-quiet lw-button-small">{t("close")}</button>
          </div>
          {items === null ? <p className="lw-hint">{t("loading")}</p> : items.length === 0 ? <p className="lw-hint">{t("image.none")}</p> : null}
          <ul className="lw-pick-grid">
            {(items ?? []).map((item) => (
              <li key={item.id}>
                <button type="button" className="lw-pick" aria-pressed={item.id === value}
                  onClick={() => { setPicked(item); onChange(item.id, item); dialog.current?.close(); }}>
                  <Thumb image={item} size={120} />
                  <span className="lw-media-name">{item.alt ?? item.originalName}</span>
                  {item.needsAlt ? <span className="lw-badge lw-badge-invited">{t("image.needsAlt")}</span> : null}
                </button>
              </li>
            ))}
          </ul>
        </form>
      </dialog>
    </div>
  );
}

/** Several images in order: add from the library, move, remove. */
export function GalleryPicker({ label, value, images, onChange, disabled, error }: {
  label: string; value: string[]; images: Record<string, MediaImage>; onChange: (ids: string[]) => void; disabled?: boolean; error?: string;
}) {
  const t = useTranslations("catalog");
  const [known, setKnown] = useState<Record<string, LibraryItem>>({});
  const move = (i: number, by: number) => { const next = [...value]; [next[i], next[i + by]] = [next[i + by], next[i]]; onChange(next); };
  return (
    <fieldset className="lw-fieldset lw-fieldset-stack" disabled={disabled}>
      <legend>{label}</legend>
      <ul className="lw-gallery">
        {value.map((imageId, i) => (
          <li key={imageId}>
            <Thumb image={images[imageId] ?? known[imageId]} />
            <span className="lw-row-actions">
              <button type="button" className="lw-button lw-button-quiet lw-button-small" disabled={i === 0} onClick={() => move(i, -1)} aria-label={t("moveUp")}>↑</button>
              <button type="button" className="lw-button lw-button-quiet lw-button-small" disabled={i === value.length - 1} onClick={() => move(i, 1)} aria-label={t("moveDown")}>↓</button>
              <button type="button" className="lw-button lw-button-quiet lw-button-small" onClick={() => onChange(value.filter((x) => x !== imageId))}>{t("image.remove")}</button>
            </span>
          </li>
        ))}
      </ul>
      {!disabled ? (
        <ImagePicker label={t("image.addToGallery")} value={null} images={images}
          onChange={(id, item) => { if (id && !value.includes(id)) { onChange([...value, id]); if (item) setKnown((k) => ({ ...k, [id]: item })); } }} />
      ) : null}
      <ErrorText text={error} />
    </fieldset>
  );
}

/** A list of short texts, one per line (highlights, inclusions, exclusions). */
export function LinesField({ label, value, onChange, hint, error, lang, disabled }: {
  label: string; value: string[]; onChange: (lines: string[]) => void; hint?: string; error?: string; lang?: string; disabled?: boolean;
}) {
  const id = useId();
  const [text, setText] = useState(value.join("\n"));
  return (
    <div className="lw-field">
      <label htmlFor={id}>{label}</label>
      {hint ? <p className="lw-hint">{hint}</p> : null}
      <textarea id={id} rows={Math.min(10, Math.max(3, value.length + 1))} value={text} lang={lang} disabled={disabled}
        onChange={(e) => setText(e.target.value)} onBlur={() => onChange(text.split("\n").map((l) => l.trim()).filter(Boolean))}
        aria-invalid={error ? true : undefined} />
      <ErrorText text={error} />
    </div>
  );
}

/** A text box with a live character count against the API's limit. */
export function TextField({ label, value, onChange, max, rows, hint, error, lang, disabled, required }: {
  label: string; value: string; onChange: (value: string) => void; max: number; rows?: number; hint?: string; error?: string; lang?: string; disabled?: boolean; required?: boolean;
}) {
  const id = useId();
  const over = value.length > max;
  return (
    <div className="lw-field">
      <label htmlFor={id}>{label}{required ? " *" : ""}</label>
      {hint ? <p className="lw-hint">{hint}</p> : null}
      {rows ? (
        <textarea id={id} rows={rows} value={value} onChange={(e) => onChange(e.target.value)} lang={lang} disabled={disabled}
          aria-invalid={error || over ? true : undefined} aria-describedby={`${id}-count`} />
      ) : (
        <input id={id} value={value} onChange={(e) => onChange(e.target.value)} lang={lang} disabled={disabled}
          aria-invalid={error || over ? true : undefined} aria-describedby={`${id}-count`} />
      )}
      <p id={`${id}-count`} className={over ? "lw-error" : "lw-hint"}>{value.length.toLocaleString()} / {max.toLocaleString()}</p>
      <ErrorText text={error} />
    </div>
  );
}
