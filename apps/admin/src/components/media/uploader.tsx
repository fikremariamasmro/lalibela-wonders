"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { FormDrawer } from "@lalibela/ui";
import { useRouter, useSearchParams } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { CloudUpload } from "lucide-react";
import { Button, StatusBadge } from "@lalibela/ui";

const MAX_BYTES = 20 * 1024 * 1024;
/** HEIC is left out on purpose: iPhones then send JPEG (ADR 0014). */
const ACCEPT = "image/jpeg,image/png,image/webp,image/avif";

type Status = "waiting" | "uploading" | "done" | "duplicate" | "failed";
interface Item { key: string; file: File; status: Status; progress: number; message?: string; id?: string }

/** Sends one file to the admin's upload route, reporting progress (phones on slow data need to see it move). */
function send(file: File, scope: string, onProgress: (fraction: number) => void): Promise<{ status: number; body: { success: boolean; message: string; data?: { id: string; duplicate?: boolean } } }> {
  return new Promise((resolve) => {
    const form = new FormData();
    form.append("file", file, file.name);
    form.append("scope", scope);
    const xhr = new XMLHttpRequest();
    xhr.open("POST", "/api/media/assets");
    xhr.upload.onprogress = (e) => { if (e.lengthComputable) onProgress(e.loaded / e.total); };
    xhr.onload = () => {
      try { resolve({ status: xhr.status, body: JSON.parse(xhr.responseText) }); }
      catch { resolve({ status: xhr.status, body: { success: false, message: "" } }); }
    };
    xhr.onerror = () => resolve({ status: 0, body: { success: false, message: "" } });
    xhr.send(form);
  });
}

/** Drop or choose photos; they upload one after another, each with its own progress and result. */
export function Uploader({ scope, bare = false }: { scope: string; bare?: boolean }) {
  const t = useTranslations("media");
  const locale = useLocale();
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [items, setItems] = useState<Item[]>([]);
  const [dragging, setDragging] = useState(false);
  const [busy, setBusy] = useState(false);

  const update = (key: string, patch: Partial<Item>) => setItems((all) => all.map((i) => (i.key === key ? { ...i, ...patch } : i)));

  async function start(files: File[]) {
    if (files.length === 0) return;
    const queued: Item[] = files.map((file, n) => ({ key: `${Date.now()}-${n}-${file.name}`, file, status: "waiting", progress: 0 }));
    setItems((all) => [...queued, ...all].slice(0, 100));
    setBusy(true);
    for (const item of queued) {
      if (item.file.size > MAX_BYTES) { update(item.key, { status: "failed", message: t("tooLarge") }); continue; }
      if (/\.(heic|heif)$/i.test(item.file.name)) { update(item.key, { status: "failed", message: t("heic") }); continue; }
      update(item.key, { status: "uploading" });
      const { status, body } = await send(item.file, scope, (progress) => update(item.key, { progress }));
      if (body.success && body.data) update(item.key, { status: body.data.duplicate ? "duplicate" : "done", progress: 1, id: body.data.id });
      else update(item.key, { status: "failed", message: body.message || (status === 413 ? t("tooLarge") : t("uploadFailed")) });
    }
    setBusy(false);
    router.refresh();
  }

  return (
    <section aria-label={t("upload")} className={bare ? "flex flex-col gap-4" : "flex flex-col gap-4 rounded-2xl border p-5"} style={bare ? undefined : { background: "var(--card)", borderColor: "var(--border)" }}>
      {bare ? null : <h2 style={{ margin: 0, fontSize: 15, fontWeight: 700 }}>{t("upload")}</h2>}
      <div
        className="flex flex-col items-center gap-3 rounded-xl border-2 border-dashed px-6 py-8 text-center transition-colors"
        style={{ borderColor: dragging ? "var(--primary)" : "var(--border)", background: dragging ? "var(--secondary)" : "var(--background)" }}
        onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => { e.preventDefault(); setDragging(false); void start([...e.dataTransfer.files]); }}
      >
        <span className="flex size-12 items-center justify-center rounded-full" style={{ background: "var(--secondary)", color: "var(--primary)" }}><CloudUpload className="size-6" /></span>
        <p style={{ margin: 0, fontSize: 14, fontWeight: 600 }}>{t("dropHere")}</p>
        <Button size="md" onClick={() => input.current?.click()} disabled={busy}>{t("choose")}</Button>
        <input ref={input} type="file" accept={ACCEPT} multiple hidden onChange={(e) => { void start([...(e.target.files ?? [])]); e.target.value = ""; }} />
        <p style={{ margin: 0, fontSize: 12, color: "var(--muted-foreground)", maxWidth: 520 }}>{t("uploadHint")}</p>
      </div>
      {items.length > 0 ? (
        <ul className="flex flex-col gap-2" aria-live="polite" style={{ listStyle: "none", margin: 0, padding: 0 }}>
          {items.map((i) => (
            <li key={i.key} className="flex flex-wrap items-center justify-between gap-3 rounded-lg border px-3 py-2" style={{ borderColor: "var(--border)" }}>
              <span className="flex min-w-0 flex-col">
                <span className="truncate" style={{ fontSize: 13, fontWeight: 600 }}>{i.file.name}</span>
                {i.message ? <span style={{ fontSize: 12, color: "var(--destructive)" }}>{i.message}</span> : null}
              </span>
              <span className="flex items-center gap-3">
                {i.status === "uploading" ? (
                  <span className="h-1.5 w-32 overflow-hidden rounded-full" style={{ background: "var(--muted)" }} role="progressbar" aria-label={t("uploading", { name: i.file.name })} aria-valuenow={Math.round(i.progress * 100)}>
                    <span className="block h-full rounded-full transition-all" style={{ width: `${Math.round(i.progress * 100)}%`, background: "var(--primary)" }} />
                  </span>
                ) : null}
                {i.status === "done" || i.status === "duplicate"
                  ? <Link href={`/${locale}/${scope}/photos/${i.id}`} className="hover:underline" style={{ fontSize: 12, fontWeight: 600, color: "var(--primary)" }}>{t(`status.${i.status}`)}</Link>
                  : <StatusBadge status={i.status === "failed" ? "failed" : "pending"} label={t(`status.${i.status}`)} />}
              </span>
            </li>
          ))}
        </ul>
      ) : null}
    </section>
  );
}

/** The library's main action: a button in the header that opens the drop zone in a drawer. */
export function UploadButton({ scope }: { scope: string }) {
  const t = useTranslations("media");
  const askedUpload = useSearchParams().get("upload") === "1";
  const [open, setOpen] = useState(askedUpload);
  return (
    <>
      <Button icon={<CloudUpload className="size-4" />} onClick={() => setOpen(true)}>{t("upload")}</Button>
      <FormDrawer open={open} onClose={() => setOpen(false)} title={t("upload")} subtitle={t("uploadHint")} icon={<CloudUpload className="size-4" />}
        onSubmit={(e) => { e.preventDefault(); setOpen(false); }} cancelLabel={t("done")} width={560}>
        <Uploader scope={scope} bare />
      </FormDrawer>
    </>
  );
}
