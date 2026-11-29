import { getTranslations, setRequestLocale } from "next-intl/server";
import { appUrl, type Locale } from "@lalibela/site-config";

/** Placeholder home until the admin app's real pages land (implementation plan, Phase 1). */
export default async function Home({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("home");
  return (
    <section className="lw-hero">
      <h1>{t("title")}</h1>
      <p>{t("lead")}</p>
      <p className="lw-actions">
        <a className="lw-button" href={appUrl("web", locale as Locale)}>{t("cta")}</a>
        <a className="lw-button lw-button-quiet" href={appUrl("shop", locale as Locale)}>{t("secondary")}</a>
      </p>
    </section>
  );
}
