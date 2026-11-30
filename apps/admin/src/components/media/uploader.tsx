"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";

const MAX_BYTES = 20 * 1024 * 1024;
/** HEIC is left out on purpose: iPhones then send JPEG (ADR 0014). */
const ACCEPT = "image/jpeg,image/png,image/webp,image/avif";

type Status = "waiting" | "uploading" | "done" | "duplicate" | "failed";
interface Item { key: string; file: File; status: Status; progress: number; message?: string; id?: string }

/** Sends one file to the admin's upload route, reporting progress (phones on slow data need to see it move). */
function send(file: File, onProgress: (fraction: number) => void): Promise<{ status: number; body: { success: boolean; message: string; data?: { id: string; duplicate?: boolean } } }> {
  return new Promise((resolve) => {
    const form = new FormData();
    form.append("file", file, file.name);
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
export function Uploader() {
  const t = useTranslations("media");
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
      const { status, body } = await send(item.file, (progress) => update(item.key, { progress }));
      if (body.success && body.data) update(item.key, { status: body.data.duplicate ? "duplicate" : "done", progress: 1, id: body.data.id });
      else update(item.key, { status: "failed", message: body.message || (status === 413 ? t("tooLarge") : t("uploadFailed")) });
    }
    setBusy(false);
    router.refresh();
  }

  return (
    <section className="lw-card lw-stack" aria-labelledby="upload-title">
      <h2 id="upload-title">{t("upload")}</h2>
      <div
        className={`lw-drop${dragging ? " lw-drop-active" : ""}`}
        onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => { e.preventDefault(); setDragging(false); void start([...e.dataTransfer.files]); }}
      >
        <p>{t("dropHere")}</p>
        <button type="button" className="lw-button" onClick={() => input.current?.click()} disabled={busy}>{t("choose")}</button>
        <input ref={input} type="file" accept={ACCEPT} multiple hidden onChange={(e) => { void start([...(e.target.files ?? [])]); e.target.value = ""; }} />
        <p className="lw-hint">{t("uploadHint")}</p>
      </div>
      {items.length > 0 ? (
        <ul className="lw-list" aria-live="polite">
          {items.map((i) => (
            <li key={i.key}>
              <span>
                <strong>{i.file.name}</strong>
                {i.message ? <><br /><span className="lw-error">{i.message}</span></> : null}
              </span>
              <span>
                {i.status === "uploading" ? <progress max={1} value={i.progress} aria-label={t("uploading", { name: i.file.name })} /> : null}
                {i.status === "done" || i.status === "duplicate"
                  ? <a href={`media/${i.id}`}>{t(`status.${i.status}`)}</a>
                  : <span className={`lw-badge lw-badge-${i.status === "failed" ? "failed" : "pending"}`}>{t(`status.${i.status}`)}</span>}
              </span>
            </li>
          ))}
        </ul>
      ) : null}
    </section>
  );
}
