"use client";

import { usePathname } from "next/navigation";
import { useTranslations } from "next-intl";
import { UserCog } from "lucide-react";
import { BrandMark } from "@lalibela/ui";
import { isActive, navigationFor, type NavItem } from "./navigation";

function NavRow({ item, locale, collapsed, onNavigate }: { item: NavItem; locale: string; collapsed: boolean; onNavigate?: () => void }) {
  const t = useTranslations("nav");
  const active = isActive(item.href, usePathname(), locale);
  const Icon = item.icon;
  return (
    <a href={`/${locale}${item.href}`} onClick={onNavigate} aria-current={active ? "page" : undefined} title={collapsed ? t(item.label) : undefined}
      data-active={active || undefined} className="sidebar-row flex w-full items-center gap-3 rounded-lg transition-colors duration-150"
      style={{ padding: collapsed ? "9px 12px" : "8px 10px", justifyContent: collapsed ? "center" : "flex-start" }}>
      <Icon aria-hidden className="size-[18px] shrink-0" strokeWidth={active ? 2.25 : 1.75} />
      {!collapsed && <span style={{ fontSize: 13, fontWeight: active ? 600 : 500, lineHeight: 1.3 }}>{t(item.label)}</span>}
    </a>
  );
}

/** The admin's menu on deep brown, the current page in gold. Collapses to an icon rail. */
export function Sidebar({ locale, permissions, collapsed, fill = false, onToggleCollapse, onNavigate }: {
  locale: string; permissions: string[]; collapsed: boolean; fill?: boolean; onToggleCollapse?: () => void; onNavigate?: () => void;
}) {
  const t = useTranslations("nav");
  const sections = navigationFor(permissions);
  const account: NavItem = { href: "/account", label: "account", icon: UserCog, subtitle: "account" };
  return (
    <aside className="sidebar-scroll flex h-full flex-col overflow-y-auto transition-all duration-300"
      style={{ width: fill ? "100%" : collapsed ? 64 : 248, background: "var(--sidebar)", borderRight: "1px solid var(--sidebar-border)", flexShrink: 0,
        paddingTop: "env(safe-area-inset-top, 0px)", paddingBottom: "env(safe-area-inset-bottom, 0px)" }}>
      <button type="button" onClick={onToggleCollapse} aria-label={t("toggleSidebar")}
        className="flex w-full items-center gap-3 px-4 py-4 text-left"
        style={{ borderBottom: "1px solid var(--sidebar-border)", justifyContent: collapsed ? "center" : "flex-start", background: "transparent", cursor: onToggleCollapse ? "pointer" : "default" }}>
        <BrandMark size={34} title="" />
        {!collapsed && (
          <span className="flex flex-col">
            <span className="lw-display" style={{ fontSize: 16, color: "#fff", lineHeight: 1.15 }}>Lalibela <span style={{ color: "var(--lw-accent)" }}>Wonders</span></span>
            <span style={{ fontSize: 10, color: "var(--sidebar-foreground)", opacity: 0.7, letterSpacing: "0.08em", textTransform: "uppercase" }}>{t("console")}</span>
          </span>
        )}
      </button>
      <nav aria-label={t("label")} className="flex flex-1 flex-col">
        {sections.map((section, i) => (
          <div key={section.label ?? i} className="px-3 pt-3">
            {section.label && !collapsed && (
              <div className="mb-1.5 px-2" style={{ fontSize: 10, fontWeight: 600, letterSpacing: "0.08em", textTransform: "uppercase", color: "var(--sidebar-foreground)", opacity: 0.6 }}>
                {t(`section.${section.label}`)}
              </div>
            )}
            {section.label && collapsed && <div aria-hidden style={{ height: 1, background: "var(--sidebar-border)", margin: "0 8px 8px" }} />}
            <div className="flex flex-col gap-0.5">
              {section.items.map((item) => <NavRow key={item.href} item={item} locale={locale} collapsed={collapsed} onNavigate={onNavigate} />)}
            </div>
          </div>
        ))}
        <div className="flex-1" />
        <div className="px-3 pt-2 pb-3" style={{ borderTop: "1px solid var(--sidebar-border)" }}>
          <NavRow item={account} locale={locale} collapsed={collapsed} onNavigate={onNavigate} />
        </div>
      </nav>
    </aside>
  );
}
