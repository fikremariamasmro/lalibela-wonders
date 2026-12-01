import { getTranslations, setRequestLocale } from "next-intl/server";
import { HomePlaceholder } from "@lalibela/ui";
import { whatsappUrl } from "@lalibela/site-config";

/** Placeholder home until this app's real pages land (implementation plan): the brand, what is coming, and the way to the other sites. */
export default async function Home({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("home");
  return <HomePlaceholder home={{
    eyebrow: t("eyebrow"), title: t("title"), highlight: t("highlight"), lead: t("lead"),
    primary: { href: whatsappUrl(), label: t("cta") },
    secondary: { href: "#highlights", label: t("secondary") },
    featuresTitle: t("featuresTitle"), featuresLead: t("featuresLead"),
    features: [
      { icon: "church", title: t("f1Title"), text: t("f1Text") },
      { icon: "festival", title: t("f2Title"), text: t("f2Text") },
      { icon: "guide", title: t("f3Title"), text: t("f3Text") },
    ],
    facts: [
      { value: t("fact1Value"), label: t("fact1Label") },
      { value: t("fact2Value"), label: t("fact2Label") },
      { value: t("fact3Value"), label: t("fact3Label") },
    ],
    strip: { title: t("stripTitle"), text: t("stripText"), href: whatsappUrl(), label: t("stripCta") },
  }} />;
}
