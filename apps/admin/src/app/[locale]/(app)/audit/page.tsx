import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { AuditLog, type AuditAction, type AuditEntry } from "@/components/audit/audit-log";
import { Alert } from "@/components/form-bits";
import { PageHeader } from "@/components/shell/page-header";
import { apiFetch } from "@/lib/api";
import { readFilters, toApi } from "@/lib/audit";
import { accessToken, can, requireMe } from "@/lib/session";

interface StaffUser { id: string; fullName: string; email: string }

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations("audit"))("title") };
}

/** Who changed what, when, and from which request (docs/modules/audit/workflows.md). Admins only. */
export default async function AuditPage({ params, searchParams }: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { locale } = await params;
  const query = await searchParams;
  const me = await requireMe(locale);
  if (!can(me, "audit.log.view")) notFound();
  const t = await getTranslations("audit");
  const token = await accessToken();

  const one = (key: string) => (typeof query[key] === "string" ? (query[key] as string) : undefined);
  const filters = readFilters(one);
  const cursor = one("cursor");
  const validCursor = cursor && cursor.length <= 64 ? cursor : null;
  const api = new URLSearchParams({ ...toApi(filters), limit: "50", ...(validCursor ? { cursor: validCursor } : {}) });

  const [entries, actions, staff] = await Promise.all([
    apiFetch<{ items: AuditEntry[]; nextCursor: string | null }>(`/api/v1/audit/entries?${api}`, { token }),
    apiFetch<AuditAction[]>("/api/v1/audit/actions", { token }),
    can(me, "identity.user.view") ? apiFetch<{ items: StaffUser[] }>("/api/v1/identity/users?limit=100", { token }) : null,
  ]);

  return (
    <div className="flex flex-col">
      <PageHeader crumbs={[{ label: t("title") }]} title={t("title")} description={t("lead")} />
      <div className="flex flex-col gap-3">
        {one("exportError") ? <Alert kind="error">{t("exportFailed")}</Alert> : null}
        {!entries.body.success ? <Alert kind="error">{entries.body.message}</Alert> : null}
        <AuditLog locale={locale} entries={entries.body.data?.items ?? []} actions={actions.body.data ?? []}
          staff={(staff?.body.data?.items ?? []).map((u) => ({ id: u.id, fullName: u.fullName }))}
          filters={filters} cursor={validCursor} next={entries.body.data?.nextCursor ?? null} canExport={can(me, "audit.log.export")} />
      </div>
    </div>
  );
}
