import Link from "next/link";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { Bell, CalendarDays, Check, ChevronRight, Image as ImageIcon, Map, Newspaper, Plus, ShoppingBag, Upload, UserPlus } from "lucide-react";
import { Badge, StatCard } from "@lalibela/ui";
import { Alert } from "@/components/form-bits";
import { Crumbs } from "@/components/shell/page-header";
import { apiFetch } from "@/lib/api";
import type { Departure, RecordSummary } from "@/lib/catalog";
import { accessToken, can, requireMe } from "@/lib/session";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations("nav"))("home") };
}

const card = { background: "var(--card)", borderColor: "var(--border)" } as const;

/** Home, as BranaPay's: what is left before launch, the figures across the businesses, the modules and quick actions. */
export default async function Home({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const me = await requireMe(locale);
  const t = await getTranslations("home");
  const token = await accessToken();
  const catalog = can(me, "catalog.view");
  const media = can(me, "media.asset.view");
  const team = can(me, "identity.user.view");

  const [tours, destinations, departures, needsAlt, users, unread] = await Promise.all([
    catalog ? apiFetch<RecordSummary[]>("/api/v1/catalog/tours", { token }) : null,
    catalog ? apiFetch<RecordSummary[]>("/api/v1/catalog/destinations", { token }) : null,
    catalog ? apiFetch<Departure[]>("/api/v1/catalog/departures", { token }) : null,
    media ? apiFetch<{ total: number }>("/api/v1/media/assets?needsAlt=true&scope=travel&page=1&pageSize=1", { token }) : null,
    team ? apiFetch<{ items: unknown[] }>("/api/v1/identity/users?limit=100", { token }) : null,
    apiFetch<{ unread: number }>("/api/v1/notifications/inbox/unread-count", { token }),
  ]);
  const published = (r: typeof tours) => (r?.body.data ?? []).filter((x) => x.status === "published").length;
  const upcoming = (departures?.body.data ?? []).filter((d) => d.status !== "cancelled").length;
  const altCount = needsAlt?.body.data?.total ?? 0;
  const unreadCount = unread.body.data?.unread ?? 0;

  const steps = [
    catalog && { done: published(destinations) > 0, key: "destination", href: "/travel/destinations" },
    catalog && { done: published(tours) > 0, key: "tour", href: "/travel/tours" },
    catalog && { done: upcoming > 0, key: "departure", href: "/travel/departures" },
    media && { done: altCount === 0, key: "alt", href: "/travel/photos?needsAlt=true" },
    team && { done: (users?.body.data?.items.length ?? 0) > 1, key: "team", href: "/team" },
    { done: me.twoFactorEnabled, key: "twoFactor", href: "/account?tab=security" },
  ].filter(Boolean) as { done: boolean; key: string; href: string }[];
  const done = steps.filter((s) => s.done).length;
  const next = steps.findIndex((s) => !s.done);

  const modules = [
    { key: "travel", icon: Map, live: true },
    { key: "shop", icon: ShoppingBag, live: false },
    { key: "news", icon: Newspaper, live: false },
  ] as const;
  const actions = [
    catalog && can(me, "catalog.edit") && { key: "newTour", href: "/travel/tours?new=1", icon: Plus },
    media && can(me, "media.asset.manage") && { key: "upload", href: "/travel/photos?upload=1", icon: Upload },
    team && can(me, "identity.user.manage") && { key: "invite", href: "/team?invite=1", icon: UserPlus },
  ].filter(Boolean) as { key: string; href: string; icon: typeof Plus }[];

  return (
    <div className="flex min-w-0 flex-col gap-5">
      <Crumbs crumbs={[{ label: t("title") }]} />
      {me.twoFactorEnabled && me.recoveryCodesRemaining <= 3 ? <Alert kind="info">{t("fewRecoveryCodes", { count: me.recoveryCodesRemaining })}</Alert> : null}

      {done < steps.length ? (
        <section className="overflow-hidden rounded-2xl border" style={card} aria-labelledby="launch-title">
          <div className="flex items-center justify-between gap-3 px-5 pt-5">
            <h2 id="launch-title" style={{ margin: 0, fontSize: 15, fontWeight: 700 }}>{t("launch.title")}</h2>
            <span style={{ fontSize: 12, color: "var(--muted-foreground)" }}>{t("launch.progress", { done, total: steps.length })}</span>
          </div>
          <div className="mx-5 mt-3 h-1.5 overflow-hidden rounded-full" style={{ background: "var(--muted)" }} role="progressbar" aria-valuenow={done} aria-valuemax={steps.length} aria-label={t("launch.title")}>
            <div className="h-full rounded-full" style={{ width: `${(done / steps.length) * 100}%`, background: "var(--lw-accent)" }} />
          </div>
          <ol className="mt-3 flex flex-col px-2 pb-3" style={{ listStyle: "none", margin: 0 }}>
            {steps.map((s, i) => (
              <li key={s.key}>
                <Link href={`/${locale}${s.href}`} className="flex items-center gap-3 rounded-xl px-3 py-2.5 transition-colors hover:bg-[var(--muted)]"
                  style={{ textDecoration: "none", color: "var(--foreground)", background: i === next ? "color-mix(in srgb, var(--lw-accent) 9%, transparent)" : undefined }}>
                  <span className="flex size-7 shrink-0 items-center justify-center rounded-full"
                    style={s.done ? { background: "#2f8f4e", color: "#fff" } : { border: `1.5px solid ${i === next ? "var(--primary)" : "var(--border)"}`, color: i === next ? "var(--primary)" : "var(--muted-foreground)", fontSize: 12, fontWeight: 700 }}>
                    {s.done ? <Check className="size-4" aria-hidden /> : i + 1}
                  </span>
                  <span className="flex min-w-0 flex-1 flex-col">
                    <span style={{ fontSize: 13.5, fontWeight: 600, color: s.done ? "var(--muted-foreground)" : "var(--foreground)" }}>{t(`launch.${s.key}`)}</span>
                    {!s.done ? <span style={{ fontSize: 12, color: "var(--muted-foreground)" }}>{t(`launch.${s.key}Hint`)}</span> : null}
                  </span>
                  {!s.done ? <ChevronRight aria-hidden className="size-4" style={{ color: "var(--muted-foreground)" }} /> : null}
                </Link>
              </li>
            ))}
          </ol>
        </section>
      ) : null}

      <div className="grid gap-4" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))" }}>
        {catalog ? <StatCard label={t("stats.tours")} value={published(tours)} sublabel={t("stats.toursHint", { count: tours?.body.data?.length ?? 0 })} color="blue" icon={<Map className="size-5" />} href={`/${locale}/travel/tours`} /> : null}
        {catalog ? <StatCard label={t("stats.departures")} value={upcoming} sublabel={t("stats.departuresHint")} color="amber" icon={<CalendarDays className="size-5" />} href={`/${locale}/travel/departures`} /> : null}
        {media ? <StatCard label={t("stats.alt")} value={altCount} sublabel={t("stats.altHint")} color={altCount > 0 ? "red" : "green"} icon={<ImageIcon className="size-5" />} href={`/${locale}/travel/photos?needsAlt=true`} /> : null}
        <StatCard label={t("stats.unread")} value={unreadCount} sublabel={t("stats.unreadHint")} color="violet" icon={<Bell className="size-5" />} href={`/${locale}/notifications?show=unread`} />
      </div>

      <section className="flex flex-col gap-3" aria-labelledby="modules-title">
        <h2 id="modules-title" style={{ margin: 0, fontSize: 15, fontWeight: 700 }}>{t("modules")}</h2>
        <div className="grid gap-4" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))" }}>
          {modules.map((m) => (
            <Link key={m.key} href={`/${locale}/${m.key}`} className="flex items-start gap-4 rounded-2xl border p-5 transition-shadow hover:shadow-md" style={{ ...card, textDecoration: "none", color: "var(--foreground)" }}>
              <span className="flex size-11 shrink-0 items-center justify-center rounded-xl" style={{ background: m.live ? "var(--primary)" : "var(--secondary)", color: m.live ? "#fff" : "var(--primary)" }}><m.icon className="size-5" aria-hidden /></span>
              <span className="flex min-w-0 flex-1 flex-col gap-1">
                <span className="flex items-center gap-2"><strong style={{ fontSize: 14 }}>{t(`module.${m.key}`)}</strong>
                  <Badge label={m.live ? t("live") : t("planned")} variant={m.live ? "success" : "neutral"} dot /></span>
                <span style={{ fontSize: 12.5, color: "var(--muted-foreground)", lineHeight: 1.5 }}>{t(`module.${m.key}Hint`)}</span>
              </span>
            </Link>
          ))}
        </div>
      </section>

      {actions.length ? (
        <div className="grid gap-4" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))" }}>
          {actions.map((a) => (
            <Link key={a.key} href={`/${locale}${a.href}`} className="flex items-center gap-3 rounded-2xl border p-4 transition-shadow hover:shadow-md" style={{ ...card, textDecoration: "none", color: "var(--foreground)" }}>
              <span className="flex size-9 items-center justify-center rounded-lg" style={{ background: "var(--secondary)", color: "var(--primary)" }}><a.icon className="size-4" aria-hidden /></span>
              <strong style={{ fontSize: 13.5 }}>{t(`actions.${a.key}`)}</strong>
            </Link>
          ))}
        </div>
      ) : null}
    </div>
  );
}
