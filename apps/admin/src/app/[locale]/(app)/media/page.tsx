import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { Uploader } from "@/components/media/uploader";
import { apiFetch } from "@/lib/api";
import { accessToken, can, requireMe } from "@/lib/session";

interface Summary {
  id: string; status: string; originalName: string; width: number; height: number; color: string | null;
  placeholder: string | null; preview: string | null; alt: string | null; needsAlt: boolean; archived: boolean; tags: string[];
}
interface Tag { tag: string; count: number }

const FILTERS = ["search", "tag", "status", "needsAlt", "archived"] as const;

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations("media"))("title") };
}

/** The image library: upload, search and filter, and every image with its state (docs/modules/media/workflows.md). */
export default async function MediaPage({ params, searchParams }: {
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
  const filters = Object.fromEntries(FILTERS.map((k) => [k, one(k)]).filter(([, v]) => v)) as Record<string, string>;
  const cursor = one("cursor");
  const api = new URLSearchParams({ ...filters, limit: "40", ...(cursor ? { cursor } : {}) });
  const [page, tags] = await Promise.all([
    apiFetch<{ items: Summary[]; nextCursor: string | null }>(`/api/v1/media/assets?${api}`, { token }),
    apiFetch<Tag[]>("/api/v1/media/tags", { token }),
  ]);
  const items = page.body.data?.items ?? [];
  const href = (extra: Record<string, string>) => `/${locale}/media?${new URLSearchParams({ ...filters, ...extra })}`;

  return (
    <div className="lw-stack">
      <h1>{t("title")}</h1>
      <p className="lw-hint">{t("lead")}</p>
      {can(me, "media.asset.manage") ? <Uploader /> : null}

      <form method="get" action={`/${locale}/media`} className="lw-filters" aria-label={t("filters")}>
        <div className="lw-field">
          <label htmlFor="search">{t("search")}</label>
          <input id="search" name="search" type="search" defaultValue={filters.search} maxLength={100} />
        </div>
        <div className="lw-field">
          <label htmlFor="tag">{t("tag")}</label>
          <select id="tag" name="tag" defaultValue={filters.tag ?? ""}>
            <option value="">{t("anyTag")}</option>
            {(tags.body.data ?? []).map((x) => <option key={x.tag} value={x.tag}>{`${x.tag} (${x.count})`}</option>)}
          </select>
        </div>
        <div className="lw-field">
          <label htmlFor="status">{t("statusLabel")}</label>
          <select id="status" name="status" defaultValue={filters.status ?? ""}>
            <option value="">{t("anyStatus")}</option>
            {["processing", "ready", "failed"].map((s) => <option key={s} value={s}>{t(`state.${s}`)}</option>)}
          </select>
        </div>
        <label className="lw-check"><input type="checkbox" name="needsAlt" value="true" defaultChecked={filters.needsAlt === "true"} />{t("needsAlt")}</label>
        <label className="lw-check"><input type="checkbox" name="archived" value="true" defaultChecked={filters.archived === "true"} />{t("archivedOnly")}</label>
        <div className="lw-row-actions">
          <button type="submit" className="lw-button lw-button-small">{t("apply")}</button>
          {Object.keys(filters).length > 0 ? <a className="lw-button lw-button-quiet lw-button-small" href={`/${locale}/media`}>{t("clear")}</a> : null}
        </div>
      </form>

      {!page.body.success ? <p className="lw-alert lw-alert-error" role="alert">{page.body.message}</p> : null}
      {page.body.success && items.length === 0 ? <p className="lw-alert lw-alert-info">{t("empty")}</p> : null}
      <ul className="lw-media-grid">
        {items.map((a) => (
          <li key={a.id}>
            <a href={`/${locale}/media/${a.id}`} className="lw-media-tile">
              <span className="lw-media-thumb" style={{ backgroundColor: a.color ?? undefined, backgroundImage: a.placeholder ? `url("${a.placeholder}")` : undefined }}>
                {a.preview ? (
                  // eslint-disable-next-line @next/next/no-img-element -- a stored variant, already sized; next/image would resize it again
                  <img src={a.preview} alt={a.alt ?? ""} width={a.width} height={a.height} loading="lazy" decoding="async" />
                ) : null}
              </span>
              <span className="lw-media-name">{a.originalName}</span>
              <span className="lw-row-actions">
                {a.status !== "ready" ? <span className={`lw-badge lw-badge-${a.status === "failed" ? "failed" : "pending"}`}>{t(`state.${a.status}`)}</span> : null}
                {a.needsAlt ? <span className="lw-badge lw-badge-invited">{t("needsAlt")}</span> : null}
                {a.archived ? <span className="lw-badge lw-badge-deactivated">{t("archived")}</span> : null}
              </span>
            </a>
          </li>
        ))}
      </ul>
      <nav aria-label={t("pages")} className="lw-row-actions">
        {cursor ? <a className="lw-button lw-button-quiet lw-button-small" href={href({})}>{t("newest")}</a> : null}
        {page.body.data?.nextCursor ? <a className="lw-button lw-button-quiet lw-button-small" href={href({ cursor: page.body.data.nextCursor })}>{t("older")}</a> : null}
      </nav>
    </div>
  );
}
