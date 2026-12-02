import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { apiUrl, type Locale } from "@lalibela/site-config";
import { ReviewForm } from "@/components/review-form";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ locale: string; token: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "reviews" });
  // A personal page: never indexed, never cached by search engines.
  return { title: t("pageTitle"), robots: { index: false, follow: false } };
}

/** The traveller's review page, from the link in their review email. */
export default async function ReviewPage({ params }: Props) {
  const { locale: raw, token } = await params;
  const locale = raw as Locale;
  setRequestLocale(locale);
  const t = await getTranslations("reviews");
  const safe = /^[A-Za-z0-9_-]{43}$/.test(token) ? token : null;
  const response = safe ? await fetch(`${apiUrl()}/api/v1/public/bookings/reviews/link/${safe}`, { cache: "no-store", headers: { Accept: "application/json" } }).catch(() => null) : null;
  const link = response?.ok ? ((await response.json()) as { data?: { displayName: string; tourTitle: string | null; country: string | null } }).data ?? null : null;
  return (
    <>
      <section className="lw-page-head">
        <div className="lw-container">
          <h1>{link ? t("heading", { name: link.displayName.split(" ")[0] ?? "" }) : t("goneTitle")}</h1>
          <p>{link ? (link.tourTitle ? t("leadTour", { tour: link.tourTitle }) : t("lead")) : t("gone")}</p>
        </div>
      </section>
      {link ? (
        <section className="lw-band lw-band-tight">
          <div className="lw-container lw-narrow">
            <ReviewForm locale={locale} token={safe!} name={link.displayName} country={link.country} />
          </div>
        </section>
      ) : null}
    </>
  );
}
