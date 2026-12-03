import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { publicUrl } from "@lalibela/site-config";
import { Alert } from "@/components/form-bits";
import { PageHeader } from "@/components/shell/page-header";
import { Tabbed } from "@/components/shell/tabbed";
import { apiFetch } from "@/lib/api";
import type { MediaImage, RecordSummary } from "@/lib/catalog";
import { SITE_APP, type PageDetail, type PageSummary, type Redirect, type SiteSettings, type Site } from "@/lib/content";
import { accessToken, can, requireMe } from "@/lib/session";
import { PageEditor, type LinkOption } from "./page-editor";
import { PageList } from "./page-list";
import { RedirectsTable, type RedirectState } from "./redirects-table";
import { SettingsForm } from "./settings-form";
import { InstructionsForm } from "../bookings/instructions-form";
import type { Instructions } from "@/lib/bookings";

type Params = Promise<{ locale: string }>;
type Search = Promise<Record<string, string | string[] | undefined>>;
const GUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** A module's Pages tab: the site's pages in the shared table. */
export async function PagesScreen({ site, params }: { site: Site; params: Params }) {
  const { locale } = await params;
  const me = await requireMe(locale);
  if (!can(me, "content.view")) notFound();
  const t = await getTranslations("content");
  const result = await apiFetch<PageSummary[]>(`/api/v1/content/pages?site=${site}`, { token: await accessToken() });
  const items = result.body.data ?? [];
  return (
    <div className="flex flex-col">
      <p style={{ margin: "0 0 12px", fontSize: 12.5, color: "var(--muted-foreground)", lineHeight: 1.5, maxWidth: 760 }}>{t(`lead.${site}`)}</p>
      {!result.body.success ? <div className="mb-3"><Alert kind="error">{result.body.message}</Alert></div> : null}
      <PageList locale={locale} site={site} items={items} canCreate={can(me, "content.edit")} takenKeys={items.map((p) => p.key).filter((k): k is string => Boolean(k))} />
    </div>
  );
}

interface MediaAsset { id: string; width: number; height: number; color: string | null; placeholder: string | null; credit: string | null; needsAlt: boolean;
  texts: { locale: string; alt: string | null; caption: string | null }[]; variants: { format: string; width: number; height: number; url: string }[] }

/** One page of a site, in the editor. */
export async function PageScreen({ site, params }: { site: Site; params: Promise<{ locale: string; id: string }> }) {
  const { locale, id } = await params;
  if (!GUID.test(id)) notFound();
  const me = await requireMe(locale);
  if (!can(me, "content.view")) notFound();
  const t = await getTranslations("content");
  const nav = await getTranslations("nav");
  const token = await accessToken();
  const result = await apiFetch<PageDetail>(`/api/v1/content/pages/${id}`, { token });
  const page = result.body.data;
  if (!page || page.site !== site) notFound();

  const images: Record<string, MediaImage> = {};
  if (page.coverImageId) {
    const asset = (await apiFetch<MediaAsset>(`/api/v1/media/assets/${page.coverImageId}`, { token })).body.data;
    if (asset) images[asset.id] = {
      id: asset.id, width: asset.width, height: asset.height, color: asset.color, placeholder: asset.placeholder, credit: asset.credit, hasAlt: !asset.needsAlt,
      alt: Object.fromEntries(asset.texts.filter((x) => x.alt).map((x) => [x.locale, x.alt!])), caption: {}, sources: asset.variants,
    };
  }
  let linkOptions: LinkOption[] = [];
  if (page.kind === "guide" && can(me, "catalog.view")) {
    const [tours, destinations] = await Promise.all([
      apiFetch<RecordSummary[]>("/api/v1/catalog/tours", { token }), apiFetch<RecordSummary[]>("/api/v1/catalog/destinations", { token }),
    ]);
    linkOptions = [
      ...(destinations.body.data ?? []).map((d) => ({ type: "destination" as const, id: d.id, heading: d.heading ?? d.id, published: d.status === "published" })),
      ...(tours.body.data ?? []).map((d) => ({ type: "tour" as const, id: d.id, heading: d.heading ?? d.id, published: d.status === "published" })),
    ];
  }
  const title = page.translations.en?.title ?? t("untitled");
  return (
    <div className="flex flex-col">
      <PageHeader crumbs={[{ label: nav(site), href: `/${site}` }, { label: nav("pages"), href: `/${site}/pages` }, { label: title }]}
        title={title} description={`${t(`kind.${page.kind}`)}${page.key ? ` · ${t(`key.${page.key}`)}` : ""} · ${t(`status.${page.status}`)}`} />
      <PageEditor page={page} images={images} linkOptions={linkOptions} siteUrl={publicUrl(SITE_APP[site])}
        can={{ edit: can(me, "content.edit"), publish: can(me, "content.publish") }} />
    </div>
  );
}

/** A module's Settings tab: how the site's business is reached, and its redirects. */
export async function SettingsScreen({ site, params, searchParams }: { site: Site; params: Params; searchParams: Search }) {
  const { locale } = await params;
  const query = await searchParams;
  const me = await requireMe(locale);
  if (!can(me, "content.view")) notFound();
  const t = await getTranslations("content");
  const token = await accessToken();
  const one = (k: string) => (typeof query[k] === "string" ? (query[k] as string).slice(0, 100) : "");
  const size = Number(one("pageSize"));
  const state: RedirectState = { search: one("search"), page: Math.max(1, Math.floor(Number(one("page"))) || 1), pageSize: [10, 25, 50, 100].includes(size) ? size : 25 };
  const api = new URLSearchParams({ site, page: String(state.page), pageSize: String(state.pageSize), ...(state.search ? { search: state.search } : {}) });
  // Payment instructions belong to the sites that take payments: Tours & Travel (bookings) and the shop (orders).
  const payments = (site === "travel" || site === "shop") && can(me, "payments.view");
  const [settings, redirects, instructions] = await Promise.all([
    apiFetch<SiteSettings>(`/api/v1/content/settings/${site}`, { token }),
    apiFetch<{ items: Redirect[]; total: number }>(`/api/v1/content/redirects?${api}`, { token }),
    payments ? apiFetch<Instructions>(`/api/v1/payments/instructions/${site}`, { token }) : null,
  ]);
  return (
    <Tabbed label={t("settings.label")} idPrefix={`settings-${site}`} tabs={[
      { key: "details", label: t("settings.details"), content: settings.body.data
        ? <SettingsForm settings={settings.body.data} canEdit={can(me, "content.settings.manage")} />
        : <Alert kind="error">{settings.body.message}</Alert> },
      { key: "redirects", label: t("settings.redirects"), content: (
        <div className="flex flex-col gap-3">
          <p style={{ margin: 0, fontSize: 12.5, color: "var(--muted-foreground)", lineHeight: 1.5, maxWidth: 760 }}>{t("redirects.lead")}</p>
          <RedirectsTable locale={locale} site={site} basePath={`/${site}/settings`} rows={redirects.body.data?.items ?? []} total={redirects.body.data?.total ?? 0}
            state={state} canManage={can(me, "content.redirects.manage")} />
        </div>
      ) },
      ...(instructions ? [{ key: "payments", label: t("settings.payments"), content: instructions.body.data
        ? <InstructionsForm instructions={instructions.body.data} canEdit={can(me, "payments.settings.manage")} />
        : <Alert kind="error">{instructions.body.message}</Alert> }] : []),
    ]} />
  );
}
