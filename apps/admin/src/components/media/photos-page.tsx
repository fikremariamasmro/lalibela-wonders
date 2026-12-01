import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { MediaLibrary, type MediaListState, type MediaRow } from "@/components/media/media-library";
import { UploadButton } from "@/components/media/uploader";
import { Alert } from "@/components/form-bits";
import { apiFetch } from "@/lib/api";
import { accessToken, can, requireMe } from "@/lib/session";

interface Tag { tag: string; count: number }

const SORTS = ["newest", "oldest", "name"] as const;
const SIZES = [10, 25, 50, 100];

export type PhotosModule = "travel" | "shop" | "news";

/**
 * A module's Photos tab: only that business's images (tours, shop and stories are separate), in the shared table,
 * with upload (docs/modules/media/workflows.md). The Media module is the engine behind all three.
 */
export async function PhotosPage({ module, params, searchParams }: {
  module: PhotosModule;
  params: Promise<{ locale: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { locale } = await params;
  const query = await searchParams;
  const me = await requireMe(locale);
  if (!can(me, "media.asset.view")) notFound();
  const t = await getTranslations("media");
  const token = await accessToken();

  const one = (key: string) => (typeof query[key] === "string" && (query[key] as string).length <= 100 ? (query[key] as string).trim() : "");
  const sort = (SORTS as readonly string[]).includes(one("sort")) ? (one("sort") as MediaListState["sort"]) : "newest";
  const size = Number(one("pageSize"));
  const state: MediaListState = {
    search: one("search"), tag: one("tag"), status: ["ready", "processing", "failed"].includes(one("status")) ? one("status") : "",
    needsAlt: one("needsAlt") === "true", archived: one("archived") === "true", sort,
    page: Math.max(1, Math.floor(Number(one("page"))) || 1), pageSize: SIZES.includes(size) ? size : 25,
  };
  const api = new URLSearchParams({ scope: module, page: String(state.page), pageSize: String(state.pageSize), sort: state.sort });
  if (state.search) api.set("search", state.search);
  if (state.tag) api.set("tag", state.tag);
  if (state.status) api.set("status", state.status);
  if (state.needsAlt) api.set("needsAlt", "true");
  if (state.archived) api.set("archived", "true");

  const [list, tags] = await Promise.all([
    apiFetch<{ items: MediaRow[]; total: number }>(`/api/v1/media/assets?${api}`, { token }),
    apiFetch<Tag[]>(`/api/v1/media/tags?scope=${module}`, { token }),
  ]);

  return (
    <div className="flex flex-col">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <p style={{ margin: 0, fontSize: 12.5, color: "var(--muted-foreground)", lineHeight: 1.5, maxWidth: 760 }}>{t(`lead.${module}`)}</p>
        {can(me, "media.asset.manage") ? <UploadButton scope={module} /> : null}
      </div>
      {!list.body.success ? <div className="mb-3"><Alert kind="error">{list.body.message}</Alert></div> : null}
      <MediaLibrary locale={locale} basePath={`/${module}/photos`} rows={list.body.data?.items ?? []} total={list.body.data?.total ?? 0} state={state} tags={tags.body.data ?? []} />
    </div>
  );
}
