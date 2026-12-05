"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useFormatter, useTranslations } from "next-intl";
import { Bell, Settings } from "lucide-react";
import { sendJson } from "../post-json";
import { NotificationDetail } from "../notifications/notification-detail";

interface Item { id: string; title: string; body: string; link: string | null; createdAtUtc: string; readAtUtc: string | null }

/** BranaPay's bell: a popover with the latest notifications, All or Unread, "Mark all as read", and the way to all of them. */
export function NotificationBell({ locale, unread: initialUnread }: { locale: string; unread: number }) {
  const t = useTranslations("notifications");
  const format = useFormatter();
  const router = useRouter();
  const ref = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [items, setItems] = useState<Item[] | null>(null);
  const [unread, setUnread] = useState(initialUnread);
  // A fresh count from the server (after a page change) replaces the local one.
  const [serverCount, setServerCount] = useState(initialUnread);
  if (serverCount !== initialUnread) { setServerCount(initialUnread); setUnread(initialUnread); }

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    fetch(`/api/notifications/inbox${unreadOnly ? "?unread=true" : ""}`).then((r) => r.json())
      .then((body) => { if (!cancelled) setItems(body?.data?.items ?? []); })
      .catch(() => { if (!cancelled) setItems([]); });
    const close = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false); };
    const escape = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", escape);
    return () => { cancelled = true; document.removeEventListener("mousedown", close); document.removeEventListener("keydown", escape); };
  }, [open, unreadOnly]);

  // The installed app's icon shows the unread count, like a native app's (docs/standards/pwa.md).
  useEffect(() => {
    const nav = navigator as Navigator & { setAppBadge?: (n?: number) => Promise<void>; clearAppBadge?: () => Promise<void> };
    if (!nav.setAppBadge) return;
    (unread > 0 ? nav.setAppBadge(unread) : nav.clearAppBadge?.())?.catch(() => undefined);
  }, [unread]);

  const [detail, setDetail] = useState<Item | null>(null);
  async function openItem(item: Item) {
    setOpen(false);
    setDetail(item);
    if (!item.readAtUtc) {
      setUnread((n) => Math.max(0, n - 1));
      setItems((list) => list?.map((i) => (i.id === item.id ? { ...i, readAtUtc: new Date().toISOString() } : i)) ?? null);
      await sendJson(`/api/notifications/inbox/${item.id}/read`);
    }
  }
  async function markAll() {
    await sendJson("/api/notifications/read-all");
    setUnread(0);
    setItems((list) => list?.map((i) => ({ ...i, readAtUtc: i.readAtUtc ?? new Date().toISOString() })) ?? null);
    router.refresh();
  }

  const today = new Date().toDateString();
  const groups = (["today", "earlier"] as const)
    .map((day) => [day, (items ?? []).filter((i) => (new Date(i.createdAtUtc).toDateString() === today) === (day === "today"))] as const)
    .filter(([, list]) => list.length > 0);

  return (
    <div ref={ref} className="relative shrink-0">
      <button type="button" aria-label={`${t("title")}: ${t("unreadCount", { count: unread })}`} aria-haspopup="dialog" aria-expanded={open}
        onClick={() => setOpen((v) => !v)} className="relative flex items-center justify-center rounded-full"
        style={{ width: 36, height: 36, border: "1px solid var(--border)", background: "var(--card)", color: "var(--foreground)", cursor: "pointer" }}>
        <Bell className="size-4" />
        {unread > 0 ? (
          <span style={{ position: "absolute", top: -4, right: -4, minWidth: 18, height: 18, padding: "0 5px", borderRadius: 9, background: "#dc2626", color: "#fff", fontSize: 10, fontWeight: 700, display: "flex", alignItems: "center", justifyContent: "center" }}>
            {unread > 99 ? "99+" : unread}
          </span>
        ) : null}
      </button>
      {open ? (
        <div role="dialog" aria-label={t("title")} className="notification-popover flex flex-col"
          style={{ zIndex: 60, border: "1px solid var(--border)", borderRadius: 10, background: "var(--popover)", color: "var(--popover-foreground)", boxShadow: "0 12px 32px rgba(36, 24, 17, 0.16)" }}>
          <style>{`.notification-popover { position: absolute; right: 0; top: calc(100% + 8px); width: 360px; max-height: min(560px, calc(100dvh - 96px)); }
            @media (max-width: 640px) { .notification-popover { position: fixed; left: 12px; right: 12px; top: calc(env(safe-area-inset-top, 0px) + 64px); width: auto; } }`}</style>
          <div className="flex items-center justify-between gap-2" style={{ padding: "10px 12px", borderBottom: "1px solid var(--border)" }}>
            <span style={{ fontSize: 13, fontWeight: 700 }}>{t("title")}</span>
            <span className="flex items-center gap-1">
              {unread > 0 ? <button type="button" onClick={() => void markAll()} style={{ border: 0, background: "transparent", color: "var(--primary)", fontSize: 12, fontWeight: 600, cursor: "pointer", padding: "4px 6px" }}>{t("markAllRead")}</button> : null}
              <Link href={`/${locale}/account?tab=notifications`} onClick={() => setOpen(false)} aria-label={t("settingsTitle")} title={t("settingsTitle")}
                className="flex items-center justify-center rounded-md hover:bg-[var(--muted)]" style={{ width: 28, height: 28, color: "var(--muted-foreground)" }}><Settings aria-hidden className="size-4" /></Link>
            </span>
          </div>
          <div role="group" aria-label={t("filter")} className="flex gap-1" style={{ padding: "8px 12px 0" }}>
            {([false, true] as const).map((value) => (
              <button key={String(value)} type="button" aria-pressed={unreadOnly === value} onClick={() => { setItems(null); setUnreadOnly(value); }}
                style={{ padding: "4px 10px", borderRadius: 14, fontSize: 12, fontWeight: 600, cursor: "pointer", border: "1px solid var(--border)",
                  background: unreadOnly === value ? "var(--foreground)" : "transparent", color: unreadOnly === value ? "var(--background)" : "var(--foreground)" }}>
                {value ? t("unreadOnly") : t("all")}
              </button>
            ))}
          </div>
          <div style={{ flex: "1 1 auto", minHeight: 0, maxHeight: 380, overflowY: "auto", padding: 4, overscrollBehavior: "contain" }}>
            {items === null ? <p style={{ padding: 16, margin: 0, fontSize: 13, color: "var(--muted-foreground)", textAlign: "center" }}>…</p>
              : items.length === 0 ? <p style={{ padding: 16, margin: 0, fontSize: 13, color: "var(--muted-foreground)", textAlign: "center" }}>{unreadOnly ? t("noUnread") : t("emptyTitle")}</p>
              : groups.map(([day, list]) => (
                <section key={day} aria-label={t(day)}>
                  <h3 style={{ margin: 0, padding: "8px 10px 4px", fontSize: 10, fontWeight: 700, letterSpacing: "0.07em", textTransform: "uppercase", color: "var(--muted-foreground)" }}>{t(day)}</h3>
                  {list.map((item) => {
                    const isUnread = !item.readAtUtc;
                    return (
                      <button key={item.id} type="button" aria-haspopup="dialog" onClick={() => void openItem(item)} className="flex w-full gap-3 rounded-md text-left"
                        style={{ padding: "9px 10px", border: 0, background: isUnread ? "color-mix(in srgb, var(--lw-accent) 10%, transparent)" : "transparent", cursor: "pointer", color: "var(--foreground)" }}>
                        <span aria-hidden style={{ marginTop: 6, width: 8, height: 8, borderRadius: 4, flexShrink: 0, background: isUnread ? "var(--lw-accent)" : "transparent" }} />
                        <span className="flex min-w-0 flex-col gap-0.5">
                          <span className="truncate" style={{ fontSize: 13, fontWeight: isUnread ? 700 : 600 }}>{item.title}</span>
                          {item.body ? <span className="line-clamp-2" style={{ fontSize: 12, color: "var(--muted-foreground)", lineHeight: 1.4 }}>{item.body}</span> : null}
                          <span style={{ fontSize: 11, color: "var(--muted-foreground)" }}>{format.relativeTime(new Date(item.createdAtUtc), new Date())}</span>
                        </span>
                      </button>
                    );
                  })}
                </section>
              ))}
          </div>
          <Link href={`/${locale}/notifications`} onClick={() => setOpen(false)} className="block text-center"
            style={{ padding: 10, borderTop: "1px solid var(--border)", fontSize: 12, fontWeight: 600, color: "var(--foreground)", textDecoration: "none" }}>{t("viewAll")}</Link>
        </div>
      ) : null}
      <NotificationDetail item={detail} onClose={() => { setDetail(null); router.refresh(); }} />
    </div>
  );
}
