import type { Metadata } from "next";
import { getFormatter, getTranslations } from "next-intl/server";
import { KeyRound, Laptop, Smartphone } from "lucide-react";
import { Badge } from "@lalibela/ui";
import { ChangePasswordForm, RevokeSessionButton, TwoFactorSection } from "@/components/account/account-actions";
import { PreferencesForm, PushToggle } from "@/components/notifications/notification-actions";
import { Tabbed } from "@/components/shell/tabbed";
import { Section } from "@/components/kit";
import { PageHeader } from "@/components/shell/page-header";
import { apiFetch } from "@/lib/api";
import { accessToken, requireMe } from "@/lib/session";

interface EventPreference { event: string; description: string; channels: { channel: string; enabled: boolean; default: boolean; locked: boolean }[] }
interface Session { familyId: string; userAgent: string | null; ipAddress: string | null; startedAtUtc: string; lastUsedAtUtc: string; current: boolean }

/** "Chrome on Linux" from a user agent: enough to recognise a device, without the noise. */
function deviceName(ua: string | null): string | null {
  if (!ua) return null;
  const browser = /Edg\//.test(ua) ? "Edge" : /Firefox\//.test(ua) ? "Firefox" : /Chrome\//.test(ua) ? "Chrome" : /Safari\//.test(ua) ? "Safari" : null;
  const os = /iPhone|iPad/.test(ua) ? "iPhone" : /Android/.test(ua) ? "Android" : /Windows/.test(ua) ? "Windows" : /Mac OS X/.test(ua) ? "macOS" : /Linux/.test(ua) ? "Linux" : null;
  return browser && os ? `${browser} on ${os}` : browser ?? os ?? ua.slice(0, 60);
}

const initials = (name: string) => name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join("");

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations("account"))("title") };
}

