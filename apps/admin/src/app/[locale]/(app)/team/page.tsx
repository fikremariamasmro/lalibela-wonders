import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getFormatter, getTranslations } from "next-intl/server";
import { InviteForm, UserActions } from "@/components/team/team-actions";
import { apiFetch } from "@/lib/api";
import { accessToken, can, requireMe } from "@/lib/session";

interface StaffUser { id: string; email: string; fullName: string; roles: string[]; status: string; twoFactorEnabled: boolean; lastSignInAtUtc: string | null }
interface Role { code: string; permissions: string[] }

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations("team"))("title") };
}

export default async function TeamPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const me = await requireMe(locale);
  if (!can(me, "identity.user.view")) notFound();
  const t = await getTranslations("team");
  const format = await getFormatter();
  const token = await accessToken();
  const [users, roles] = await Promise.all([
    apiFetch<{ items: StaffUser[] }>("/api/v1/identity/users?limit=100", { token }),
    apiFetch<Role[]>("/api/v1/identity/roles", { token }),
  ]);
  const manage = can(me, "identity.user.manage");
  const history = can(me, "audit.log.view");
  return (
    <div className="lw-stack">
      <h1>{t("title")}</h1>
      <div className="lw-table-wrap">
        <table className="lw-table">
          <caption className="lw-hint">{t("caption")}</caption>
          <thead>
            <tr><th scope="col">{t("name")}</th><th scope="col">{t("roles")}</th><th scope="col">{t("status")}</th><th scope="col">{t("twoFactor")}</th><th scope="col">{t("lastSignIn")}</th>{manage ? <th scope="col"><span className="lw-visually-hidden">{t("actions")}</span></th> : null}</tr>
          </thead>
          <tbody>
            {(users.body.data?.items ?? []).map((u) => (
              <tr key={u.id}>
                <td>
                  <strong>{u.fullName}</strong><br /><span className="lw-hint">{u.email}</span>
                  {history ? <><br /><a href={`/${locale}/audit?entityType=user&entityId=${u.id}`} aria-label={t("historyOf", { name: u.fullName })}>{t("history")}</a></> : null}
                </td>
                <td>{u.roles.map((r) => t(`role.${r}`)).join(", ")}</td>
                <td><span className={`lw-badge lw-badge-${u.status}`}>{t(`statusName.${u.status}`)}</span></td>
                <td>{u.twoFactorEnabled ? t("on") : t("off")}</td>
                <td>{u.lastSignInAtUtc ? format.dateTime(new Date(u.lastSignInAtUtc), { dateStyle: "medium" }) : t("never")}</td>
                {manage ? <td><UserActions id={u.id} status={u.status} isSelf={u.id === me.id} /></td> : null}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {manage ? <InviteForm roles={(roles.body.data ?? []).map((r) => r.code)} /> : null}
    </div>
  );
}
