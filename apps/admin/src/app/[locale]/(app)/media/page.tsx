import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { Search } from "lucide-react";
import { Uploader } from "@/components/media/uploader";
import { Alert } from "@/components/form-bits";
import { PageHeader } from "@/components/shell/page-header";
import { Badge, StatusBadge } from "@lalibela/ui";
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

  const control = "w-full rounded-lg border px-3 py-2 outline-none focus:border-[var(--primary)]";
  const controlStyle = { fontSize: 13, background: "var(--card)", borderColor: "var(--border)" } as const;
  const label = { fontSize: 12, fontWeight: 600, display: "block", marginBottom: 6 } as const;
  const pager = "inline-flex items-center rounded-lg border px-3 py-1.5 hover:bg-[var(--muted)]";

  return (
    <div className="flex flex-col gap-5">
      <PageHeader title={t("title")} description={t("lead")} />
      {can(me, "media.asset.manage") ? <Uploader /> : null}

      <form method="get" action={`/${locale}/media`} aria-label={t("filters")} className="grid items-end gap-3 rounded-2xl border p-4"
        style={{ background: "var(--card)", borderColor: "var(--border)", gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))" }}>
        <div className="relative" style={{ gridColumn: "span 2" }}>
          <label htmlFor="search" style={label}>{t("search")}</label>
          <Search className="pointer-events-none absolute bottom-2.5 left-3 size-4" style={{ color: "var(--muted-foreground)" }} />
          <input id="search" name="search" type="search" defaultValue={filters.search} maxLength={100} className={control} style={{ ...controlStyle, paddingLeft: 34 }} />
        </div>
        <div>
          <label htmlFor="tag" style={label}>{t("tag")}</label>
          <select id="tag" name="tag" defaultValue={filters.tag ?? ""} className={control} style={controlStyle}>
            <option value="">{t("anyTag")}</option>
            {(tags.body.data ?? []).map((x) => <option key={x.tag} value={x.tag}>{`${x.tag} (${x.count})`}</option>)}
          </select>
        </div>
        <div>
          <label htmlFor="status" style={label}>{t("statusLabel")}</label>
          <select id="status" name="status" defaultValue={filters.status ?? ""} className={control} style={controlStyle}>
            <option value="">{t("anyStatus")}</option>
            {["processing", "ready", "failed"].map((s) => <option key={s} value={s}>{t(`state.${s}`)}</option>)}
          </select>
        </div>
        <div className="flex flex-col gap-1.5" style={{ fontSize: 13 }}>
          <label className="flex items-center gap-2"><input type="checkbox" name="needsAlt" value="true" defaultChecked={filters.needsAlt === "true"} className="size-4 accent-[var(--primary)]" />{t("needsAlt")}</label>
          <label className="flex items-center gap-2"><input type="checkbox" name="archived" value="true" defaultChecked={filters.archived === "true"} className="size-4 accent-[var(--primary)]" />{t("archivedOnly")}</label>
        </div>
        <div className="flex gap-2">
          <button type="submit" className="rounded-lg px-4 py-2" style={{ background: "var(--primary)", color: "#fff", fontSize: 13, fontWeight: 600 }}>{t("apply")}</button>
          {Object.keys(filters).length > 0 ? <a className={pager} href={`/${locale}/media`} style={{ fontSize: 13, borderColor: "var(--border)" }}>{t("clear")}</a> : null}
        </div>
      </form>

      {!page.body.success ? <Alert kind="error">{page.body.message}</Alert> : null}
      {page.body.success && items.length === 0 ? <Alert kind="info">{t("empty")}</Alert> : null}
      <ul className="grid gap-4" style={{ gridTemplateColumns: "repeat(auto-fill, minmax(190px, 1fr))", listStyle: "none", margin: 0, padding: 0 }}>
        {items.map((a) => (
          <li key={a.id}>
            <a href={`/${locale}/media/${a.id}`} className="group flex flex-col overflow-hidden rounded-2xl border transition-shadow hover:shadow-md focus-visible:outline-2 focus-visible:outline-[var(--primary)]"
              style={{ background: "var(--card)", borderColor: "var(--border)", color: "inherit", textDecoration: "none" }}>
              <span className="relative block overflow-hidden" style={{ aspectRatio: "4 / 3", backgroundColor: a.color ?? "var(--muted)", backgroundImage: a.placeholder ? `url("${a.placeholder}")` : undefined, backgroundSize: "cover" }}>
                {a.preview ? (
                  // eslint-disable-next-line @next/next/no-img-element -- a stored variant, already sized
                  <img src={a.preview} alt={a.alt ?? ""} width={a.width} height={a.height} loading="lazy" decoding="async" className="size-full object-cover transition-transform duration-300 group-hover:scale-[1.03]" />
                ) : null}
                <span className="absolute top-2 left-2 flex flex-wrap gap-1">
                  {a.status !== "ready" ? <StatusBadge status={a.status === "failed" ? "failed" : "processing"} label={t(`state.${a.status}`)} /> : null}
                  {a.needsAlt ? <Badge label={t("needsAlt")} variant="warning" /> : null}
                  {a.archived ? <Badge label={t("archived")} variant="neutral" /> : null}
                </span>
              </span>
              <span className="flex flex-col gap-0.5 px-3 py-2.5">
                <span className="truncate" style={{ fontSize: 13, fontWeight: 600 }}>{a.alt ?? a.originalName}</span>
                <span className="truncate" style={{ fontSize: 11, color: "var(--muted-foreground)" }}>{a.tags.length ? a.tags.slice(0, 3).join(" · ") : a.originalName}</span>
              </span>
            </a>
          </li>
        ))}
      </ul>
      <nav aria-label={t("pages")} className="flex justify-end gap-2">
        {cursor ? <a className={pager} style={{ fontSize: 13, borderColor: "var(--border)" }} href={href({})}>{t("newest")}</a> : null}
        {page.body.data?.nextCursor ? <a className={pager} style={{ fontSize: 13, borderColor: "var(--border)" }} href={href({ cursor: page.body.data.nextCursor })}>{t("older")}</a> : null}
      </nav>
    </div>
  );
}
