import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { SendTestEmail } from "@/components/notifications/notification-actions";
import { DELIVERY_STATUSES, DeliveryLog, type Delivery } from "@/components/notifications/delivery-log";
import { PageHeader } from "@/components/shell/page-header";
import { apiFetch } from "@/lib/api";
import { accessToken, can, requireMe } from "@/lib/session";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations("notifications"))("log") };
}

/** Every email, push and in-admin message the system sent or tried to (docs/modules/notifications). */
export default async function DeliveryLogPage({ params, searchParams }: { params: Promise<{ locale: string }>; searchParams: Promise<{ status?: string }> }) {
  const { locale } = await params;
  const { status } = await searchParams;
  const me = await requireMe(locale);
  if (!can(me, "notifications.delivery.view")) notFound();
  const t = await getTranslations("notifications");
  const current = status && (DELIVERY_STATUSES as readonly string[]).includes(status) ? status : "";
  const rows = (await apiFetch<{ items: Delivery[] }>(`/api/v1/notifications/deliveries?limit=100${current ? `&status=${current}` : ""}`, { token: await accessToken() })).body.data?.items ?? [];
  const manage = can(me, "notifications.delivery.manage");
  return (
    <div className="flex flex-col">
      <PageHeader crumbs={[{ label: t("log") }]} title={t("log")} description={t("logLead")} actions={manage ? <SendTestEmail /> : undefined} />
      <DeliveryLog locale={locale} rows={rows} status={current} manage={manage} />
    </div>
  );
}
