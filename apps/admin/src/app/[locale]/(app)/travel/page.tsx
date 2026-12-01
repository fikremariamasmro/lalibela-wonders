import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { StatCard } from "@lalibela/ui";
import { Alert } from "@/components/form-bits";
import { PageHeader } from "@/components/shell/page-header";
import { apiFetch } from "@/lib/api";
import type { Departure, RecordSummary } from "@/lib/catalog";
import { accessToken, can, requireMe } from "@/lib/session";

type Attention = { href: string; text: string };

/** What needs attention today: the catalogue's state, the next departures, images without alt text. */
export default async function Dashboard({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const me = await requireMe(locale);
  const t = await getTranslations("dashboard");
  const token = await accessToken();
  const catalog = can(me, "catalog.view");
  const media = can(me, "media.asset.view");

  const [tours, destinations, festivals, departures, needsAlt] = await Promise.all([
    catalog ? apiFetch<RecordSummary[]>("/api/v1/catalog/tours", { token }) : null,
    catalog ? apiFetch<RecordSummary[]>("/api/v1/catalog/destinations", { token }) : null,
    catalog ? apiFetch<RecordSummary[]>("/api/v1/catalog/festivals", { token }) : null,
    catalog ? apiFetch<Departure[]>("/api/v1/catalog/departures", { token }) : null,
    media ? apiFetch<{ items: unknown[]; nextCursor: string | null }>("/api/v1/media/assets?needsAlt=true&limit=100", { token }) : null,
  ]);
  const list = (r: typeof tours) => r?.body.data ?? [];
  const published = (r: typeof tours) => list(r).filter((x) => x.status === "published").length;
  const upcoming = (departures?.body.data ?? []).filter((d) => d.status !== "cancelled");
  const altCount = needsAlt?.body.data?.items.length ?? 0;

  const attention: Attention[] = [];
  for (const [kind, r] of [["tours", tours], ["destinations", destinations], ["festivals", festivals]] as const) {
    for (const x of list(r)) {
      if (x.status === "published" && Object.values(x.locales).includes("draft"))
        attention.push({ href: `/${locale}/travel/${kind}/${x.id}`, text: t("needsTranslation", { name: x.heading ?? "" }) });
      else if (x.status === "draft" && x.locales.en === "reviewed")
        attention.push({ href: `/${locale}/travel/${kind}/${x.id}`, text: t("readyToCheck", { name: x.heading ?? "" }) });
    }
  }
  if (altCount > 0) attention.push({ href: `/${locale}/media?needsAlt=true`, text: t("imagesNeedAlt", { count: altCount }) });

  const hour = new Date().getHours();
  const greeting = hour < 12 ? t("morning") : hour < 18 ? t("afternoon") : t("evening");
  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={`${greeting}, ${me.fullName.split(" ")[0]}`} description={t("lead")} />
      {me.twoFactorEnabled && me.recoveryCodesRemaining <= 3 ? <Alert kind="info">{t("fewRecoveryCodes", { count: me.recoveryCodesRemaining })}</Alert> : null}
      {catalog || media ? (
        <div className="stat-grid">
          {catalog ? <StatCard label={t("tours")} value={list(tours).length} sublabel={t("published", { count: published(tours) })} color="blue" href={`/${locale}/travel/tours`} /> : null}
          {catalog ? <StatCard label={t("destinations")} value={list(destinations).length} sublabel={t("published", { count: published(destinations) })} color="green" href={`/${locale}/travel/destinations`} /> : null}
          {catalog ? <StatCard label={t("festivals")} value={list(festivals).length} sublabel={t("published", { count: published(festivals) })} color="violet" href={`/${locale}/travel/festivals`} /> : null}
          {catalog ? <StatCard label={t("departures")} value={upcoming.length} sublabel={t("upcoming")} color="amber" href={`/${locale}/travel/departures`} /> : null}
          {media ? <StatCard label={t("needAlt")} value={altCount >= 100 ? "100+" : altCount} sublabel={t("needAltHint")} color={altCount > 0 ? "red" : "green"} href={`/${locale}/media?needsAlt=true`} /> : null}
        </div>
      ) : null}
      <div className="grid gap-5 lg:grid-cols-2">
        <section className="flex flex-col gap-3 rounded-2xl border p-5" style={{ background: "var(--card)", borderColor: "var(--border)" }}>
          <h2 style={{ margin: 0, fontSize: 15, fontWeight: 700 }}>{t("attention")}</h2>
          {attention.length === 0 ? <p style={{ margin: 0, fontSize: 13, color: "var(--muted-foreground)" }}>{t("allClear")}</p> : (
            <ul className="flex flex-col" style={{ listStyle: "none", margin: 0, padding: 0 }}>
              {attention.slice(0, 8).map((a) => (
                <li key={a.href + a.text} style={{ borderBottom: "1px solid var(--border)" }}>
                  <Link href={a.href} className="flex items-center gap-3 py-2.5 hover:underline" style={{ fontSize: 13, color: "var(--foreground)", textDecoration: "none" }}>
                    <span aria-hidden style={{ width: 8, height: 8, borderRadius: 4, background: "var(--lw-accent)", flex: "none" }} />{a.text}
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
        {catalog ? (
          <section className="flex flex-col gap-3 rounded-2xl border p-5" style={{ background: "var(--card)", borderColor: "var(--border)" }}>
            <h2 style={{ margin: 0, fontSize: 15, fontWeight: 700 }}>{t("nextDepartures")}</h2>
            {upcoming.length === 0 ? <p style={{ margin: 0, fontSize: 13, color: "var(--muted-foreground)" }}>{t("noDepartures")}</p> : (
              <ul className="flex flex-col" style={{ listStyle: "none", margin: 0, padding: 0 }}>
                {upcoming.slice(0, 6).map((d) => (
                  <li key={d.id} style={{ borderBottom: "1px solid var(--border)" }}>
                    <Link href={`/${locale}/travel/tours/${d.tourId}`} className="flex items-center justify-between gap-3 py-2.5" style={{ fontSize: 13, color: "var(--foreground)", textDecoration: "none" }}>
                      <span className="flex flex-col"><span style={{ fontWeight: 600 }}>{d.tourTitle ?? d.tourCode}</span>
                        <span style={{ fontSize: 12, color: "var(--muted-foreground)" }}>{new Date(`${d.startDate}T00:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" })}</span></span>
                      <span style={{ fontSize: 12, color: "var(--muted-foreground)", fontVariantNumeric: "tabular-nums" }}>{t("seats", { held: d.seatsHeld, seats: d.seats })}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>
        ) : null}
      </div>
    </div>
  );
}
