import { publicFetch } from "@lalibela/site-config/public-api";
import { apiUrl, type Locale } from "@lalibela/site-config";

/** Public Shop and Content shapes the shop shows (docs/modules/shop/api-reference.md, docs/modules/content/api-reference.md). */
export interface ImageSource { format: string; width: number; height: number; url: string }
export interface Image {
  id: string; width: number; height: number; color: string | null; placeholder: string | null;
  alt: Record<string, string>; caption: Record<string, string>; credit: string | null; sources: ImageSource[];
}
export interface Ref { slug: string; name: string }
export interface Category { slug: string; name: string; summary: string | null; cover: Image | null; count: number }
export interface ProductCard {
  slug: string; title: string; summary: string | null; cover: Image | null; priceFromCents: number | null; inStock: boolean;
  category: Ref | null; artisan: string | null; featured: boolean;
  /** The highest price of its options: "from" only when it differs from the lowest. */
  priceToCents: number | null; left: number; second: Image | null;
}
export interface Variant { id: string; sku: string; option: string | null; priceCents: number; weightGrams: number; available: number }
export interface Artisan { name: string; story: string | null; photo: Image | null; place: string | null }
export interface Product {
  id: string; slug: string; locale: string; alternates: Record<string, string>; title: string; summary: string | null; body: string | null; care: string | null;
  seoTitle: string; seoDescription: string; materials: string[]; origin: string | null; category: Ref | null; artisan: Artisan | null;
  cover: Image | null; gallery: Image[]; variants: Variant[]; updatedAtUtc: string;
}
export interface OrderChange { from: string | null; to: string; reason: string | null; atUtc: string }
export interface TrackedOrder {
  reference: string; status: string; locale: string; createdAtUtc: string;
  lines: { title: string; option: string | null; quantity: number; unitCents: number; totalCents: number }[];
  subtotalCents: number; shippingCents: number; totalCents: number; paidCents: number; method: string; daysMin: number; daysMax: number;
  name: string; city: string; country: string; carrier: string | null; trackingNumber: string | null; reservedUntilUtc: string;
  shippingConfirmed: boolean; instructions: string | null; history: OrderChange[];
}
export interface SiteSettings {
  businessName: string | null; phone: string | null; whatsApp: string | null; email: string | null; tagline: string | null;
}
export interface PageSummary { id: string; kind: string; key: string | null; title: string; slug: string; placement: string }

/** A product's former address: where it lives now. */
export interface Moved { moved: { slug: string | null } }
export const isMoved = (x: object): x is Moved => "moved" in x;

const SITE = "shop";
const q = (params: Record<string, string | number | undefined>) =>
  new URLSearchParams(Object.entries(params).filter(([, v]) => v !== undefined && v !== "").map(([k, v]) => [k, String(v)])).toString();

// Cache tags: the API's `shop.changed` tags, prefixed `shop:` by the worker (docs/standards/revalidation.md).
export const categories = (locale: Locale) => publicFetch<Category[]>(`/api/v1/public/shop/categories?locale=${locale}`, ["shop:categories", "shop:products"]);
export const products = (locale: Locale, filters: { category?: string; artisan?: string; sort?: string } = {}) =>
  publicFetch<{ locale: string; items: ProductCard[] }>(`/api/v1/public/shop/products?${q({ locale, ...filters })}`, ["shop:products", "shop:categories", "shop:artisans"]);
export const product = (locale: Locale, slug: string) =>
  publicFetch<Product | Moved>(`/api/v1/public/shop/products/${encodeURIComponent(slug)}?locale=${locale}`, ["shop:products", "shop:artisans", "shop:categories"]);
export const artisans = (locale: Locale) => publicFetch<Artisan[]>(`/api/v1/public/shop/artisans?locale=${locale}`, ["shop:artisans"]);

export const settings = (locale: Locale) => publicFetch<SiteSettings>(`/api/v1/public/content/settings?site=${SITE}&locale=${locale}`, [`settings:${SITE}`]);
/** The tours site's settings: the shop falls back to its phone, WhatsApp and email until the shop has its own. */
export const travelSettings = (locale: Locale) => publicFetch<SiteSettings>(`/api/v1/public/content/settings?site=travel&locale=${locale}`, ["settings:travel"]);
export const pages = (locale: Locale) => publicFetch<{ locale: string; items: PageSummary[] }>(`/api/v1/public/content/pages?site=${SITE}&locale=${locale}`, [`pages:${SITE}`]);
export const rates = () => publicFetch<{ base: string; rates: Record<string, number>; updatedAtUtc: string | null }>("/api/v1/public/payments/rates", ["rates"]);

/** An order by its private link: never cached, it changes as staff work on it. */
export async function trackOrder(token: string, locale: Locale): Promise<TrackedOrder | null> {
  if (!/^[A-Za-z0-9_-]{20,100}$/.test(token)) return null;
  try {
    const response = await fetch(`${apiUrl()}/api/v1/public/shop/orders/track/${encodeURIComponent(token)}?locale=${locale}`, { cache: "no-store", headers: { Accept: "application/json" } });
    if (!response.ok) return null;
    return ((await response.json()) as { data?: TrackedOrder }).data ?? null;
  } catch {
    return null;
  }
}

/** The smallest stored size of an image in a web format, for the cart's thumbnails. */
export function thumbUrl(image: Image | null | undefined): string | null {
  if (!image) return null;
  const webp = image.sources.filter((s) => s.format === "webp").sort((a, b) => a.width - b.width);
  return (webp[0] ?? image.sources[0])?.url ?? null;
}
