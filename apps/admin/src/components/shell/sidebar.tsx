"use client";

import { useEffect } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { Check, ChevronDown, ChevronsUpDown, Settings } from "lucide-react";
import { BrandMark, DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuTrigger } from "@lalibela/ui";
import { useStored } from "./use-stored";
import { WORKSPACE_META, WORKSPACES, isActive, navigationFor, settingsFor, workspaceOf, type NavItem, type Workspace } from "./navigation";

const STORAGE_KEY = "lw-workspace";
const SETTINGS_OPEN_KEY = "lw-nav-settings-open";

function NavRow({ item, locale, collapsed, onNavigate }: { item: NavItem; locale: string; collapsed: boolean; onNavigate?: () => void }) {
  const t = useTranslations("nav");
  const active = isActive(item.href, usePathname(), locale);
  const Icon = item.icon;
  const style = { padding: collapsed ? "9px 12px" : "8px 10px", justifyContent: collapsed ? "center" : "flex-start" } as const;
  if (item.soon) {
    return (
      <span className="sidebar-row flex w-full items-center gap-3 rounded-lg" style={{ ...style, opacity: 0.5, cursor: "default" }} title={collapsed ? `${t(item.label)} · ${t("soon")}` : undefined} aria-disabled="true">
        <Icon aria-hidden className="size-[18px] shrink-0" strokeWidth={1.75} />
        {!collapsed && <><span className="flex-1" style={{ fontSize: 13, fontWeight: 500 }}>{t(item.label)}</span>
          <span style={{ fontSize: 9, fontWeight: 700, letterSpacing: "0.06em", textTransform: "uppercase", padding: "2px 6px", borderRadius: 6, background: "var(--sidebar-muted)" }}>{t("soon")}</span></>}
      </span>
    );
  }
  return (
    <Link href={`/${locale}${item.href}`} onClick={onNavigate} aria-current={active ? "page" : undefined} title={collapsed ? t(item.label) : undefined}
      data-active={active || undefined} className="sidebar-row flex w-full items-center gap-3 rounded-lg transition-colors duration-150" style={style}>
      <Icon aria-hidden className="size-[18px] shrink-0" strokeWidth={active ? 2.25 : 1.75} />
      {!collapsed && <span style={{ fontSize: 13, fontWeight: active ? 600 : 500, lineHeight: 1.3 }}>{t(item.label)}</span>}
    </Link>
  );
}

