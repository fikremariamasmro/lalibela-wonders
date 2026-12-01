"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTranslations } from "next-intl";
import { ChevronDown, Settings } from "lucide-react";
import { BrandMark } from "@lalibela/ui";
import { useStored } from "./use-stored";
import { isActive, navigationFor, type NavItem } from "./navigation";

const SETTINGS_OPEN_KEY = "lw-nav-settings-open";

function NavRow({ item, locale, collapsed, onNavigate }: { item: NavItem; locale: string; collapsed: boolean; onNavigate?: () => void }) {
  const t = useTranslations("nav");
  const active = isActive(item.href, usePathname(), locale);
  const Icon = item.icon;
  return (
    <Link href={`/${locale}${item.href}`} onClick={onNavigate} aria-current={active ? "page" : undefined} title={collapsed ? t(item.label) : undefined}
      data-active={active || undefined} className="sidebar-row flex w-full items-center gap-3 rounded-lg transition-colors duration-150"
      style={{ padding: collapsed ? "9px 12px" : "8px 12px", justifyContent: collapsed ? "center" : "flex-start" }}>
      <Icon aria-hidden className="size-[18px] shrink-0" strokeWidth={active ? 2.25 : 1.75} />
      {!collapsed && <span style={{ fontSize: 13.5, fontWeight: active ? 600 : 500, lineHeight: 1.3 }}>{t(item.label)}</span>}
    </Link>
  );
}

/** The admin's menu on deep brown, as BranaPay's: Home and the library, the businesses, and Settings at the foot. */
export function Sidebar({ locale, permissions, collapsed, fill = false, onToggleCollapse, onNavigate }: {
  locale: string; permissions: string[]; collapsed: boolean; fill?: boolean; onToggleCollapse?: () => void; onNavigate?: () => void;
}) {
  const t = useTranslations("nav");
  const pathname = usePathname();
  const sections = navigationFor(permissions);
  const main = sections.filter((s) => !s.settings);
  const settings = sections.find((s) => s.settings)?.items ?? [];
  const inSettings = settings.some((i) => isActive(i.href, pathname, locale));
  const [open, setOpen] = useStored(SETTINGS_OPEN_KEY, "1");
  const settingsOpen = open === "1" || inSettings;

  return (
    <aside className="sidebar-scroll flex h-full flex-col overflow-y-auto transition-all duration-300"
      style={{ width: fill ? "100%" : collapsed ? 68 : 240, background: "var(--sidebar)", borderRight: "1px solid var(--sidebar-border)", flexShrink: 0,
        paddingTop: "env(safe-area-inset-top, 0px)", paddingBottom: "env(safe-area-inset-bottom, 0px)" }}>
      <button type="button" onClick={onToggleCollapse} aria-label={t("toggleSidebar")}
        className="flex w-full items-center gap-3 px-4 text-left"
        style={{ height: 60, flexShrink: 0, justifyContent: collapsed ? "center" : "flex-start", background: "transparent", border: 0, borderBottom: "1px solid var(--sidebar-border)", cursor: onToggleCollapse ? "pointer" : "default" }}>
        <BrandMark size={32} title="" />
        {!collapsed && (
          <span className="flex flex-col">
            <span className="lw-display" style={{ fontSize: 15, color: "#fff", lineHeight: 1.15 }}>Lalibela <span style={{ color: "var(--lw-accent)" }}>Wonders</span></span>
            <span style={{ fontSize: 10.5, color: "var(--sidebar-foreground)", opacity: 0.75 }}>{t("console")}</span>
          </span>
        )}
      </button>
      <nav aria-label={t("label")} className="flex flex-1 flex-col pt-3">
        {main.map((section, i) => (
          <div key={section.label ?? i} className="px-3 pb-2">
            {section.label && !collapsed && (
              <div className="mb-1.5 mt-2 px-3" style={{ fontSize: 10.5, fontWeight: 600, letterSpacing: "0.08em", textTransform: "uppercase", color: "var(--sidebar-foreground)", opacity: 0.6 }}>
                {t(`section.${section.label}`)}
              </div>
            )}
            {section.label && collapsed && <div aria-hidden style={{ height: 1, background: "var(--sidebar-border)", margin: "6px 8px 8px" }} />}
            <div className="flex flex-col gap-0.5">
              {section.items.map((item) => <NavRow key={item.href} item={item} locale={locale} collapsed={collapsed} onNavigate={onNavigate} />)}
            </div>
          </div>
        ))}
        <div className="flex-1" />
        {settings.length > 0 ? (
          <div className="px-3 pt-2 pb-3" style={{ borderTop: "1px solid var(--sidebar-border)" }}>
            {collapsed ? (
              <div className="flex flex-col gap-0.5">{settings.map((item) => <NavRow key={item.href} item={item} locale={locale} collapsed onNavigate={onNavigate} />)}</div>
            ) : (
              <>
                <button type="button" aria-expanded={settingsOpen} aria-controls="nav-settings" onClick={() => setOpen(settingsOpen ? "0" : "1")}
                  className="sidebar-row flex w-full items-center gap-3 rounded-lg" style={{ padding: "8px 12px", background: "transparent", border: 0, cursor: "pointer" }}>
                  <Settings aria-hidden className="size-[18px] shrink-0" strokeWidth={1.75} />
                  <span className="flex-1 text-left" style={{ fontSize: 13.5, fontWeight: 500 }}>{t("section.settings")}</span>
                  <ChevronDown aria-hidden className="size-4 shrink-0 transition-transform" style={{ transform: settingsOpen ? "rotate(180deg)" : undefined, opacity: 0.7 }} />
                </button>
                {settingsOpen ? (
                  <div id="nav-settings" className="mt-0.5 flex flex-col gap-0.5" style={{ paddingLeft: 8 }}>
                    {settings.map((item) => <NavRow key={item.href} item={item} locale={locale} collapsed={false} onNavigate={onNavigate} />)}
                  </div>
                ) : null}
              </>
            )}
          </div>
        ) : null}
      </nav>
    </aside>
  );
}
