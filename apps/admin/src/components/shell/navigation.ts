import {
  CalendarCheck, Star, Wallet, FileText, Inbox, SlidersHorizontal, CalendarDays, Film, House, Images, Map, MapPin, Newspaper, Package, ScrollText, Send, ShoppingBag, Sparkles, Users,
  ShoppingCart, Tags, Truck, UserRound, type LucideIcon,
} from "lucide-react";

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
  /** Set up once and administered: one collapsible group at the foot of the menu, as in BranaPay. */
  settings?: boolean;
}

/**
 * The menu, shaped like BranaPay's portal: daily work first, then the businesses as modules (each one
 * opens on its overview, with tabs for its screens), then Settings at the foot.
 */
const SECTIONS: NavSection[] = [
  {
    items: [
      { href: "", label: "home", icon: House, subtitle: "home" },
    ],
  },
  {
    label: "business",
    items: [
      { href: "/travel", label: "travel", icon: Map, subtitle: "travel" },
      { href: "/shop", label: "shop", icon: ShoppingBag, subtitle: "shop" },
      { href: "/news", label: "news", icon: Newspaper, subtitle: "news" },
    ],
  },
  {
    label: "settings",
    settings: true,
    items: [
      { href: "/team", label: "team", icon: Users, permission: "identity.user.view", subtitle: "team" },
      { href: "/audit", label: "audit", icon: ScrollText, permission: "audit.log.view", subtitle: "audit" },
      { href: "/notifications/log", label: "deliveries", icon: Send, permission: "notifications.delivery.view", subtitle: "deliveries" },
    ],
  },
];

const allowed = (permissions: string[]) => (i: NavItem) => !i.permission || permissions.includes(i.permission);

export function navigationFor(permissions: string[]): NavSection[] {
  return SECTIONS.map((s) => ({ ...s, items: s.items.filter(allowed(permissions)) })).filter((s) => s.items.length > 0);
}

/** Whether the item is the current page: Home only on its own address, the rest also on the pages under them. */
export function isActive(href: string, pathname: string, locale: string) {
  const full = `/${locale}${href}`;
  if (href === "") return pathname === full || pathname === `${full}/`;
  return pathname === full || pathname.startsWith(`${full}/`);
}

/** A business module's tabs: each is a page of its own, so a link, a reload or Back lands on it. */
export interface ModuleTab { href: string; label: string; icon: LucideIcon; permission?: string }
export interface ModuleDef { key: "travel" | "shop" | "news"; href: string; tabs: ModuleTab[] }

export const MODULES: ModuleDef[] = [
  {
    key: "travel", href: "/travel",
    tabs: [
      { href: "/travel", label: "overview", icon: House },
      { href: "/travel/enquiries", label: "enquiries", icon: Inbox, permission: "bookings.view" },
      { href: "/travel/bookings", label: "bookings", icon: CalendarCheck, permission: "bookings.view" },
      { href: "/travel/payments", label: "payments", icon: Wallet, permission: "payments.view" },
      { href: "/travel/reviews", label: "reviews", icon: Star, permission: "bookings.view" },
      { href: "/travel/tours", label: "tours", icon: Map, permission: "catalog.view" },
      { href: "/travel/destinations", label: "destinations", icon: MapPin, permission: "catalog.view" },
      { href: "/travel/festivals", label: "festivals", icon: Sparkles, permission: "catalog.view" },
      { href: "/travel/departures", label: "departures", icon: CalendarDays, permission: "catalog.view" },
      { href: "/travel/pages", label: "pages", icon: FileText, permission: "content.view" },
      { href: "/travel/photos", label: "photos", icon: Images, permission: "media.asset.view" },
      { href: "/travel/settings", label: "siteSettings", icon: SlidersHorizontal, permission: "content.view" },
    ],
  },
  {
    key: "shop", href: "/shop",
    tabs: [
      { href: "/shop", label: "overview", icon: House },
      { href: "/shop/orders", label: "orders", icon: ShoppingCart, permission: "shop.orders.view" },
      { href: "/shop/products", label: "products", icon: Package, permission: "shop.view" },
      { href: "/shop/categories", label: "categories", icon: Tags, permission: "shop.view" },
      { href: "/shop/artisans", label: "artisans", icon: UserRound, permission: "shop.view" },
      { href: "/shop/shipping", label: "shipping", icon: Truck, permission: "shop.view" },
      { href: "/shop/pages", label: "pages", icon: FileText, permission: "content.view" },
      { href: "/shop/photos", label: "photos", icon: Images, permission: "media.asset.view" },
      { href: "/shop/settings", label: "siteSettings", icon: SlidersHorizontal, permission: "content.view" },
    ],
  },
  { key: "news", href: "/news", tabs: [{ href: "/news", label: "overview", icon: House }, { href: "/news/pages", label: "pages", icon: FileText, permission: "content.view" },
    { href: "/news/photos", label: "photos", icon: Images, permission: "media.asset.view" }, { href: "/news/settings", label: "siteSettings", icon: SlidersHorizontal, permission: "content.view" }] },
];

/** What is planned in each module, shown on its overview until the screens exist (implementation plan). */
export const PLANNED: Record<ModuleDef["key"], { icon: LucideIcon; key: string; phase: number }[]> = {
  travel: [],
  shop: [],
  news: [
    { icon: Newspaper, key: "stories", phase: 3 },
    { icon: Film, key: "films", phase: 3 }, { icon: Images, key: "galleries", phase: 3 },
  ],
};

/** Pages reached from the account menu rather than the sidebar. */
const ACCOUNT: NavItem[] = [
  { href: "/account", label: "account", icon: UserRound, subtitle: "account" },
  { href: "/notifications", label: "notifications", icon: Send, subtitle: "notifications" },
];

/** The current page's name and line for the top bar: the most specific item that matches. */
export function pageFor(pathname: string, locale: string): { label: string; subtitle: string } | null {
  const items = [...SECTIONS.flatMap((s) => s.items), ...ACCOUNT].sort((a, b) => b.href.length - a.href.length);
  const hit = items.find((i) => isActive(i.href, pathname, locale));
  return hit ? { label: hit.label, subtitle: hit.subtitle } : null;
}
