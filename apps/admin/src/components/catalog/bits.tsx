"use client";

import { useEffect, useId, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { ArrowDown, ArrowUp, ImagePlus, Search, X } from "lucide-react";
import { Button, Dialog, DialogContent, DialogHeader, DialogTitle, FormField, Input } from "@lalibela/ui";
import type { MediaImage } from "@/lib/catalog";
import { Alert } from "../form-bits";
import { ErrorText as KitErrorText, IconButton } from "../kit";
import { sendJson, type Envelope } from "../post-json";

/** One form's save: busy state, field errors, a toast on success and an alert on the form when it fails. */
export function useSave() {
  const t = useTranslations("catalog");
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [errors, setErrors] = useState<Record<string, string[]>>({});
  const [failure, setFailure] = useState<string | null>(null);

  async function run<T>(url: string, body: unknown, method = "POST"): Promise<Envelope<T> | null> {
    setBusy(true); setErrors({}); setFailure(null);
    const result = await sendJson<T>(url, body, method);
    setBusy(false);
    if (result.success) {
      toast.success(result.message || t("saved"));
      router.refresh();
      return result;
    }
    setErrors(result.errors ?? {});
    const text = result.code === "network" ? t("network") : result.code === "conflict" ? `${result.message} ${t("conflictHint")}` : result.message;
    setFailure(text);
    toast.error(text);
    return null;
  }

  const error = (...keys: string[]) => keys.map((k) => errors[k]?.[0]).find(Boolean);
  const feedback = failure ? <Alert kind="error">{failure}</Alert> : null;
  return { busy, errors, error, run, feedback };
}

export const ErrorText = KitErrorText;

const previewOf = (image: MediaImage | undefined) =>
  image?.sources.filter((s) => s.format === "webp").sort((a, b) => Math.abs(a.width - 320) - Math.abs(b.width - 320))[0]?.url ?? null;

type ThumbSource = MediaImage | { id: string; preview: string | null; alt: string | null; color: string | null };

/** An image from the library at thumbnail size, on its placeholder colour while it loads or is still being made. */
export function Thumb({ image, size = 96 }: { image: ThumbSource | undefined; size?: number }) {
  const h = Math.round((size * 3) / 4);
  if (!image) return <span aria-hidden className="flex items-center justify-center rounded-lg border border-dashed" style={{ width: size, height: h, borderColor: "var(--border)", color: "var(--muted-foreground)" }}><ImagePlus className="size-5 opacity-50" /></span>;
  const url = "sources" in image ? previewOf(image) : image.preview;
  const alt = "sources" in image ? image.alt.en ?? "" : image.alt ?? "";
  return (
    <span className="block overflow-hidden rounded-lg" style={{ width: size, height: h, background: image.color ?? "var(--muted)", flex: "none" }}>
      {/* eslint-disable-next-line @next/next/no-img-element -- a stored variant, already sized */}
      {url ? <img src={url} alt={alt} loading="lazy" decoding="async" className="size-full object-cover" /> : null}
    </span>
  );
}

interface LibraryItem { id: string; preview: string | null; alt: string | null; color: string | null; originalName: string; needsAlt: boolean }

function Library({ open, onOpenChange, value, onPick, scope = "travel" }: { open: boolean; onOpenChange: (open: boolean) => void; value: string | null; onPick: (item: LibraryItem) => void; scope?: string }) {
  const t = useTranslations("catalog");
  const id = useId();
  const [search, setSearch] = useState("");
  const [items, setItems] = useState<LibraryItem[] | null>(null);
  async function load(query: string) {
    const result = await sendJson<{ items: LibraryItem[] }>(`/api/media/assets?scope=${scope}&search=${encodeURIComponent(query)}`, undefined, "GET");
    setItems(result.data?.items ?? []);
  }
  // The parent opens the dialog (onOpenChange only fires for the dialog's own changes), so load when it opens.
  const loaded = useRef(false);
  useEffect(() => {
    if (!open || loaded.current) return;
    loaded.current = true;
    const query = `/api/media/assets?scope=${scope}&search=`;
    void sendJson<{ items: LibraryItem[] }>(query, undefined, "GET").then((result) => setItems(result.data?.items ?? []));
  }, [open, scope]);
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl sm:max-w-3xl">
        <DialogHeader><DialogTitle>{t("image.library")}</DialogTitle></DialogHeader>
        <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); void load(search); }}>
          <label className="sr-only" htmlFor={`${id}-search`}>{t("image.search")}</label>
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2" style={{ color: "var(--muted-foreground)" }} />
            <Input id={`${id}-search`} type="search" value={search} placeholder={t("image.search")} onChange={(e) => setSearch(e.target.value)} style={{ paddingLeft: 34 }} />
          </div>
          <Button type="submit" variant="secondary">{t("image.find")}</Button>
        </form>
        <div className="max-h-[60vh] overflow-y-auto">
          {items === null ? <p style={{ fontSize: 13, color: "var(--muted-foreground)" }}>{t("loading")}</p> : null}
          {items?.length === 0 ? <p style={{ fontSize: 13, color: "var(--muted-foreground)" }}>{t("image.none")}</p> : null}
          <ul className="grid gap-3" style={{ gridTemplateColumns: "repeat(auto-fill, minmax(140px, 1fr))", listStyle: "none", margin: 0, padding: 0 }}>
            {(items ?? []).map((item) => (
              <li key={item.id}>
                <button type="button" aria-pressed={item.id === value} onClick={() => { onPick(item); onOpenChange(false); }}
                  className="flex w-full flex-col gap-1.5 rounded-xl border-2 p-1.5 text-left transition-colors hover:border-[var(--primary)]"
                  style={{ borderColor: item.id === value ? "var(--primary)" : "transparent", background: "transparent", cursor: "pointer" }}>
                  <Thumb image={item} size={132} />
                  <span className="truncate" style={{ fontSize: 12 }}>{item.alt ?? item.originalName}</span>
                  {item.needsAlt ? <span style={{ fontSize: 11, color: "var(--lw-warning)" }}>{t("image.needsAlt")}</span> : null}
                </button>
              </li>
            ))}
          </ul>
        </div>
      </DialogContent>
    </Dialog>
  );
}

