import type { Metadata } from "next";
import { getFormatter, getTranslations } from "next-intl/server";
import { MarkAllRead, OpenNotification } from "@/components/notifications/notification-actions";
import { apiFetch } from "@/lib/api";
import { accessToken, can, requireMe } from "@/lib/session";

interface Item { id: string; event: string; title: string; body: string; link: string | null; createdAtUtc: string; readAtUtc: string | null }

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations("notifications"))("title") };
}

export default async function NotificationsPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const me = await requireMe(locale);
  const t = await getTranslations("notifications");
  const format = await getFormatter();
  const inbox = (await apiFetch<{ items: Item[]; unread: number }>("/api/v1/notifications/inbox?limit=50", { token: await accessToken() })).body.data;
  const items = inbox?.items ?? [];
  return (
    <div className="lw-stack">
      <div className="lw-title-row">
        <h1>{t("title")}</h1>
        <div className="lw-row-actions">
          <a className="lw-button lw-button-quiet lw-button-small" href={`/${locale}/notifications/settings`}>{t("settings")}</a>
          {can(me, "notifications.delivery.view") ? <a className="lw-button lw-button-quiet lw-button-small" href={`/${locale}/notifications/log`}>{t("log")}</a> : null}
          {inbox && inbox.unread > 0 ? <MarkAllRead /> : null}
        </div>
      </div>
      {items.length === 0 ? <p className="lw-hint">{t("empty")}</p> : (
        <ul className="lw-card flex flex-col gap-1" style={{ listStyle: "none", margin: 0, padding: 8 }}>
          {items.map((item) => (
            <li key={item.id}>
              <OpenNotification id={item.id} link={item.link} read={item.readAtUtc !== null}>
                <span style={{ fontSize: 13, fontWeight: item.readAtUtc ? 600 : 700 }}>{item.title}</span>
                <span style={{ fontSize: 13, color: "var(--muted-foreground)", lineHeight: 1.45 }}>{item.body}</span>
                <span style={{ fontSize: 11, color: "var(--muted-foreground)" }}>{format.relativeTime(new Date(item.createdAtUtc))}</span>
              </OpenNotification>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
