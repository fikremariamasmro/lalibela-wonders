import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { Alert } from "@/components/form-bits";
import { PageHeader } from "@/components/shell/page-header";
import { TeamTable, type StaffUser } from "@/components/team/team-actions";
import { apiFetch } from "@/lib/api";
import { accessToken, can, requireMe } from "@/lib/session";

interface Role { code: string; permissions: string[] }

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations("team"))("title") };
}

export default async function TeamPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const me = await requireMe(locale);
  if (!can(me, "identity.user.view")) notFound();
  const t = await getTranslations("team");
  const token = await accessToken();
  const [users, roles] = await Promise.all([
    apiFetch<{ items: StaffUser[] }>("/api/v1/identity/users?limit=100", { token }),
    apiFetch<Role[]>("/api/v1/identity/roles", { token }),
  ]);
  return (
    <div>
      <PageHeader crumbs={[{ label: t("title") }]} title={t("title")} description={t("caption")} />
      {!users.body.success ? <Alert kind="error">{users.body.message}</Alert> : null}
      <TeamTable locale={locale} users={users.body.data?.items ?? []} roles={(roles.body.data ?? []).map((r) => r.code)} meId={me.id}
        canManage={can(me, "identity.user.manage")} canHistory={can(me, "audit.log.view")} />
    </div>
  );
}
