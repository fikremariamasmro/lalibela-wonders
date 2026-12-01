import {
  CalendarDays, ClipboardList, Film, Images, Inbox, LayoutDashboard, Map, MapPin, Newspaper, Package, ScrollText, Send,
  ShoppingBag, ShoppingCart, Sparkles, Ticket, UserRound, Users, BookOpen, type LucideIcon,
} from "lucide-react";

/** The three businesses, each on its own public site and its own workspace here (like BranaPay's modules). */
export const WORKSPACES = ["travel", "news", "shop"] as const;
export type Workspace = (typeof WORKSPACES)[number];

export interface NavItem {
  href: string;
  /** Key in the "nav" messages. */
  label: string;
  icon: LucideIcon;
  /** Shown only with this permission; none means everyone signed in. */
  permission?: string;
  /** The top bar's line under the page name (key in "nav.subtitle"). */
  subtitle: string;
  /** Planned, not built yet: shown greyed with "Soon", not a link. */
  soon?: boolean;
}

export interface NavSection {
  /** Key in "nav.section"; none for the first, unlabelled group. */
  label?: string;
  items: NavItem[];
}

export const WORKSPACE_META: Record<Workspace, { icon: LucideIcon; site: "web" | "news" | "shop"; live: boolean }> = {
  travel: { icon: Map, site: "web", live: true },
  news: { icon: Newspaper, site: "news", live: false },
  shop: { icon: ShoppingBag, site: "shop", live: false },
};

/** Each workspace's own menu (docs/standards/ui-design-system.md). */
const WORKSPACE_NAV: Record<Workspace, NavSection[]> = {
  travel: [
    { items: [{ href: "/travel", label: "overview", icon: LayoutDashboard, subtitle: "travel" }] },
    {
      label: "catalog",
      items: [
        { href: "/travel/tours", label: "tours", icon: Map, permission: "catalog.view", subtitle: "tours" },
        { href: "/travel/destinations", label: "destinations", icon: MapPin, permission: "catalog.view", subtitle: "destinations" },
        { href: "/travel/festivals", label: "festivals", icon: Sparkles, permission: "catalog.view", subtitle: "festivals" },
        { href: "/travel/departures", label: "departures", icon: CalendarDays, permission: "catalog.view", subtitle: "departures" },
      ],
    },
    {
      label: "sales",
      items: [
        { href: "/travel/enquiries", label: "enquiries", icon: Inbox, subtitle: "enquiries", soon: true },
        { href: "/travel/bookings", label: "bookings", icon: Ticket, subtitle: "bookings", soon: true },
      ],
    },
  ],
  news: [
    { items: [{ href: "/news", label: "overview", icon: LayoutDashboard, subtitle: "news" }] },
    {
      label: "content",
      items: [
        { href: "/news/stories", label: "stories", icon: Newspaper, subtitle: "stories", soon: true },
        { href: "/news/guides", label: "guides", icon: BookOpen, subtitle: "guides", soon: true },
        { href: "/news/films", label: "films", icon: Film, subtitle: "films", soon: true },
      ],
    },
  ],
  shop: [
    { items: [{ href: "/shop", label: "overview", icon: LayoutDashboard, subtitle: "shop" }] },
    {
      label: "store",
      items: [
        { href: "/shop/products", label: "products", icon: Package, subtitle: "products", soon: true },
        { href: "/shop/orders", label: "orders", icon: ShoppingCart, subtitle: "orders", soon: true },
        { href: "/shop/customers", label: "customers", icon: UserRound, subtitle: "customers", soon: true },
      ],
    },
  ],
};

/** Shared by every workspace: the photo library. */
const LIBRARY: NavSection = { label: "library", items: [{ href: "/media", label: "media", icon: Images, permission: "media.asset.view", subtitle: "media" }] };

/** Set up once and administered: one collapsible group at the foot of the menu, as in BranaPay. */
export const SETTINGS: NavItem[] = [
  { href: "/team", label: "team", icon: Users, permission: "identity.user.view", subtitle: "team" },
  { href: "/audit", label: "audit", icon: ScrollText, permission: "audit.log.view", subtitle: "audit" },
  { href: "/notifications/log", label: "deliveries", icon: Send, permission: "notifications.delivery.view", subtitle: "deliveries" },
];

const allowed = (permissions: string[]) => (i: NavItem) => !i.permission || permissions.includes(i.permission);

export function navigationFor(workspace: Workspace, permissions: string[]): NavSection[] {
  return [...WORKSPACE_NAV[workspace], LIBRARY]
    .map((s) => ({ ...s, items: s.items.filter(allowed(permissions)) }))
    .filter((s) => s.items.length > 0);
}

export const settingsFor = (permissions: string[]) => SETTINGS.filter(allowed(permissions));

/** Whether the item is the current page: an exact match for an overview, a prefix for the rest. */
export function isActive(href: string, pathname: string, locale: string) {
  const full = `/${locale}${href}`;
  const overview = WORKSPACES.some((w) => href === `/${w}`);
  return overview ? pathname === full || pathname === `${full}/` : pathname === full || pathname.startsWith(`${full}/`);
}

/** The workspace an address belongs to; shared pages (media, settings, account) belong to none. */
export function workspaceOf(pathname: string, locale: string): Workspace | null {
  return WORKSPACES.find((w) => pathname === `/${locale}/${w}` || pathname.startsWith(`/${locale}/${w}/`)) ?? null;
}

const ACCOUNT: NavItem[] = [
  { href: "/account", label: "account", icon: UserRound, subtitle: "account" },
  { href: "/notifications/settings", label: "notificationSettings", icon: ClipboardList, subtitle: "notificationSettings" },
  { href: "/notifications", label: "notifications", icon: Inbox, subtitle: "notifications" },
];

/** The current page's name and line for the top bar. */
export function pageFor(pathname: string, locale: string): { label: string; subtitle: string } | null {
  const items = [...WORKSPACES.flatMap((w) => WORKSPACE_NAV[w].flatMap((s) => s.items)), ...LIBRARY.items, ...SETTINGS, ...ACCOUNT]
    .sort((a, b) => b.href.length - a.href.length);
  const hit = items.find((i) => isActive(i.href, pathname, locale));
  return hit ? { label: hit.label, subtitle: hit.subtitle } : null;
}
