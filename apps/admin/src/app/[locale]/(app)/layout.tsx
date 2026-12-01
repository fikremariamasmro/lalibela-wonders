import { apiFetch } from "@/lib/api";
import { accessToken, requireMe } from "@/lib/session";
import { AppShell } from "@/components/shell/app-shell";

/** Every signed-in page: the admin shell. Anyone without a session is sent to sign in. */
export default async function AppLayout({ children, params }: { children: React.ReactNode; params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const me = await requireMe(locale);
  const unread = (await apiFetch<{ unread: number }>("/api/v1/notifications/inbox/unread-count", { token: await accessToken() })).body.data?.unread ?? 0;
  return (
    <AppShell locale={locale} me={{ fullName: me.fullName, email: me.email, permissions: me.permissions }} unread={unread}>
      {children}
    </AppShell>
  );
}
