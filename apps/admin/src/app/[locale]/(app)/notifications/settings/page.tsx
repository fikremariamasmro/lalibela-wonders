import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { PreferencesForm, PushToggle } from "@/components/notifications/notification-actions";
import { apiFetch } from "@/lib/api";
import { accessToken, requireMe } from "@/lib/session";

interface EventPreference { event: string; description: string; channels: { channel: string; enabled: boolean; default: boolean; locked: boolean }[] }

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations("notifications"))("settingsTitle") };
}

export default async function NotificationSettingsPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  await requireMe(locale);
  const t = await getTranslations("notifications");
  const token = await accessToken();
  const [preferences, key] = await Promise.all([
    apiFetch<EventPreference[]>("/api/v1/notifications/preferences", { token }),
    apiFetch<{ publicKey: string | null }>("/api/v1/notifications/push-key", { token }),
  ]);
  return (
    <div className="lw-stack">
      <h1>{t("settingsTitle")}</h1>
      <section className="lw-card"><PushToggle publicKey={key.body.data?.publicKey ?? null} /></section>
      <section className="lw-card lw-stack">
        <h2>{t("channelsTitle")}</h2>
        <p className="lw-hint">{t("channelsLead")}</p>
        <PreferencesForm events={preferences.body.data ?? []} channels={["in_app", "email", "push"]} />
      </section>
    </div>
  );
}