/** The signed-in person: who they are, how they sign in, and where they're signed in. */
export default async function AccountPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const me = await requireMe(locale);
  const t = await getTranslations("account");
  const format = await getFormatter();
  const tn = await getTranslations("notifications");
  const token = await accessToken();
  const [sessionList, preferences, key] = await Promise.all([
    apiFetch<Session[]>("/api/v1/identity/me/sessions", { token }),
    apiFetch<EventPreference[]>("/api/v1/notifications/preferences", { token }),
    apiFetch<{ publicKey: string | null }>("/api/v1/notifications/push-key", { token }),
  ]);
  const sessions = sessionList.body.data ?? [];
  const when = (iso: string) => format.dateTime(new Date(iso), { dateStyle: "medium", timeStyle: "short" });
  const label = { fontSize: 11, fontWeight: 600, letterSpacing: "0.05em", textTransform: "uppercase", color: "var(--muted-foreground)" } as const;

  return (
    <div className="flex flex-col">
      <PageHeader crumbs={[{ label: t("title") }]} />
      <div className="grid items-start gap-5 lg:grid-cols-[300px_minmax(0,1fr)]">
        <aside className="flex flex-col gap-5 rounded-2xl border p-6 lg:sticky lg:top-4" style={{ background: "var(--card)", borderColor: "var(--border)" }}>
          <div className="flex flex-col items-center gap-3 text-center">
            <span className="flex size-20 items-center justify-center rounded-full lw-display" style={{ background: "var(--primary)", color: "#fff", fontSize: 28 }}>{initials(me.fullName)}</span>
            <div className="flex flex-col gap-0.5">
              <strong style={{ fontSize: 17 }}>{me.fullName}</strong>
              <span style={{ fontSize: 13, color: "var(--muted-foreground)", overflowWrap: "anywhere" }}>{me.email}</span>
            </div>
          </div>
          <dl className="flex flex-col gap-4" style={{ margin: 0, borderTop: "1px solid var(--border)", paddingTop: 16 }}>
            <div className="flex flex-col gap-1.5"><dt style={label}>{t("roles")}</dt>
              <dd className="flex flex-wrap gap-1.5" style={{ margin: 0 }}>{me.roles.map((r) => <Badge key={r} label={r} variant="default" />)}</dd></div>
            <div className="flex flex-col gap-1.5"><dt style={label}>{t("twoFactorTitle")}</dt>
              <dd style={{ margin: 0 }}><Badge label={me.twoFactorEnabled ? t(me.twoFactorMethod === "email" ? "viaEmail" : "viaApp") : t("off")} variant={me.twoFactorEnabled ? "success" : "neutral"} dot /></dd></div>
            {me.twoFactorEnabled ? (
              <div className="flex flex-col gap-1.5"><dt style={label}>{t("recoveryTitle")}</dt>
                <dd className="flex items-center gap-1.5" style={{ margin: 0, fontSize: 13 }}><KeyRound className="size-3.5" aria-hidden />{t("recoveryLeft", { count: me.recoveryCodesRemaining })}</dd></div>
            ) : null}
            <div className="flex flex-col gap-1.5"><dt style={label}>{t("sessionsTitle")}</dt><dd style={{ margin: 0, fontSize: 13 }}>{t("deviceCount", { count: sessions.length })}</dd></div>
          </dl>
        </aside>

        <Tabbed label={t("title")} idPrefix="account" tabs={[
          { key: "security", label: t("tabs.security"), content: (
        <div className="flex min-w-0 flex-col gap-5">
          <Section title={t("securityTitle")} description={t("securityLead")}>
            <TwoFactorSection enabled={me.twoFactorEnabled} method={me.twoFactorMethod ?? null} policy={me.twoFactorPolicy ?? "required"} methods={me.twoFactorMethods ?? ["authenticator"]} />
          </Section>
          <Section title={t("passwordTitle")} description={t("passwordLead")}><ChangePasswordForm /></Section>
          <Section title={t("sessionsTitle")} description={t("sessionsLead")}>
            <ul className="overflow-hidden rounded-xl border" style={{ listStyle: "none", margin: 0, padding: 0, borderColor: "var(--border)" }}>
              {sessions.map((s, i) => {
                const name = deviceName(s.userAgent) ?? t("unknownDevice");
                const Icon = /iPhone|Android/.test(name) ? Smartphone : Laptop;
                return (
                  <li key={s.familyId} className="flex flex-wrap items-center gap-3 px-4 py-3" style={{ borderTop: i ? "1px solid var(--border)" : undefined }}>
                    <span className="flex size-9 shrink-0 items-center justify-center rounded-lg" style={{ background: "var(--secondary)", color: "var(--primary)" }}><Icon className="size-4" aria-hidden /></span>
                    <div className="flex min-w-0 flex-1 flex-col">
                      <span className="flex items-center gap-2"><strong title={s.userAgent ?? undefined} style={{ fontSize: 13.5 }}>{name}</strong>{s.current ? <Badge label={t("thisDevice")} variant="success" dot /> : null}</span>
                      <span style={{ fontSize: 12, color: "var(--muted-foreground)" }}>{t("lastUsed", { when: when(s.lastUsedAtUtc) })}{s.ipAddress ? ` · ${s.ipAddress}` : ""} · {t("since", { when: when(s.startedAtUtc) })}</span>
                    </div>
                    {s.current ? null : <RevokeSessionButton familyId={s.familyId} />}
                  </li>
                );
              })}
            </ul>
          </Section>
        </div>
          ) },
          { key: "notifications", label: t("tabs.notifications"), content: (
            <div className="flex min-w-0 flex-col gap-5">
              <Section><PushToggle publicKey={key.body.data?.publicKey ?? null} /></Section>
              <Section title={tn("channelsTitle")} description={tn("channelsLead")}>
                <PreferencesForm events={preferences.body.data ?? []} channels={["in_app", "email", "push"]} />
              </Section>
            </div>
          ) },
        ]} />
      </div>
    </div>
  );
}
