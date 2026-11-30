/** Catalog API shapes the admin uses (docs/modules/catalog/api-reference.md). */

export const RECORD_TYPES = ["tours", "destinations", "festivals"] as const;
export type RecordPlural = (typeof RECORD_TYPES)[number];
export type RecordType = "tour" | "destination" | "festival";
export const singular = (plural: RecordPlural): RecordType => plural.slice(0, -1) as RecordType;
export const isRecordPlural = (value: string): value is RecordPlural => (RECORD_TYPES as readonly string[]).includes(value);

export const LOCALES = [
  { code: "en", name: "English" },
  { code: "de", name: "Deutsch" },
  { code: "fr", name: "Français" },
] as const;

export const THEMES = ["history", "culture", "faith", "festivals", "trekking", "nature", "wildlife", "photography", "adventure", "people"] as const;
export const DIFFICULTIES = ["easy", "moderate", "challenging"] as const;
export const MEALS = ["breakfast", "lunch", "dinner"] as const;
export const MODES = ["private", "scheduled", "both"] as const;
export const ATTRACTION_KINDS = ["church", "monastery", "castle", "archaeological", "museum", "park", "lake", "mountain", "market", "village", "viewpoint", "other"] as const;
export const DEPARTURE_STATUSES = ["open", "guaranteed", "closed", "cancelled"] as const;

export type TranslationStatus = "missing" | "draft" | "reviewed";

export interface Texts {
  status?: TranslationStatus;
  title?: string; name?: string; summary?: string; body?: string;
  highlights?: string[]; includes?: string[]; excludes?: string[];
  meetingPoint?: string; seoTitle?: string; seoDescription?: string;
  description?: string; question?: string; answer?: string; note?: string;
}
export type Translations = Partial<Record<string, Texts>>;

export interface RecordSummary {
  id: string; type: RecordType; heading: string | null; code: string | null; status: "draft" | "published" | "archived";
  locales: Record<string, TranslationStatus>; preview: string | null; featured: boolean; sortOrder: number;
  days: number | null; mode: string | null; updatedAtUtc: string;
}

export interface MediaImage {
  id: string; width: number; height: number; color: string | null; placeholder: string | null;
  alt: Record<string, string>; caption: Record<string, string>; credit: string | null; hasAlt: boolean;
  sources: { format: string; width: number; height: number; url: string }[];
}

export interface LocaleState { status: TranslationStatus; slug: string | null; formerSlugs: string[] }
export interface PublishCheck { ready: boolean; problems: { code: string; message: string }[] }

export interface RecordDetail<S> {
  id: string; type: RecordType; status: "draft" | "published" | "archived"; version: string; heading: string | null;
  locales: Record<string, LocaleState>; translations: Translations; structure: S; publish: PublishCheck;
  images: Record<string, MediaImage>; publishedAtUtc: string | null; createdAtUtc: string; updatedAtUtc: string;
}

export interface TourDay { id: string; dayNumber: number; overnightDestinationId: string | null; meals: string[]; attractionIds: string[]; imageId: string | null; translations: Translations }
export interface TourFaq { id: string; position: number; translations: Translations }
export interface PriceTier { minTravellers: number; maxTravellers: number | null; priceCents: number }
export interface Prices { priceOnRequest: boolean; tiers: PriceTier[]; singleSupplementCents: number | null; depositPercent: number | null; defaultBands: { minTravellers: number; maxTravellers: number | null }[] }

export interface TourStructure {
  code: string; mode: string; days: number; nights: number; themes: string[]; difficulty: string; minTravellers: number; maxTravellers: number;
  startDestinationId: string | null; endDestinationId: string | null; destinationIds: string[]; festivalIds: string[];
  coverImageId: string | null; galleryImageIds: string[]; featured: boolean; sortOrder: number;
  itinerary: TourDay[]; faqs: TourFaq[]; prices: Prices;
}

export interface Attraction { id: string; kind: string; latitude: number | null; longitude: number | null; unesco: boolean; imageId: string | null; sortOrder: number; translations: Translations }

export interface DestinationStructure {
  region: string | null; latitude: number | null; longitude: number | null; bestMonths: number[];
  coverImageId: string | null; galleryImageIds: string[]; featured: boolean; sortOrder: number; attractions: Attraction[];
}

export interface DateRange { start: string; end: string }
export interface FestivalYear { year: number; computed: DateRange | null; override: DateRange | null; note: string | null; effective: DateRange | null }

export interface FestivalStructure {
  code: string; rule: "ethiopian" | "easter"; ethiopianMonth: number | null; ethiopianDay: number | null; easterOffsetDays: number | null;
  startOffsetDays: number; lengthDays: number; destinationIds: string[]; coverImageId: string | null; galleryImageIds: string[];
  sortOrder: number; dates: FestivalYear[];
}

export interface Departure {
  id: string; tourId: string; tourCode: string; tourTitle: string | null; startDate: string; endDate: string; seats: number; seatsHeld: number;
  freeSeats: number; full: boolean; priceCents: number; status: string; cancelReason: string | null; festivalId: string | null;
  notes: Record<string, string>; version: string;
}

/** A destination as the tour editor needs it: its name and its attractions to pick from. */
export interface PlaceOption { id: string; name: string; status: string; attractions: { id: string; name: string }[] }

export const heading = (t: Texts | undefined) => t?.title ?? t?.name ?? "";

export const dollars = (cents: number | null | undefined) =>
  cents == null ? "" : (cents / 100).toLocaleString("en-US", { style: "currency", currency: "USD", maximumFractionDigits: cents % 100 === 0 ? 0 : 2 });

/** "1500" or "1,500.50" typed by a person, as cents; null when it isn't a price. */
export function parseCents(value: string): number | null {
  const clean = value.replace(/[$,\s]/g, "");
  if (!/^\d+(\.\d{1,2})?$/.test(clean)) return null;
  return Math.round(Number(clean) * 100);
}
