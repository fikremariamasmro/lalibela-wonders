import { getTranslations } from "next-intl/server";

/** Signing in, invitations and password resets: one centred card, no navigation. */
export default async function AuthLayout({ children }: { children: React.ReactNode }) {
  const t = await getTranslations("meta");
  return (
    <main id="main" className="lw-auth">
      <p className="lw-brand">{t("title")}</p>
      <div className="lw-card">{children}</div>
    </main>
  );
}
