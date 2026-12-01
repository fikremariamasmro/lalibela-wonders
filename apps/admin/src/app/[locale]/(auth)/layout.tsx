import { getTranslations } from "next-intl/server";
import { CalendarDays, Images, Languages, Lock, Map, ShieldCheck } from "lucide-react";
import { BrandLockup, BrandMark } from "@lalibela/ui";

/** Signing in, invitations and password resets: the brand beside the form on wide screens, above it on phones. */
export default async function AuthLayout({ children }: { children: React.ReactNode }) {
  const t = await getTranslations("auth.brand");
  const points = [
    { icon: Map, text: t("tours") },
    { icon: CalendarDays, text: t("departures") },
    { icon: Images, text: t("media") },
    { icon: Languages, text: t("languages") },
    { icon: ShieldCheck, text: t("secure") },
  ];
  return (
    <div className="lw-auth">
      <aside className="lw-auth-brand" aria-label="Lalibela Wonders">
        <BrandLockup size={52} tone="light" subtitle={t("console")} />
        <div className="flex flex-col gap-6" style={{ maxWidth: 400 }}>
          <p className="lw-auth-tagline">{t("tagline")}</p>
          <ul className="flex flex-col gap-4" style={{ listStyle: "none", margin: 0, padding: 0 }}>
            {points.map(({ icon: Icon, text }) => (
              <li key={text} className="flex items-start gap-3" style={{ fontSize: 14, lineHeight: 1.5 }}>
                <span className="flex shrink-0 items-center justify-center" style={{ width: 28, height: 28, borderRadius: 8, background: "rgba(224,161,6,0.18)", color: "var(--lw-accent)" }}>
                  <Icon className="size-4" aria-hidden />
                </span>
                <span style={{ opacity: 0.92, paddingTop: 3 }}>{text}</span>
              </li>
            ))}
          </ul>
        </div>
        <p style={{ margin: 0, fontSize: 12, opacity: 0.6 }}>© {new Date().getFullYear()} Lalibela Wonders Tours</p>
      </aside>
      <main id="main" className="lw-auth-main">
        <div className="lw-auth-top"><BrandMark size={40} title="" /><span className="lw-display" style={{ fontSize: 20, color: "var(--lw-primary)" }}>Lalibela <span style={{ color: "var(--lw-accent)" }}>Wonders</span></span></div>
        <section className="lw-auth-card">{children}</section>
        <footer className="lw-auth-footer"><Lock className="size-3" aria-hidden /><span>{t("footer")}</span></footer>
      </main>
    </div>
  );
}
