import type { Metadata } from "next";
import { getFormatter, getTranslations } from "next-intl/server";
import { ChangePasswordForm, RevokeSessionButton, TwoFactorSection } from "@/components/account/account-actions";
import { apiFetch } from "@/lib/api";
import { accessToken, requireMe } from "@/lib/session";

interface Session { familyId: string; userAgent: string | null; ipAddress: string | null; startedAtUtc: string; lastUsedAtUtc: string; current: boolean }

/** "Chrome on Linux" from a user agent: enough to recognise a device, without the noise. */
function deviceName(ua: string | null): string | null {
  if (!ua) return null;
  const browser = /Edg\//.test(ua) ? "Edge" : /Firefox\//.test(ua) ? "Firefox" : /Chrome\//.test(ua) ? "Chrome" : /Safari\//.test(ua) ? "Safari" : null;
  const os = /iPhone|iPad/.test(ua) ? "iPhone" : /Android/.test(ua) ? "Android" : /Windows/.test(ua) ? "Windows" : /Mac OS X/.test(ua) ? "macOS" : /Linux/.test(ua) ? "Linux" : null;
  return browser && os ? `${browser} on ${os}` : browser ?? os ?? ua.slice(0, 60);
}

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations("account"))("title") };
}

export default async function AccountPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const me = await requireMe(locale);
  const t = await getTranslations("account");
  const format = await getFormatter();
  const sessions = (await apiFetch<Session[]>("/api/v1/identity/me/sessions", { token: await accessToken() })).body.data ?? [];
  return (
    <div className="lw-stack">
      <h1>{t("title")}</h1>
      <section className="lw-card lw-stack">
        <h2>{me.fullName}</h2>
        <p>{me.email}</p>
        <p>{t("roles")}: {me.roles.join(", ")}</p>
        {me.twoFactorEnabled ? <p>{t("recoveryLeft", { count: me.recoveryCodesRemaining })}</p> : null}
      </section>
      <section className="lw-card">
        <TwoFactorSection enabled={me.twoFactorEnabled} method={me.twoFactorMethod ?? null} policy={me.twoFactorPolicy ?? "required"}
          methods={me.twoFactorMethods ?? ["authenticator"]} />
      </section>
      <section className="lw-card lw-stack">
        <h2>{t("sessionsTitle")}</h2>
        <ul className="lw-list">
          {sessions.map((s) => (
            <li key={s.familyId}>
              <div>
                <strong title={s.userAgent ?? undefined}>{deviceName(s.userAgent) ?? t("unknownDevice")}</strong>
                <p className="lw-hint">{t("lastUsed", { when: format.dateTime(new Date(s.lastUsedAtUtc), { dateStyle: "medium", timeStyle: "short" }) })}{s.ipAddress ? ` · ${s.ipAddress}` : ""}</p>
              </div>
              {s.current ? <span className="lw-badge">{t("thisDevice")}</span> : <RevokeSessionButton familyId={s.familyId} />}
            </li>
          ))}
        </ul>
      </section>
      <section className="lw-card">
        <ChangePasswordForm />
      </section>
    </div>
  );
}