/** Choose one image from the library. */
export function ImagePicker({ label, value, images, onChange, disabled, error, scope }: {
  label: string; value: string | null; images: Record<string, MediaImage>; onChange: (id: string | null, picked?: LibraryItem) => void; disabled?: boolean; error?: string;
  /** Whose photos the picker offers: the catalog's are travel. */
  scope?: string;
}) {
  const t = useTranslations("catalog");
  const [open, setOpen] = useState(false);
  const [picked, setPicked] = useState<LibraryItem | null>(null);
  const shown: ThumbSource | undefined = value ? images[value] ?? (picked?.id === value ? picked : undefined) : undefined;
  return (
    <div className="flex flex-col gap-2">
      <span style={{ fontSize: 12, fontWeight: 600 }}>{label}</span>
      <div className="flex flex-wrap items-center gap-3">
        <Thumb image={shown} />
        {!disabled ? (
          <div className="flex flex-col gap-1.5">
            <Button variant="secondary" onClick={() => setOpen(true)}>{value ? t("image.change") : t("image.choose")}</Button>
            {value ? <Button variant="ghost" size="xs" onClick={() => onChange(null)}>{t("image.remove")}</Button> : null}
          </div>
        ) : null}
        {shown && "hasAlt" in shown && !shown.hasAlt ? <span style={{ fontSize: 12, color: "var(--lw-warning)" }}>{t("image.needsAlt")}</span> : null}
      </div>
      <ErrorText text={error} />
      <Library open={open} onOpenChange={setOpen} value={value} scope={scope} onPick={(item) => { setPicked(item); onChange(item.id, item); }} />
    </div>
  );
}

/** Several images in order: add from the library, move, remove. */
export function GalleryPicker({ label, value, images, onChange, disabled, error, scope }: {
  label: string; value: string[]; images: Record<string, MediaImage>; onChange: (ids: string[]) => void; disabled?: boolean; error?: string; scope?: string;
}) {
  const t = useTranslations("catalog");
  const [known, setKnown] = useState<Record<string, LibraryItem>>({});
  const [open, setOpen] = useState(false);
  const move = (i: number, by: number) => { const next = [...value]; [next[i], next[i + by]] = [next[i + by], next[i]]; onChange(next); };
  return (
    <div className="flex flex-col gap-2">
      <span style={{ fontSize: 12, fontWeight: 600 }}>{label}</span>
      <ul className="flex flex-wrap gap-3" style={{ listStyle: "none", margin: 0, padding: 0 }}>
        {value.map((imageId, i) => (
          <li key={imageId} className="flex flex-col gap-1.5">
            <Thumb image={images[imageId] ?? known[imageId]} />
            {!disabled ? (
              <span className="flex gap-1">
                <IconButton label={t("moveUp")} disabled={i === 0} onClick={() => move(i, -1)}><ArrowUp className="size-3.5" /></IconButton>
                <IconButton label={t("moveDown")} disabled={i === value.length - 1} onClick={() => move(i, 1)}><ArrowDown className="size-3.5" /></IconButton>
                <IconButton label={t("image.remove")} danger onClick={() => onChange(value.filter((x) => x !== imageId))}><X className="size-3.5" /></IconButton>
              </span>
            ) : null}
          </li>
        ))}
        {!disabled ? (
          <li>
            <button type="button" onClick={() => setOpen(true)} aria-label={t("image.addToGallery")}
              className="flex flex-col items-center justify-center gap-1 rounded-lg border border-dashed transition-colors hover:border-[var(--primary)] hover:text-[var(--primary)]"
              style={{ width: 96, height: 72, borderColor: "var(--border)", color: "var(--muted-foreground)", background: "transparent", cursor: "pointer", fontSize: 11 }}>
              <ImagePlus className="size-5" />{t("image.add")}
            </button>
          </li>
        ) : null}
      </ul>
      <ErrorText text={error} />
      <Library open={open} onOpenChange={setOpen} value={null} scope={scope} onPick={(item) => { if (!value.includes(item.id)) { onChange([...value, item.id]); setKnown((k) => ({ ...k, [item.id]: item })); } }} />
    </div>
  );
}

