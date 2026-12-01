/**
 * Where each app lives in this deployment, and the languages the public apps speak. Read on the
 * server at request time (never baked into a bundle), so one image serves test and production.
 * See docs/standards/environments.md.
 */

export const LOCALES = ["en", "de", "fr"] as const;
export type Locale = (typeof LOCALES)[number];
export const DEFAULT_LOCALE: Locale = "en";

export const isLocale = (value: string | undefined): value is Locale => (LOCALES as readonly string[]).includes(value ?? "");

/** BCP 47 tags for hreflang and Open Graph. */
export const LOCALE_TAGS: Record<Locale, { hreflang: string; og: string; name: string }> = {
  en: { hreflang: "en", og: "en_US", name: "English" },
  de: { hreflang: "de", og: "de_DE", name: "Deutsch" },
  fr: { hreflang: "fr", og: "fr_FR", name: "Français" },
};

export type AppName = "web" | "shop" | "media" | "admin";

const URL_KEYS: Record<AppName, string> = {
  web: "WEB_PUBLIC_URL",
  shop: "SHOP_PUBLIC_URL",
  media: "MEDIA_PUBLIC_URL",
  admin: "ADMIN_PUBLIC_URL",
};

/** The local development addresses (docs/standards/environments.md#hosts-and-ports). */
const LOCAL_URLS: Record<AppName, string> = {
  web: "http://localhost:7203",
  shop: "http://localhost:7204",
  media: "http://localhost:7205",
  admin: "http://localhost:7206",
};

/** An app's public origin in this deployment, without a trailing slash. */
export function publicUrl(app: AppName): string {
  const value = process.env[URL_KEYS[app]]?.trim();
  return (value && /^https?:\/\//.test(value) ? value : LOCAL_URLS[app]).replace(/\/+$/, "");
}

/** An absolute link into another (or the same) app, in a language. Cross-app links are always absolute. */
export function appUrl(app: AppName, locale: Locale, path = ""): string {
  const clean = path === "" || path === "/" ? "" : path.startsWith("/") ? path : `/${path}`;
  return `${publicUrl(app)}/${locale}${clean}`;
}

/** The API, as the apps' servers reach it (inside Docker: http://api:8080). */
export function apiUrl(): string {
  return (process.env.LW_API_URL?.trim() || "http://localhost:7202").replace(/\/+$/, "");
}

/** The language-choice cookie, shared by every app of the deployment. */
/** Where images are served from (ADR 0014); defined with the security policy that lists them. */
export { IMAGE_ORIGINS } from "@lalibela/web-security";

export const LANG_COOKIE = "lw_lang";

/** The parent domain the shared cookies (language, consent) are set on, e.g. ".lalibelawonderstours.com"; none locally. */
export function sharedCookieDomain(): string | undefined {
  const value = process.env.COOKIE_DOMAIN?.trim();
  return value && /^\.?[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(value) ? value : undefined;
}

/** The organisation's identity, the same on every app and in every JSON-LD block (ADR 0006). */
export const ORGANIZATION_ID_PATH = "/#organization";

/** The business's public WhatsApp number (the v1 site's), in wa.me form: digits only, country code first. */
export const WHATSAPP_NUMBER = "251921963678";

export const whatsappUrl = () => `https://wa.me/${WHATSAPP_NUMBER}`;

type ChromeKey = "skip" | "menu" | "language" | "highlights" | "contactNav" | "explore" | "contact" | "whatsapp" | "plan" | "languages" | "footerNote" | "tagline";

/**
 * Everything the shared public header and footer need for one app in one language. Each site stands on its own
 * (tours, shop and stories are separate businesses on their own domains), so the menu holds only this site's
 * sections, the language switcher (each language's own name) and the WhatsApp call to action.
 */
export function publicChrome(app: Exclude<AppName, "admin">, locale: Locale, t: (key: ChromeKey) => string) {
  const home = appUrl(app, locale);
  const links = [
    { href: `${home}#highlights`, label: t("highlights"), current: false },
    { href: `${home}#contact`, label: t("contactNav"), current: false },
  ];
  const whatsapp = whatsappUrl();
  const languages = LOCALES.map((l) => ({ code: l, label: LOCALE_TAGS[l].name, href: appUrl(app, l), current: l === locale }));
  return {
    links,
    languages,
    labels: { skip: t("skip"), menu: t("menu"), language: t("language"), cta: { href: whatsapp, label: t("plan") } },
    footer: {
      note: t("footerNote"),
      tagline: t("tagline"),
      columns: [
        { title: t("explore"), links: links.map(({ href, label }) => ({ href, label })) },
        { title: t("contact"), links: [{ href: whatsapp, label: t("whatsapp") }] },
        { title: t("languages"), links: languages.map((l) => ({ href: l.href, label: l.label, lang: l.code })) },
      ],
    },
  };
}
