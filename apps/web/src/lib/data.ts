import { publicFetch } from "@lalibela/site-config/public-api";
import type { Locale } from "@lalibela/site-config";

/** Public Catalog and Content shapes the tours site shows (docs/modules/catalog/api-reference.md, docs/modules/content/api-reference.md). */
export interface ImageSource { format: string; width: number; height: number; url: string }
export interface Image {
  id: string; width: number; height: number; color: string | null; placeholder: string | null;
  alt: Record<string, string>; caption: Record<string, string>; credit: string | null; sources: ImageSource[];
}
export interface Ref { type: string; slug: string; name: string; latitude?: number | null; longitude?: number | null }

export interface TourCard {
  id: string; slug: string; locale: string; title: string; summary: string | null; days: number; nights: number; mode: string;
  themes: string[]; difficulty: string; priceOnRequest: boolean; from: From | null; cover: Image | null;
  destinations: Ref[]; festivals: Ref[]; featured: boolean; nextDeparture: string | null;
}
export interface From { priceCents: number; minTravellers: number }
export interface TourFacets {
  destinations: { key: string; name: string; count: number }[]; themes: { key: string; count: number }[];
  festivals: { key: string; name: string; count: number }[]; minDays: number; maxDays: number;
}
export interface Tour {
  id: string; slug: string; locale: string; alternates: Record<string, string>; title: string; summary: string | null; body: string | null;
  highlights: string[]; includes: string[]; excludes: string[]; meetingPoint: string | null; seo: { title: string; description: string };
  mode: string; days: number; nights: number; themes: string[]; difficulty: string; minTravellers: number; maxTravellers: number;
  start: Ref | null; end: Ref | null; destinations: Ref[]; festivals: Ref[];
  itinerary: { dayNumber: number; title: string | null; description: string | null; overnight: Ref | null; meals: string[]; attractions: { name: string }[]; image: Image | null }[];
  faqs: { question: string; answer: string }[];
  prices: { onRequest: boolean; tiers: { minTravellers: number; maxTravellers: number | null; priceCents: number }[]; from: From | null; singleSupplementCents: number | null };
  departures: Departure[];
  cover: Image | null; gallery: Image[]; publishedAtUtc: string | null; updatedAtUtc: string;
}
export interface Departure { id: string; startDate: string; endDate: string; priceCents: number; status: string; freeSeats: number; full: boolean; note: string | null; festival: Ref | null }
export interface DestinationCard { id: string; slug: string; locale: string; name: string; summary: string | null; region: string | null; bestMonths: number[]; cover: Image | null; featured: boolean }
export interface Destination {
  id: string; slug: string; locale: string; alternates: Record<string, string>; name: string; summary: string | null; body: string | null; highlights: string[];
  seo: { title: string; description: string }; region: string | null; latitude: number | null; longitude: number | null; bestMonths: number[];
  attractions: { name: string; description: string | null; kind: string; unesco: boolean; image: Image | null }[];
  cover: Image | null; gallery: Image[]; tours: TourCard[]; updatedAtUtc: string;
}
export interface DateRange { start: string; end: string }
export interface FestivalCard { id: string; slug: string; locale: string; name: string; summary: string | null; dates: DateRange[]; cover: Image | null }
export interface Festival {
  id: string; slug: string; locale: string; alternates: Record<string, string>; name: string; summary: string | null; body: string | null; highlights: string[];
  seo: { title: string; description: string | null }; dates: DateRange[]; destinations: Ref[];
  tours: TourCard[]; departures: { tour: Ref; departure: Departure }[]; cover: Image | null; gallery: Image[]; updatedAtUtc: string;
}

export interface SiteSettings {
  businessName: string | null; legalName: string | null; phone: string | null; whatsApp: string | null; email: string | null;
  street: string | null; town: string | null; region: string | null; country: string | null; postalCode: string | null;
  latitude: number | null; longitude: number | null; openingHours: Record<string, { opens: string; closes: string }>; social: Record<string, string>;
  tagline: string | null; hoursNote: string | null;
}
export interface PageSummary { id: string; kind: string; key: string | null; title: string; slug: string; summary: string | null; placement: string; sortOrder: number }
export interface Page {
  id: string; kind: string; key: string | null; locale: string; title: string; summary: string | null; answer: string | null; body: string | null;
  seoTitle: string | null; seoDescription: string | null; reviewedAtUtc: string | null; cover: (Image & { hasAlt: boolean }) | null;
  faqs: { question: string; answer: string }[]; links: { type: string; heading: string; slug: string }[]; alternates: Record<string, string>;
}

