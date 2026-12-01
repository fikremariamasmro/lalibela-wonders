import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { Section } from "@/components/kit";
import { PreferencesForm, PushToggle } from "@/components/notifications/notification-actions";
import { PageHeader } from "@/components/shell/page-header";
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
    <div className="flex flex-col">
      <PageHeader title={t("settingsTitle")} description={t("settingsLead")} />
      <div className="flex flex-col gap-5">
        <Section><PushToggle publicKey={key.body.data?.publicKey ?? null} /></Section>
        <Section title={t("channelsTitle")} description={t("channelsLead")}>
          <PreferencesForm events={preferences.body.data ?? []} channels={["in_app", "email", "push"]} />
        </Section>
      </div>
    </div>
  );
}
