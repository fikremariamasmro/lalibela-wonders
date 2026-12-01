import Link from "next/link";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { ChevronLeft, ChevronRight, ImageOff } from "lucide-react";
import { MediaToolbar } from "@/components/media/media-toolbar";
import { UploadButton } from "@/components/media/uploader";
import { Alert } from "@/components/form-bits";
import { PageHeader } from "@/components/shell/page-header";
import { Badge, EmptyState, StatusBadge } from "@lalibela/ui";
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
    <div className="flex flex-col gap-5">
      <PageHeader crumbs={[{ label: t("title") }]} title={t("title")} description={t("lead")} actions={can(me, "media.asset.manage") ? <UploadButton /> : undefined} />

      <MediaToolbar locale={locale} filters={filters} tags={tags.body.data ?? []} />

      {!page.body.success ? <Alert kind="error">{page.body.message}</Alert> : null}
      {page.body.success && items.length === 0 ? (
        <div className="rounded-2xl border p-8" style={{ background: "var(--card)", borderColor: "var(--border)" }}>
          <EmptyState title={t("emptyTitle")} description={t("empty")} action={<ImageOff aria-hidden className="size-6" style={{ color: "var(--muted-foreground)" }} />} />
        </div>
      ) : null}
      <ul className="grid gap-4" style={{ gridTemplateColumns: "repeat(auto-fill, minmax(190px, 1fr))", listStyle: "none", margin: 0, padding: 0 }}>
        {items.map((a) => (
          <li key={a.id}>
            <Link href={`/${locale}/media/${a.id}`} className="group flex flex-col overflow-hidden rounded-2xl border transition-shadow hover:shadow-md focus-visible:outline-2 focus-visible:outline-[var(--primary)]"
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
            </Link>
          </li>
        ))}
      </ul>
      {cursor || page.body.data?.nextCursor ? (
        <nav aria-label={t("pages")} className="flex justify-end gap-2">
          {cursor ? <Link className="inline-flex items-center gap-1 rounded-lg border px-3 py-1.5 hover:bg-[var(--muted)]" style={{ fontSize: 13, fontWeight: 600, borderColor: "var(--border)", color: "var(--foreground)", textDecoration: "none" }} href={href({})}><ChevronLeft className="size-4" />{t("newest")}</Link> : null}
          {page.body.data?.nextCursor ? <Link className="inline-flex items-center gap-1 rounded-lg border px-3 py-1.5 hover:bg-[var(--muted)]" style={{ fontSize: 13, fontWeight: 600, borderColor: "var(--border)", color: "var(--foreground)", textDecoration: "none" }} href={href({ cursor: page.body.data.nextCursor })}>{t("older")}<ChevronRight className="size-4" /></Link> : null}
        </nav>
      ) : null}
    </div>
  );
}
