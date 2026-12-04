import type { MediaImage } from "@/lib/catalog";

/** Shop API shapes the admin uses (docs/modules/shop/api-reference.md). */
export const ORDER_STATUSES = ["placed", "paid", "cleared", "packed", "shipped", "delivered", "cancelled"] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];
export const CHECKLIST = ["handmade", "receipt", "customs", "photos"] as const;
export const METHODS = ["standard", "express"] as const;

export interface LocaleTexts { status: string | null; slug: string | null; name: string | null; title: string | null; summary: string | null; body: string | null; care: string | null; seoTitle: string | null; seoDescription: string | null }
export interface Category { id: string; code: string; coverImageId: string | null; cover: MediaImage | null; sortOrder: number; active: boolean; texts: Record<string, LocaleTexts>; products: number; version: string }
export interface Artisan { id: string; name: string; destinationId: string | null; place: string | null; photoId: string | null; photo: MediaImage | null; sortOrder: number; active: boolean; stories: Record<string, string | null>; products: number; version: string }
export interface Variant { id: string; sku: string; position: number; options: Record<string, string>; priceCents: number; weightGrams: number; onHand: number; reserved: number; active: boolean }
export interface ProductSummary {
  id: string; code: string; title: string | null; status: "draft" | "published" | "archived"; categoryId: string | null; category: string | null; coverImageId: string | null; preview: string | null;
  priceFromCents: number | null; available: number; variantCount: number; locales: Record<string, string>; featured: boolean; sortOrder: number; updatedAtUtc: string;
}
export interface ProductDetail {
  id: string; code: string; status: ProductSummary["status"]; categoryId: string | null; artisanId: string | null; materials: string[]; originDestinationId: string | null; hsCode: string | null;
  coverImageId: string | null; galleryImageIds: string[]; featured: boolean; sortOrder: number; texts: Record<string, LocaleTexts>; variants: Variant[]; ready: boolean;
  problems: { code: string; message: string }[]; publishedAtUtc: string | null; updatedAtUtc: string; version: string; images: Record<string, MediaImage>;
}
export interface StockMovement { id: string; variantId: string; sku: string; change: number; reason: string; orderReference: string | null; note: string | null; byName: string | null; atUtc: string }
export interface Rate { id?: string; method: string; maxWeightGrams: number; priceCents: number; daysMin: number; daysMax: number }
export interface Zone { id: string | null; name: string; countries: string[]; active: boolean; sortOrder?: number; rates: Rate[] }

export interface OrderSummary {
  id: string; reference: string; status: OrderStatus; name: string; email: string; country: string; locale: string; itemCount: number; totalCents: number; paidCents: number;
  method: string; reservedUntilUtc: string; createdAtUtc: string; shippedAtUtc: string | null; shippingConfirmed: boolean;
}
export interface OrderLine { variantId: string; productId: string; title: string; option: string | null; sku: string; unitCents: number; quantity: number; totalCents: number; weightGrams: number }
export interface OrderDetail {
  id: string; reference: string; status: OrderStatus; name: string; email: string; phone: string | null; locale: string;
  address: { name: string; line1: string; line2: string | null; city: string; region: string | null; postalCode: string | null; country: string };
  method: string; subtotalCents: number; shippingCents: number; totalCents: number; paidCents: number; weightGrams: number; daysMin: number; daysMax: number; reservedUntilUtc: string;
  shippingConfirmedAtUtc: string | null; shippingConfirmedByName: string | null;
  checklist: Record<string, boolean>; clearedByName: string | null; clearedAtUtc: string | null; carrier: string | null; trackingNumber: string | null;
  shippedAtUtc: string | null; deliveredAtUtc: string | null; cancelReason: string | null; giftMessage: string | null; note: string | null;
  lines: OrderLine[]; history: { from: string | null; to: string; reason: string | null; byName: string | null; atUtc: string }[]; actions: string[]; version: string; createdAtUtc: string;
}
export interface OrderCounts { byStatus: Record<string, number>; newToday: number; toPack: number; lowStock: number; paidThisMonthCents: number; toConfirm: number }

export const grams = (g: number) => (g >= 1000 ? `${(g / 1000).toLocaleString("en-GB", { maximumFractionDigits: 2 })} kg` : `${g} g`);
