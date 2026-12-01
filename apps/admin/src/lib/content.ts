/** Content API shapes the admin uses (docs/modules/content/api-reference.md). */
export type Site = "travel" | "shop" | "news";
export type PageKind = "standard" | "faq" | "legal" | "guide";
export const PAGE_KINDS: PageKind[] = ["standard", "faq", "legal", "guide"];
export const PAGE_KEYS = ["about", "contact", "faq", "privacy", "terms", "booking-terms", "cookies"] as const;
export const PLACEMENTS = ["header", "footer", "none"] as const;

export interface PageTexts {
  status?: string; reviewedAtUtc?: string; title?: string; summary?: string; answer?: string; body?: string;
  seoTitle?: string; seoDescription?: string; question?: string; tagline?: string; hoursNote?: string;
}
export type PageTranslations = Partial<Record<string, PageTexts>>;
export interface PageLocaleState { status: "missing" | "draft" | "reviewed"; slug: string | null; formerSlugs: string[]; reviewedAtUtc: string | null }

export type PageSummary = {
  id: string; site: Site; kind: PageKind; key: string | null; status: string; title: string | null; placement: string; sortOrder: number;
  locales: Record<string, string>; slug: string | null; updatedAtUtc: string;
};

export interface PageDetail {
  id: string; site: Site; kind: PageKind; key: string | null; status: string; coverImageId: string | null; placement: string; sortOrder: number;
  translations: PageTranslations; locales: Record<string, PageLocaleState>;
  faqs: { id: string; position: number; translations: PageTranslations }[];
  links: { entityType: "tour" | "destination"; entityId: string; heading: string | null; published: boolean }[];
  check: { ready: boolean; problems: { code: string; message: string }[] };
  version: string; publishedAtUtc: string | null; updatedAtUtc: string;
}

export interface DayHours { opens: string; closes: string }
export interface SiteSettings {
  site: Site; businessName: string | null; legalName: string | null; phone: string | null; whatsApp: string | null; email: string | null;
  street: string | null; town: string | null; region: string | null; country: string | null; postalCode: string | null;
  latitude: number | null; longitude: number | null; openingHours: Record<string, DayHours>; social: Record<string, string>;
  translations: PageTranslations; version: string; updatedAtUtc: string;
}

export type Redirect = { id: string; site: Site; from: string; to: string; statusCode: number; source: string; note: string | null; version: string; updatedAtUtc: string };

export const DAYS = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"] as const;
export const NETWORKS = ["facebook", "instagram", "tiktok", "youtube", "tripadvisor", "x", "linkedin"] as const;

/** The public app of each site, for "view on site" links and search previews. */
export const SITE_APP = { travel: "web", shop: "shop", news: "media" } as const;
