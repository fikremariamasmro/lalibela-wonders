"use client";

import { useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { Bell, BellRing, ChevronDown, LogOut, PanelLeft, UserCog } from "lucide-react";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@lalibela/ui";
import { sendJson } from "../post-json";
import { pageFor } from "./navigation";

function UserMenu({ locale, fullName, email }: { locale: string; fullName: string; email: string }) {
  const t = useTranslations("nav");
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const initials = fullName.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join("") || "?";
  async function signOut() {
    setBusy(true);
    await sendJson("/api/session/sign-out");
    router.replace(`/${locale}/sign-in`);
    router.refresh();
  }
  return (
    <DropdownMenu>
      <DropdownMenuTrigger render={
        <button type="button" className="flex items-center gap-2" title={fullName}
          style={{ padding: "4px 8px 4px 4px", borderRadius: 20, border: "1px solid var(--border)", background: "var(--card)", cursor: "pointer" }}>
          <span className="flex items-center justify-center rounded-full" style={{ width: 28, height: 28, background: "linear-gradient(135deg, var(--lw-primary), var(--lw-accent))", fontSize: 11, fontWeight: 700, color: "#fff" }}>{initials}</span>
          <span className="hidden sm:inline" style={{ fontSize: 12, fontWeight: 600, maxWidth: 140, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{fullName}</span>
          <ChevronDown className="size-3.5" style={{ color: "var(--muted-foreground)" }} />
        </button>
      } />
      <DropdownMenuContent align="end" className="min-w-60">
        <DropdownMenuLabel>
          <div style={{ fontSize: 13, fontWeight: 600, color: "var(--foreground)" }}>{fullName}</div>
          <div style={{ fontSize: 12, color: "var(--muted-foreground)", fontWeight: 400 }}>{email}</div>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem onClick={() => router.push(`/${locale}/account`)}><UserCog className="size-4" />{t("account")}</DropdownMenuItem>
        <DropdownMenuItem onClick={() => router.push(`/${locale}/notifications/settings`)}><BellRing className="size-4" />{t("notificationSettings")}</DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem onClick={signOut} disabled={busy} variant="destructive"><LogOut className="size-4" />{t("signOut")}</DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/** The bar above every screen: the page's name and line, notifications and the account menu. */
export function TopBar({ locale, fullName, email, unread, onToggleSidebar, menuButton }: {
  locale: string; fullName: string; email: string; unread: number; onToggleSidebar?: () => void; menuButton?: ReactNode;
}) {
  const t = useTranslations("nav");
  const page = pageFor(usePathname(), locale);
  return (
    <header className="flex shrink-0 items-center gap-3 px-4 sm:gap-4 sm:px-6"
      style={{ height: "calc(60px + env(safe-area-inset-top, 0px))", paddingTop: "env(safe-area-inset-top, 0px)", background: "var(--card)", borderBottom: "1px solid var(--border)", zIndex: 10 }}>
      {menuButton}
      <button type="button" onClick={onToggleSidebar} title={t("toggleSidebar")} aria-label={t("toggleSidebar")}
        className="hidden rounded-md p-2 transition-colors hover:bg-muted md:flex" style={{ color: "var(--muted-foreground)" }}>
        <PanelLeft className="size-4" />
      </button>
      <div className="flex min-w-0 flex-col">
        <span className="lw-display truncate" style={{ fontSize: 18, color: "var(--foreground)", lineHeight: 1.2 }}>{page ? t(page.label) : t("label")}</span>
        {page && <span className="truncate" style={{ fontSize: 11, color: "var(--muted-foreground)", lineHeight: 1.3 }}>{t(`subtitle.${page.subtitle}`)}</span>}
      </div>
      <div className="flex-1" />
      <Link href={`/${locale}/notifications`} className="relative flex items-center justify-center rounded-full transition-colors hover:bg-muted"
        style={{ width: 36, height: 36, color: "var(--muted-foreground)" }} aria-label={unread > 0 ? t("notificationsUnread", { count: unread }) : t("notifications")}>
        <Bell className="size-[18px]" />
        {unread > 0 && (
          <span aria-hidden className="absolute flex items-center justify-center rounded-full"
            style={{ top: 2, right: 2, minWidth: 16, height: 16, padding: "0 4px", fontSize: 10, fontWeight: 700, background: "var(--lw-highlight)", color: "#fff" }}>
            {unread > 99 ? "99+" : unread}
          </span>
        )}
      </Link>
      <UserMenu locale={locale} fullName={fullName} email={email} />
    </header>
  );
}
