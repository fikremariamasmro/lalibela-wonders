import { redirect } from "next/navigation";

/** Notification settings live on My account, as in BranaPay. */
export default async function NotificationSettingsPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  redirect(`/${locale}/account?tab=notifications`);
}
