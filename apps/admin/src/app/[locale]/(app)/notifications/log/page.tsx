import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getFormatter, getTranslations } from "next-intl/server";
import { RetryDelivery, SendTestEmail } from "@/components/notifications/notification-actions";
import { apiFetch } from "@/lib/api";
import { accessToken, can, requireMe } from "@/lib/session";

interface Delivery { id: string; event: string; channel: string; recipient: string; status: string; attempts: number; lastResult: string | null; createdAtUtc: string; sentAtUtc: string | null }

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations("notifications"))("log") };
}

export default async function DeliveryLogPage({ params, searchParams }: { params: Promise<{ locale: string }>; searchParams: Promise<{ status?: string }> }) {
  const { locale } = await params;
  const { status } = await searchParams;
  const me = await requireMe(locale);
  if (!can(me, "notifications.delivery.view")) notFound();
  const t = await getTranslations("notifications");
  const format = await getFormatter();
  const filter = status && ["pending", "sent", "failed", "skipped"].includes(status) ? `&status=${status}` : "";
  const rows = (await apiFetch<{ items: Delivery[] }>(`/api/v1/notifications/deliveries?limit=100${filter}`, { token: await accessToken() })).body.data?.items ?? [];
  const manage = can(me, "notifications.delivery.manage");
  return (
    <div className="lw-stack">
      <h1>{t("log")}</h1>
      <nav aria-label={t("filter")} className="lw-row-actions">
        {["", "pending", "sent", "failed", "skipped"].map((s) => (
          <a key={s || "all"} className="lw-button lw-button-quiet lw-button-small" aria-current={(status ?? "") === s ? "page" : undefined}
            href={`/${locale}/notifications/log${s ? `?status=${s}` : ""}`}>{t(`statusFilter.${s || "all"}`)}</a>
        ))}
      </nav>
      {manage ? <SendTestEmail /> : null}
      <div className="lw-table-wrap">
        <table className="lw-table">
          <thead><tr><th scope="col">{t("when")}</th><th scope="col">{t("event")}</th><th scope="col">{t("recipient")}</th><th scope="col">{t("statusLabel")}</th><th scope="col">{t("result")}</th>{manage ? <th scope="col"><span className="lw-visually-hidden">{t("retry")}</span></th> : null}</tr></thead>
          <tbody>
            {rows.map((d) => (
              <tr key={d.id}>
                <td>{format.dateTime(new Date(d.createdAtUtc), { dateStyle: "short", timeStyle: "short" })}</td>
                <td>{d.event}<br /><span className="lw-hint">{t(`channel.${d.channel}`)}</span></td>
                <td>{d.recipient}</td>
                <td><span className={`lw-badge lw-badge-${d.status}`}>{t(`statusFilter.${d.status}`)}</span>{d.attempts > 1 ? <span className="lw-hint"> ×{d.attempts}</span> : null}</td>
                <td className="lw-hint">{d.lastResult}</td>
                {manage ? <td>{d.status === "failed" ? <RetryDelivery id={d.id} /> : null}</td> : null}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