/** Which business the menu is for: Tours & Travel, News & Stories, or Shop. Switching opens that workspace's overview. */
function WorkspaceSwitcher({ locale, current, collapsed }: { locale: string; current: Workspace; collapsed: boolean }) {
  const t = useTranslations("nav");
  const router = useRouter();
  const meta = WORKSPACE_META[current];
  return (
    <DropdownMenu>
      <DropdownMenuTrigger render={
        <button type="button" aria-label={t("switchWorkspace")} className="flex w-full items-center gap-2.5 rounded-xl text-left transition-colors hover:bg-[var(--sidebar-muted)]"
          style={{ padding: collapsed ? 8 : "9px 10px", justifyContent: collapsed ? "center" : "flex-start", border: "1px solid var(--sidebar-border)", background: "rgba(255,255,255,0.03)", color: "#fff", cursor: "pointer" }}>
          <span className="flex size-8 shrink-0 items-center justify-center rounded-lg" style={{ background: "var(--lw-accent)", color: "var(--lw-ink)" }}><meta.icon className="size-4" /></span>
          {!collapsed && (
            <>
              <span className="flex min-w-0 flex-1 flex-col">
                <span style={{ fontSize: 10, letterSpacing: "0.08em", textTransform: "uppercase", color: "var(--sidebar-foreground)", opacity: 0.7 }}>{t("workspace")}</span>
                <span className="truncate" style={{ fontSize: 13, fontWeight: 700 }}>{t(`workspaceName.${current}`)}</span>
              </span>
              <ChevronsUpDown className="size-4 shrink-0" style={{ color: "var(--sidebar-foreground)" }} />
            </>
          )}
        </button>
      } />
      <DropdownMenuContent align="start" className="min-w-64">
        <DropdownMenuLabel>{t("workspaces")}</DropdownMenuLabel>
        {WORKSPACES.map((w) => {
          const m = WORKSPACE_META[w];
          return (
            <DropdownMenuItem key={w} onClick={() => router.push(`/${locale}/${w}`)}>
              <span className="flex size-8 shrink-0 items-center justify-center rounded-lg" style={{ background: w === current ? "var(--primary)" : "var(--secondary)", color: w === current ? "#fff" : "var(--primary)" }}><m.icon className="size-4" /></span>
              <span className="flex flex-1 flex-col">
                <span style={{ fontWeight: 600 }}>{t(`workspaceName.${w}`)}</span>
                <span style={{ fontSize: 11, color: "var(--muted-foreground)" }}>{t(`workspaceHint.${w}`)}</span>
              </span>
              {w === current ? <Check className="size-4" /> : !m.live ? <span style={{ fontSize: 10, color: "var(--muted-foreground)" }}>{t("soon")}</span> : null}
            </DropdownMenuItem>
          );
        })}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/** The admin's menu on deep brown: the workspace switcher, that workspace's pages, the shared library, and settings at the foot. */
export function Sidebar({ locale, permissions, collapsed, fill = false, onToggleCollapse, onNavigate }: {
  locale: string; permissions: string[]; collapsed: boolean; fill?: boolean; onToggleCollapse?: () => void; onNavigate?: () => void;
}) {
  const t = useTranslations("nav");
  const pathname = usePathname();
  const here = workspaceOf(pathname, locale);
  const [remembered, remember] = useStored(STORAGE_KEY, "travel");
  // The workspace in the address wins; on shared pages (media, settings) the last one used stays.
  useEffect(() => { if (here) remember(here); }, [here, remember]);
  const workspace: Workspace = here ?? (WORKSPACES.includes(remembered as Workspace) ? (remembered as Workspace) : "travel");
  const sections = navigationFor(workspace, permissions);
  const settings = settingsFor(permissions);
  const inSettings = settings.some((i) => isActive(i.href, pathname, locale));
  const [open, setOpen] = useStored(SETTINGS_OPEN_KEY, "0");
  const settingsOpen = open === "1" || inSettings;

  return (
    <aside className="sidebar-scroll flex h-full flex-col overflow-y-auto transition-all duration-300"
      style={{ width: fill ? "100%" : collapsed ? 68 : 256, background: "var(--sidebar)", borderRight: "1px solid var(--sidebar-border)", flexShrink: 0,
        paddingTop: "env(safe-area-inset-top, 0px)", paddingBottom: "env(safe-area-inset-bottom, 0px)" }}>
      <button type="button" onClick={onToggleCollapse} aria-label={t("toggleSidebar")}
        className="flex w-full items-center gap-3 px-4 py-4 text-left"
        style={{ justifyContent: collapsed ? "center" : "flex-start", background: "transparent", border: 0, cursor: onToggleCollapse ? "pointer" : "default" }}>
        <BrandMark size={34} title="" />
        {!collapsed && (
          <span className="flex flex-col">
            <span className="lw-display" style={{ fontSize: 16, color: "#fff", lineHeight: 1.15 }}>Lalibela <span style={{ color: "var(--lw-accent)" }}>Wonders</span></span>
            <span style={{ fontSize: 10, color: "var(--sidebar-foreground)", opacity: 0.7, letterSpacing: "0.08em", textTransform: "uppercase" }}>{t("console")}</span>
          </span>
        )}
      </button>
      <div className="px-3 pb-2"><WorkspaceSwitcher locale={locale} current={workspace} collapsed={collapsed} /></div>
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
        {settings.length > 0 ? (
          <div className="px-3 pt-2 pb-3" style={{ borderTop: "1px solid var(--sidebar-border)" }}>
            {collapsed ? (
              <div className="flex flex-col gap-0.5">{settings.map((item) => <NavRow key={item.href} item={item} locale={locale} collapsed onNavigate={onNavigate} />)}</div>
            ) : (
              <>
                <button type="button" aria-expanded={settingsOpen} aria-controls="nav-settings"
                  onClick={() => setOpen(settingsOpen ? "0" : "1")}
                  className="sidebar-row flex w-full items-center gap-3 rounded-lg" style={{ padding: "8px 10px", background: "transparent", border: 0, cursor: "pointer" }}>
                  <Settings aria-hidden className="size-[18px] shrink-0" strokeWidth={1.75} />
                  <span className="flex-1 text-left" style={{ fontSize: 13, fontWeight: 500 }}>{t("section.settings")}</span>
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
