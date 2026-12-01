import Link from "next/link";
import type { Metadata } from "next";
import { getFormatter, getTranslations } from "next-intl/server";
import { Bell, CalendarCheck, Inbox, KeyRound, Mail, Settings, ShieldCheck, ShoppingBag, UserPlus } from "lucide-react";
import { EmptyState } from "@lalibela/ui";
import { MarkAllRead, OpenNotification } from "@/components/notifications/notification-actions";
import { PageHeader } from "@/components/shell/page-header";
import { apiFetch } from "@/lib/api";
import { accessToken, can, requireMe } from "@/lib/session";

interface Item { id: string; event: string; title: string; body: string; link: string | null; createdAtUtc: string; readAtUtc: string | null }

/** An icon for the kind of event, from its code ("identity.sign_in.new_device"). */
function iconFor(event: string) {
  if (/password|two_factor|sign_in|security/.test(event)) return ShieldCheck;
  if (/invit|user/.test(event)) return UserPlus;
  if (/recovery|code/.test(event)) return KeyRound;
  if (/booking|departure/.test(event)) return CalendarCheck;
  if (/enquir|message/.test(event)) return Mail;
  if (/order|shop/.test(event)) return ShoppingBag;
  return Bell;
}

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations("notifications"))("title") };
}

/** The signed-in person's messages, newest first; All or Unread. */
export default async function NotificationsPage({ params, searchParams }: { params: Promise<{ locale: string }>; searchParams: Promise<{ show?: string }> }) {
  const { locale } = await params;
  const unreadOnly = (await searchParams).show === "unread";
  const me = await requireMe(locale);
  const t = await getTranslations("notifications");
  const format = await getFormatter();
  const inbox = (await apiFetch<{ items: Item[]; unread: number }>("/api/v1/notifications/inbox?limit=50", { token: await accessToken() })).body.data;
  const all = inbox?.items ?? [];
  const items = unreadOnly ? all.filter((i) => !i.readAtUtc) : all;
  const unread = inbox?.unread ?? 0;
  const tab = (href: string, label: string, current: boolean, count?: number) => (
    <Link href={href} aria-current={current ? "page" : undefined} className="inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 transition-colors"
      style={{ fontSize: 13, fontWeight: 600, textDecoration: "none", background: current ? "var(--card)" : "transparent", color: current ? "var(--foreground)" : "var(--muted-foreground)", boxShadow: current ? "0 1px 2px rgba(0,0,0,0.06)" : undefined }}>
      {label}{count ? <span className="rounded-full px-1.5" style={{ fontSize: 11, background: "var(--lw-accent)", color: "var(--lw-ink)" }}>{count}</span> : null}
    </Link>
  );
  return (
    <div className="flex flex-col">
      <PageHeader crumbs={[{ label: t("title") }]} title={t("title")} description={t("lead")}
        actions={<>
          {unread > 0 ? <MarkAllRead /> : null}
          {can(me, "notifications.delivery.view") ? <Link href={`/${locale}/notifications/log`} className="inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 hover:bg-[var(--muted)]" style={{ fontSize: 13, fontWeight: 600, borderColor: "var(--border)", textDecoration: "none", color: "var(--foreground)" }}>{t("log")}</Link> : null}
          <Link href={`/${locale}/account?tab=notifications`} aria-label={t("settings")} title={t("settings")} className="inline-flex size-9 items-center justify-center rounded-lg border hover:bg-[var(--muted)]" style={{ borderColor: "var(--border)", color: "var(--foreground)" }}><Settings className="size-4" /></Link>
        </>} />
      <section className="overflow-hidden rounded-2xl border" style={{ background: "var(--card)", borderColor: "var(--border)" }}>
        <nav aria-label={t("title")} className="flex items-center gap-1 border-b px-3 py-2" style={{ borderColor: "var(--border)", background: "var(--muted)" }}>
          {tab(`/${locale}/notifications`, t("all"), !unreadOnly)}
          {tab(`/${locale}/notifications?show=unread`, t("unread"), unreadOnly, unread)}
        </nav>
        {items.length === 0 ? (
          <div className="p-6"><EmptyState title={unreadOnly ? t("noUnread") : t("emptyTitle")} description={t("empty")} /></div>
        ) : (
          <ul style={{ listStyle: "none", margin: 0, padding: 0 }}>
            {items.map((item, i) => {
              const Icon = iconFor(item.event);
              return (
                <li key={item.id} style={{ borderTop: i ? "1px solid var(--border)" : undefined }}>
                  <OpenNotification id={item.id} link={item.link} read={item.readAtUtc !== null} icon={<Icon className="size-4" aria-hidden />}
                    time={<time dateTime={item.createdAtUtc} title={format.dateTime(new Date(item.createdAtUtc), { dateStyle: "medium", timeStyle: "short" })}>{format.relativeTime(new Date(item.createdAtUtc))}</time>}>
                    <span style={{ fontSize: 13.5, fontWeight: item.readAtUtc ? 500 : 700, color: "var(--foreground)" }}>{item.title}</span>
                    <span className="line-clamp-2" style={{ fontSize: 13, color: "var(--muted-foreground)", lineHeight: 1.45 }}>{item.body}</span>
                  </OpenNotification>
                </li>
              );
            })}
          </ul>
        )}
      </section>
      <p className="mt-3 flex items-center gap-1.5" style={{ fontSize: 12, color: "var(--muted-foreground)" }}><Inbox className="size-3.5" aria-hidden />{t("kept")}</p>
    </div>
  );
}
