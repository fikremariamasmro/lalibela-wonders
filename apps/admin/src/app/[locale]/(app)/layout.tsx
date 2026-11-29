import { getTranslations } from "next-intl/server";
import { SignOutButton } from "@/components/account/account-actions";
import { can, requireMe } from "@/lib/session";

/** Every signed-in page: the admin navigation. Anyone without a session is sent to sign in. */
export default async function AppLayout({ children, params }: { children: React.ReactNode; params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const me = await requireMe(locale);
  const t = await getTranslations("nav");
  return (
    <>
      <header className="lw-header">
        <a className="lw-skip" href="#main">{t("skip")}</a>
        <a className="lw-brand" href={`/${locale}`}>Lalibela Wonders</a>
        <nav aria-label={t("label")}>
          <ul>
            <li><a href={`/${locale}`}>{t("dashboard")}</a></li>
            {can(me, "identity.user.view") ? <li><a href={`/${locale}/team`}>{t("team")}</a></li> : null}
            <li><a href={`/${locale}/account`}>{t("account")}</a></li>
            <li><SignOutButton locale={locale} /></li>
          </ul>
        </nav>
      </header>
      <main id="main" className="lw-page">{children}</main>
    </>
  );
}