/** A former or archived address: where it lives now (slug null: the type's list, or the first destination's page). */
export interface Moved { moved: { type: string; slug: string | null; locale: string } }
export const isMoved = (x: object): x is Moved => "moved" in x;
export const movedPath = (m: Moved["moved"]) => `/${m.locale}/${m.type}s${m.slug ? `/${m.slug}` : ""}`;

const SITE = "travel";
const q = (params: Record<string, string | number | undefined>) =>
  new URLSearchParams(Object.entries(params).filter(([, v]) => v !== undefined && v !== "").map(([k, v]) => [k, String(v)])).toString();

export const tours = (locale: Locale, filters: Record<string, string | undefined> = {}) =>
  publicFetch<{ locale: string; items: TourCard[]; facets: TourFacets }>(`/api/v1/public/catalog/tours?${q({ locale, ...filters })}`, ["tours", "departures"]);
export const tour = (locale: Locale, slug: string) => publicFetch<Tour | Moved>(`/api/v1/public/catalog/tours/${encodeURIComponent(slug)}?locale=${locale}`, ["tours", "departures", "destinations", "festivals"]);
export const destinations = (locale: Locale) => publicFetch<DestinationCard[]>(`/api/v1/public/catalog/destinations?locale=${locale}`, ["destinations"]);
export const destination = (locale: Locale, slug: string) => publicFetch<Destination | Moved>(`/api/v1/public/catalog/destinations/${encodeURIComponent(slug)}?locale=${locale}`, ["destinations", "tours"]);
export const festivals = (locale: Locale) => publicFetch<FestivalCard[]>(`/api/v1/public/catalog/festivals?locale=${locale}`, ["festivals", "departures"]);
export const festival = (locale: Locale, slug: string) => publicFetch<Festival | Moved>(`/api/v1/public/catalog/festivals/${encodeURIComponent(slug)}?locale=${locale}`, ["festivals", "tours", "departures"]);
export const catalogSitemap = (locale: Locale) => publicFetch<{ type: string; slug: string; updatedAtUtc: string; alternates: Record<string, string>; images?: string[] }[]>(`/api/v1/public/catalog/sitemap?locale=${locale}`, ["sitemap"]);

export const settings = (locale: Locale) => publicFetch<SiteSettings>(`/api/v1/public/content/settings?site=${SITE}&locale=${locale}`, [`settings:${SITE}`]);
export const pages = (locale: Locale) => publicFetch<{ locale: string; items: PageSummary[] }>(`/api/v1/public/content/pages?site=${SITE}&locale=${locale}`, [`pages:${SITE}`]);
export const page = (locale: Locale, slug: string) =>
  publicFetch<Page | { redirect: string | null }>(`/api/v1/public/content/pages/${encodeURIComponent(slug)}?site=${SITE}&locale=${locale}`, [`pages:${SITE}`]);
export const resolveRedirect = (path: string) =>
  publicFetch<{ to: string; statusCode: number }>(`/api/v1/public/content/redirects/resolve?site=${SITE}&path=${encodeURIComponent(path)}`, [`redirects:${SITE}`]);

/** Display rates for showing prices in EUR, GBP and ETB (charged in US dollars). Refreshed by the worker's daily job. */
export const rates = () => publicFetch<{ base: string; rates: Record<string, number>; updatedAtUtc: string | null }>("/api/v1/public/payments/rates", ["rates"]);

export interface PublicReview { displayName: string; country: string | null; rating: number; title: string | null; text: string; locale: string; publishedAtUtc: string; tourTitle: string | null; tourSlug: string | null }
export interface ReviewList { items: PublicReview[]; count: number; average: number }
/** Published reviews, newest first; for one tour with its slug. Revalidated when staff publish or hide one. */
export const reviews = (locale: Locale, tour?: string, limit = 6) =>
  publicFetch<ReviewList>(`/api/v1/public/bookings/reviews?${q({ locale, tour, limit })}`, ["reviews"]);
