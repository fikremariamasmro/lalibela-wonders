import { getTranslations } from "next-intl/server";
import { SignOutButton } from "@/components/account/account-actions";
import { apiFetch } from "@/lib/api";
import { accessToken, can, requireMe } from "@/lib/session";

/** Every signed-in page: the admin navigation. Anyone without a session is sent to sign in. */
export default async function AppLayout({ children, params }: { children: React.ReactNode; params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const me = await requireMe(locale);
  const t = await getTranslations("nav");
  const unread = (await apiFetch<{ unread: number }>("/api/v1/notifications/inbox/unread-count", { token: await accessToken() })).body.data?.unread ?? 0;
  return (
    <>
      <header className="lw-header">
        <a className="lw-skip" href="#main">{t("skip")}</a>
        <a className="lw-brand" href={`/${locale}`}>Lalibela Wonders</a>
        <nav aria-label={t("label")}>
          <ul>
            <li><a href={`/${locale}`}>{t("dashboard")}</a></li>
            {can(me, "identity.user.view") ? <li><a href={`/${locale}/team`}>{t("team")}</a></li> : null}
            {can(me, "catalog.view") ? <li><a href={`/${locale}/catalog/tours`}>{t("catalog")}</a></li> : null}
            {can(me, "media.asset.view") ? <li><a href={`/${locale}/media`}>{t("media")}</a></li> : null}
            {can(me, "audit.log.view") ? <li><a href={`/${locale}/audit`}>{t("audit")}</a></li> : null}
            <li>
              <a href={`/${locale}/notifications`} className="lw-bell" aria-label={unread > 0 ? t("notificationsUnread", { count: unread }) : t("notifications")}>
                <span aria-hidden="true">🔔</span>
                {unread > 0 ? <span className="lw-bell-count" aria-hidden="true">{unread > 99 ? "99+" : unread}</span> : null}
              </a>
            </li>
            <li><a href={`/${locale}/account`}>{t("account")}</a></li>
            <li><SignOutButton locale={locale} /></li>
          </ul>
        </nav>
      </header>
      <main id="main" className="lw-page">{children}</main>
    </>
  );
}
