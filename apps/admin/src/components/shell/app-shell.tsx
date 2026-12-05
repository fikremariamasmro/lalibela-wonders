"use client";

import { useState, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import { Menu } from "lucide-react";
import { Sheet, SheetContent, SheetTitle, SheetTrigger, Toaster } from "@lalibela/ui";
import { Sidebar } from "./sidebar";
import { TopBar } from "./top-bar";
import { InstallApp } from "./install-app";

/** Every signed-in screen: the menu at the side (a slide-out sheet on phones), the top bar, and the page. */
export function AppShell({ locale, me, unread, children }: {
  locale: string; me: { fullName: string; email: string; permissions: string[] }; unread: number; children: ReactNode;
}) {
  const t = useTranslations("nav");
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  return (
    <div className="flex min-h-0 flex-1 overflow-hidden" style={{ background: "var(--background)" }}>
      <a className="lw-skip" href="#main">{t("skip")}</a>
      <div className="hidden md:flex">
        <Sidebar locale={locale} permissions={me.permissions} collapsed={collapsed} onToggleCollapse={() => setCollapsed((v) => !v)} />
      </div>
      <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
        <TopBar locale={locale} fullName={me.fullName} email={me.email} unread={unread} onToggleSidebar={() => setCollapsed((v) => !v)}
          menuButton={
            <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
              <SheetTrigger render={
                <button type="button" aria-label={t("openMenu")} className="flex items-center justify-center rounded-md p-2 md:hidden" style={{ color: "var(--muted-foreground)" }}>
                  <Menu className="size-5" />
                </button>
              } />
              <SheetContent side="left" className="border-none p-0" style={{ background: "var(--sidebar)", maxWidth: 300 }}>
                <SheetTitle className="sr-only">{t("label")}</SheetTitle>
                <Sidebar locale={locale} permissions={me.permissions} collapsed={false} fill onNavigate={() => setMobileOpen(false)} />
              </SheetContent>
            </Sheet>
          } />
        <main id="main" className="relative flex-1 overflow-y-auto p-4 sm:p-6" style={{ paddingBottom: "calc(1.5rem + env(safe-area-inset-bottom, 0px))" }}>
          <div className="w-full">{children}</div>
        </main>
      </div>
      <InstallApp />
      <Toaster position="top-right" richColors />
    </div>
  );
}
