import Link from "next/link";
import { getTranslations } from "next-intl/server";
import type { Metadata } from "next";
import { CalendarCheck, CalendarDays, Inbox, Map, MapPin, Send, Sparkles } from "lucide-react";
import { Badge, StatCard } from "@lalibela/ui";
import { apiFetch } from "@/lib/api";
import type { Departure, RecordSummary } from "@/lib/catalog";
import type { BookingCounts, BookingSummary } from "@/lib/bookings";
import { accessToken, can, requireMe } from "@/lib/session";

type Attention = { href: string; text: string };

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations("nav"))("travel") };
}

/** Tours & Travel's overview tab: the catalogue's figures, the next departures, what needs attention and what comes next. */
export default async function TravelOverview({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const me = await requireMe(locale);
  const t = await getTranslations("dashboard");
  const token = await accessToken();
  const catalog = can(me, "catalog.view");
  const media = can(me, "media.asset.view");

  const bookings = can(me, "bookings.view");
  const [tours, destinations, festivals, departures, needsAlt, counts, latest] = await Promise.all([
    catalog ? apiFetch<RecordSummary[]>("/api/v1/catalog/tours", { token }) : null,
    catalog ? apiFetch<RecordSummary[]>("/api/v1/catalog/destinations", { token }) : null,
    catalog ? apiFetch<RecordSummary[]>("/api/v1/catalog/festivals", { token }) : null,
    catalog ? apiFetch<Departure[]>("/api/v1/catalog/departures", { token }) : null,
    media ? apiFetch<{ total: number }>("/api/v1/media/assets?needsAlt=true&scope=travel&page=1&pageSize=1", { token }) : null,
    bookings ? apiFetch<BookingCounts>("/api/v1/bookings/bookings/summary", { token }) : null,
    bookings ? apiFetch<{ items: BookingSummary[]; total: number }>("/api/v1/bookings/bookings?status=open&page=1&pageSize=6", { token }) : null,
  ]);
  const c = counts?.body.data;
  const tb = await getTranslations("bookings");
  const list = (r: typeof tours) => r?.body.data ?? [];
  const published = (r: typeof tours) => list(r).filter((x) => x.status === "published").length;
  const upcoming = (departures?.body.data ?? []).filter((d) => d.status !== "cancelled");
  const altCount = needsAlt?.body.data?.total ?? 0;

  const attention: Attention[] = [];
  for (const [kind, r] of [["tours", tours], ["destinations", destinations], ["festivals", festivals]] as const) {
    for (const x of list(r)) {
      if (x.status === "published" && Object.values(x.locales).includes("draft"))
        attention.push({ href: `/${locale}/travel/${kind}/${x.id}`, text: t("needsTranslation", { name: x.heading ?? "" }) });
      else if (x.status === "draft" && x.locales.en === "reviewed")
        attention.push({ href: `/${locale}/travel/${kind}/${x.id}`, text: t("readyToCheck", { name: x.heading ?? "" }) });
    }
  }
  if (altCount > 0) attention.push({ href: `/${locale}/travel/photos?needsAlt=true`, text: t("imagesNeedAlt", { count: altCount }) });

  const card = { background: "var(--card)", borderColor: "var(--border)" } as const;
  return (
    <div className="flex min-w-0 flex-col gap-4">
      {c ? (
        <div className="grid gap-4" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))" }}>
          <StatCard label={tb("stat.open")} value={c.openEnquiries} sublabel={tb("stat.newToday", { count: c.newToday })} color="amber" icon={<Inbox className="size-5" />} href={`/${locale}/travel/enquiries`} />
          <StatCard label={tb("stat.quoted")} value={c.byStatus.quoted ?? 0} sublabel={tb("stat.awaitingDeposit")} color="violet" icon={<Send className="size-5" />} href={`/${locale}/travel/enquiries?status=quoted`} />
          <StatCard label={tb("stat.booked")} value={(c.byStatus.deposit_paid ?? 0) + (c.byStatus.confirmed ?? 0)} sublabel={tb("stat.toConfirm", { count: c.byStatus.deposit_paid ?? 0 })} color="green" icon={<CalendarCheck className="size-5" />} href={`/${locale}/travel/bookings`} />
          <StatCard label={tb("stat.departing")} value={c.departuresNext30Days} sublabel={tb("stat.next30")} color="blue" icon={<CalendarDays className="size-5" />} href={`/${locale}/travel/bookings?sort=start`} />
        </div>
      ) : null}
      {catalog ? (
        <div className="grid gap-4" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))" }}>
          <StatCard label={t("tours")} value={list(tours).length} sublabel={t("published", { count: published(tours) })} color="blue" icon={<Map className="size-5" />} href={`/${locale}/travel/tours`} />
          <StatCard label={t("destinations")} value={list(destinations).length} sublabel={t("published", { count: published(destinations) })} color="green" icon={<MapPin className="size-5" />} href={`/${locale}/travel/destinations`} />
          <StatCard label={t("festivals")} value={list(festivals).length} sublabel={t("published", { count: published(festivals) })} color="violet" icon={<Sparkles className="size-5" />} href={`/${locale}/travel/festivals`} />
          <StatCard label={t("departures")} value={upcoming.length} sublabel={t("upcoming")} color="amber" icon={<CalendarDays className="size-5" />} href={`/${locale}/travel/departures`} />
        </div>
      ) : null}
      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        {catalog ? (
          <section className="flex flex-col gap-3 rounded-2xl border p-5" style={card}>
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
        <div className="flex flex-col gap-4">
          <section className="flex flex-col gap-3 rounded-2xl border p-5" style={card}>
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
          {latest ? (
            <section className="flex flex-col gap-3 rounded-2xl border p-5" style={card}>
              <h2 style={{ margin: 0, fontSize: 15, fontWeight: 700 }}>{tb("latest")}</h2>
              {(latest.body.data?.items ?? []).length === 0 ? <p style={{ margin: 0, fontSize: 13, color: "var(--muted-foreground)" }}>{tb("empty.enquiries")}</p> : (
                <ul className="flex flex-col" style={{ listStyle: "none", margin: 0, padding: 0 }}>
                  {latest.body.data!.items.map((e) => (
                    <li key={e.id} style={{ borderBottom: "1px solid var(--border)" }}>
                      <Link href={`/${locale}/travel/enquiries/${e.id}`} className="flex items-center justify-between gap-3 py-2.5" style={{ fontSize: 13, color: "var(--foreground)", textDecoration: "none" }}>
                        <span className="flex min-w-0 flex-col"><span className="truncate" style={{ fontWeight: 600 }}>{e.name}</span>
                          <span className="truncate" style={{ fontSize: 12, color: "var(--muted-foreground)" }}>{e.tourTitle ?? (e.source === "web_builder" ? tb("customTrip") : tb("privateTrip"))}</span></span>
                        <Badge label={tb(`status.${e.status}`)} variant={e.status === "enquiry" ? "info" : "warning"} />
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          ) : null}
        </div>
      </div>
    </div>
  );
}
