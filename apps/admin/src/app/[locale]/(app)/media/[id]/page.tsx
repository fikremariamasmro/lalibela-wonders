import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getFormatter, getTranslations } from "next-intl/server";
import { LOCALES, LOCALE_TAGS } from "@lalibela/site-config";
import { AssetEditor, RefreshWhileProcessing } from "@/components/media/asset-editor";
import { apiFetch } from "@/lib/api";
import { accessToken, can, requireMe } from "@/lib/session";

interface Asset {
  id: string; status: string; originalName: string; width: number; height: number; hasAlpha: boolean; color: string | null;
  placeholder: string | null; credit: string | null; tags: string[]; texts: { locale: string; alt: string | null; caption: string | null }[];
  needsAlt: boolean; archived: boolean; revision: number; version: string; preview: string | null;
  variants: { format: string; width: number; height: number; url: string }[]; failure: string | null; createdAtUtc: string;
}

const GUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations("media"))("image") };
}

/** One image: how it looks, its state and sizes, and its texts in every language. */
export default async function AssetPage({ params }: { params: Promise<{ locale: string; id: string }> }) {
  const { locale, id } = await params;
  const me = await requireMe(locale);
  if (!can(me, "media.asset.view") || !GUID.test(id)) notFound();
  const result = await apiFetch<Asset>(`/api/v1/media/assets/${id}`, { token: await accessToken() });
  const asset = result.body.data;
  if (!asset) notFound();
  const t = await getTranslations("media");
  const format = await getFormatter();
  const en = asset.texts.find((x) => x.locale === "en")?.alt ?? "";
  const formats = [...new Set(asset.variants.map((v) => v.format))];

  return (
    <div className="lw-stack">
      <p><a href={`/${locale}/media`}>{t("back")}</a></p>
      <h1>{asset.originalName}</h1>
      <RefreshWhileProcessing processing={asset.status === "processing"} />
      {asset.status === "processing" ? <p className="lw-alert lw-alert-info" role="status">{t("processing")}</p> : null}
      {asset.status === "failed" ? <p className="lw-alert lw-alert-error" role="alert">{asset.failure ?? t("state.failed")}</p> : null}
      {asset.archived ? <p className="lw-alert lw-alert-info">{t("archivedNote")}</p> : null}
      <div className="lw-media-detail">
        <figure className="lw-media-thumb lw-media-large" style={{ backgroundColor: asset.color ?? undefined, backgroundImage: asset.placeholder ? `url("${asset.placeholder}")` : undefined }}>
          {asset.preview ? (
            // eslint-disable-next-line @next/next/no-img-element -- a stored variant, already sized
            <img src={asset.preview} alt={en} width={asset.width} height={asset.height} />
          ) : null}
        </figure>
        <dl className="lw-facts">
          <dt>{t("size")}</dt><dd>{asset.width} × {asset.height} px</dd>
          <dt>{t("statusLabel")}</dt><dd>{t(`state.${asset.status}`)}{asset.revision > 1 ? ` · ${t("revision", { n: asset.revision })}` : ""}</dd>
          <dt>{t("uploaded")}</dt><dd>{format.dateTime(new Date(asset.createdAtUtc), { dateStyle: "medium", timeStyle: "short" })}</dd>
          <dt>{t("sizes")}</dt>
          <dd>{asset.variants.length > 0 ? `${[...new Set(asset.variants.map((v) => v.width))].join(", ")} px · ${formats.join(", ")}` : "—"}</dd>
        </dl>
      </div>
      <AssetEditor
        asset={{ id: asset.id, version: asset.version, credit: asset.credit, tags: asset.tags, archived: asset.archived, status: asset.status, texts: asset.texts }}
        locales={LOCALES.map((code) => ({ code, name: LOCALE_TAGS[code].name }))}
        canManage={can(me, "media.asset.manage")}
      />
      {can(me, "audit.log.view") ? <p><a href={`/${locale}/audit?entityType=media_asset&entityId=${asset.id}`}>{t("history")}</a></p> : null}
    </div>
  );
}
