import { CalendarDays, Images, LayoutDashboard, Map, MapPin, ScrollText, Send, Sparkles, Users, type LucideIcon } from "lucide-react";

export interface NavItem {
  href: string;
  /** Key in the "nav" messages. */
  label: string;
  icon: LucideIcon;
  /** Shown only with this permission; none means everyone signed in. */
  permission?: string;
  /** The top bar's line under the page name (key in "nav.subtitle"). */
  subtitle: string;
}

export interface NavSection {
  /** Key in "nav.section"; none for the first, unlabelled group. */
  label?: string;
  items: NavItem[];
}

/** The admin's menu (docs/standards/ui-design-system.md): one entry per module screen, grouped like BranaPay's. */
export const NAVIGATION: NavSection[] = [
  { items: [{ href: "", label: "dashboard", icon: LayoutDashboard, subtitle: "dashboard" }] },
  {
    label: "catalog",
    items: [
      { href: "/catalog/tours", label: "tours", icon: Map, permission: "catalog.view", subtitle: "tours" },
      { href: "/catalog/destinations", label: "destinations", icon: MapPin, permission: "catalog.view", subtitle: "destinations" },
      { href: "/catalog/festivals", label: "festivals", icon: Sparkles, permission: "catalog.view", subtitle: "festivals" },
      { href: "/catalog/departures", label: "departures", icon: CalendarDays, permission: "catalog.view", subtitle: "departures" },
    ],
  },
  { label: "content", items: [{ href: "/media", label: "media", icon: Images, permission: "media.asset.view", subtitle: "media" }] },
  { label: "people", items: [{ href: "/team", label: "team", icon: Users, permission: "identity.user.view", subtitle: "team" }] },
  {
    label: "system",
    items: [
      { href: "/audit", label: "audit", icon: ScrollText, permission: "audit.log.view", subtitle: "audit" },
      { href: "/notifications/log", label: "deliveries", icon: Send, permission: "notifications.delivery.view", subtitle: "deliveries" },
    ],
  },
];

export function navigationFor(permissions: string[]): NavSection[] {
  return NAVIGATION.map((s) => ({ ...s, items: s.items.filter((i) => !i.permission || permissions.includes(i.permission)) })).filter((s) => s.items.length > 0);
}

/** Whether the item is the current page: an exact match for the dashboard, a prefix for the rest. */
export function isActive(href: string, pathname: string, locale: string) {
  const full = `/${locale}${href}`;
  return href === "" ? pathname === full || pathname === `${full}/` : pathname === full || pathname.startsWith(`${full}/`);
}

const EXTRA: Record<string, { label: string; subtitle: string }> = {
  "/account": { label: "account", subtitle: "account" },
  "/notifications": { label: "notifications", subtitle: "notifications" },
};

/** The current page's name and line for the top bar. */
export function pageFor(pathname: string, locale: string): { label: string; subtitle: string } | null {
  const items = NAVIGATION.flatMap((s) => s.items).filter((i) => i.href !== "").sort((a, b) => b.href.length - a.href.length);
  const hit = items.find((i) => isActive(i.href, pathname, locale));
  if (hit) return { label: hit.label, subtitle: hit.subtitle };
  const extra = Object.entries(EXTRA).sort((a, b) => b[0].length - a[0].length).find(([href]) => isActive(href, pathname, locale));
  if (extra) return extra[1];
  return isActive("", pathname, locale) ? { label: "dashboard", subtitle: "dashboard" } : null;
}
