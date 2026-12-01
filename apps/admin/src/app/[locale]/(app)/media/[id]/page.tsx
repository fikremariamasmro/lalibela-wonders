import Link from "next/link";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getFormatter, getTranslations } from "next-intl/server";
import { LOCALES, LOCALE_TAGS } from "@lalibela/site-config";
import { ArrowLeft, History } from "lucide-react";
import { StatusBadge } from "@lalibela/ui";
import { AssetEditor, RefreshWhileProcessing } from "@/components/media/asset-editor";
import { Alert } from "@/components/form-bits";
import { PageHeader } from "@/components/shell/page-header";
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

  const fact = (label: string, value: React.ReactNode) => (
    <div className="flex flex-col gap-0.5"><dt style={{ fontSize: 11, fontWeight: 600, letterSpacing: "0.04em", textTransform: "uppercase", color: "var(--muted-foreground)" }}>{label}</dt><dd style={{ margin: 0, fontSize: 13 }}>{value}</dd></div>
  );

  return (
    <div className="flex flex-col gap-5">
      <PageHeader title={en || asset.originalName} description={asset.originalName}
        back={<Link href={`/${locale}/media`} className="inline-flex w-fit items-center gap-1.5 hover:underline" style={{ fontSize: 12, fontWeight: 600, color: "var(--muted-foreground)" }}><ArrowLeft className="size-3.5" />{t("back")}</Link>}
        actions={can(me, "audit.log.view") ? <Link href={`/${locale}/audit?entityType=media_asset&entityId=${asset.id}`} className="inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 hover:bg-[var(--muted)]" style={{ fontSize: 12, fontWeight: 600, borderColor: "var(--border)" }}><History className="size-3.5" />{t("history")}</Link> : undefined} />
      <RefreshWhileProcessing processing={asset.status === "processing"} />
      {asset.status === "processing" ? <Alert kind="info">{t("processing")}</Alert> : null}
      {asset.status === "failed" ? <Alert kind="error">{asset.failure ?? t("state.failed")}</Alert> : null}
      {asset.archived ? <Alert kind="info">{t("archivedNote")}</Alert> : null}
      <div className="grid gap-5 lg:grid-cols-[minmax(0,2fr)_minmax(260px,1fr)]">
        <figure className="m-0 overflow-hidden rounded-2xl border" style={{ borderColor: "var(--border)", backgroundColor: asset.color ?? "var(--muted)", backgroundImage: asset.placeholder ? `url("${asset.placeholder}")` : undefined, backgroundSize: "cover" }}>
          {asset.preview ? (
            // eslint-disable-next-line @next/next/no-img-element -- a stored variant, already sized
            <img src={asset.preview} alt={en} width={asset.width} height={asset.height} className="block h-auto w-full" />
          ) : <div style={{ aspectRatio: `${asset.width} / ${asset.height}` }} />}
        </figure>
        <dl className="m-0 flex flex-col gap-4 rounded-2xl border p-5" style={{ background: "var(--card)", borderColor: "var(--border)" }}>
          {fact(t("statusLabel"), <span className="flex items-center gap-2"><StatusBadge status={asset.status} label={t(`state.${asset.status}`)} />{asset.revision > 1 ? <span style={{ fontSize: 12, color: "var(--muted-foreground)" }}>{t("revision", { n: asset.revision })}</span> : null}</span>)}
          {fact(t("size"), `${asset.width} × ${asset.height} px`)}
          {fact(t("uploaded"), format.dateTime(new Date(asset.createdAtUtc), { dateStyle: "medium", timeStyle: "short" }))}
          {fact(t("sizes"), asset.variants.length > 0 ? `${[...new Set(asset.variants.map((v) => v.width))].join(", ")} px · ${formats.join(", ")}` : "—")}
        </dl>
      </div>
      <AssetEditor
        asset={{ id: asset.id, version: asset.version, credit: asset.credit, tags: asset.tags, archived: asset.archived, status: asset.status, texts: asset.texts }}
        locales={LOCALES.map((code) => ({ code, name: LOCALE_TAGS[code].name }))}
        canManage={can(me, "media.asset.manage")}
      />
    </div>
  );
}