/** A list of short texts, one per line (highlights, inclusions, exclusions). */
export function LinesField({ label, value, onChange, hint, error, lang, disabled, placeholder }: {
  label: string; value: string[]; onChange: (lines: string[]) => void; hint?: string; error?: string; lang?: string; disabled?: boolean; placeholder?: string;
}) {
  const id = useId();
  const t = useTranslations("catalog");
  const [text, setText] = useState(value.join("\n"));
  return (
    <FormField label={label} htmlFor={id} error={error} hint={hint}>
      <textarea id={id} rows={Math.min(10, Math.max(3, value.length + 1))} value={text} lang={lang} disabled={disabled} placeholder={placeholder ?? t("onePerLine")}
        onChange={(e) => setText(e.target.value)} onBlur={() => onChange(text.split("\n").map((l) => l.trim()).filter(Boolean))}
        aria-invalid={error ? true : undefined}
        className="w-full rounded-lg border px-3 py-2 outline-none focus:border-[var(--primary)] focus:ring-3 focus:ring-[color-mix(in_srgb,var(--primary)_16%,transparent)]"
        style={{ fontSize: 13, background: "var(--card)", borderColor: error ? "var(--destructive)" : "var(--border)", resize: "vertical", lineHeight: 1.5 }} />
    </FormField>
  );
}

/** A text box with a live character count against the API's limit. */
export function TextField({ label, value, onChange, max, rows, hint, error, lang, disabled, required, placeholder }: {
  label: string; value: string; onChange: (value: string) => void; max: number; rows?: number; hint?: string; error?: string; lang?: string; disabled?: boolean; required?: boolean; placeholder?: string;
}) {
  const id = useId();
  const over = value.length > max;
  const control = "w-full rounded-lg border px-3 py-2 outline-none focus:border-[var(--primary)] focus:ring-3 focus:ring-[color-mix(in_srgb,var(--primary)_16%,transparent)] disabled:opacity-60";
  const style = { fontSize: 13, background: "var(--card)", borderColor: error || over ? "var(--destructive)" : "var(--border)", lineHeight: 1.5 } as const;
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-baseline justify-between gap-2">
        <label htmlFor={id} style={{ fontSize: 12, fontWeight: 600 }}>{label}{required ? <span style={{ color: "var(--destructive)" }}> *</span> : null}</label>
        <span id={`${id}-count`} style={{ fontSize: 11, color: over ? "var(--destructive)" : "var(--muted-foreground)", fontVariantNumeric: "tabular-nums" }}>{value.length.toLocaleString()} / {max.toLocaleString()}</span>
      </div>
      {rows ? (
        <textarea id={id} rows={rows} value={value} onChange={(e) => onChange(e.target.value)} lang={lang} disabled={disabled} placeholder={placeholder}
          aria-invalid={error || over ? true : undefined} aria-describedby={`${id}-count`} className={control} style={{ ...style, resize: "vertical" }} />
      ) : (
        <input id={id} value={value} onChange={(e) => onChange(e.target.value)} lang={lang} disabled={disabled} placeholder={placeholder}
          aria-invalid={error || over ? true : undefined} aria-describedby={`${id}-count`} className={control} style={style} />
      )}
      {hint ? <p style={{ margin: 0, fontSize: 12, color: "var(--muted-foreground)", lineHeight: 1.5 }}>{hint}</p> : null}
      <ErrorText text={error} />
    </div>
  );
}
