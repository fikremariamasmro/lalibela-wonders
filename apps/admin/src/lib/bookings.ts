/** Bookings and Payments API shapes the admin uses (docs/modules/bookings/api-reference.md, docs/modules/payments/api-reference.md). */
export const BOOKING_STATUSES = ["enquiry", "quoted", "deposit_paid", "confirmed", "completed", "cancelled", "declined"] as const;
export type BookingStatus = (typeof BOOKING_STATUSES)[number];
export type ListKind = "enquiries" | "bookings";
/** The statuses each tab can filter on: open enquiries, and bookings from the deposit on (docs/modules/bookings/permissions.md#ui-rules). */
export const KIND_STATUSES: Record<ListKind, string[]> = {
  enquiries: ["enquiry", "quoted", "declined"],
  bookings: ["deposit_paid", "confirmed", "completed", "cancelled"],
};
export const INTERESTS = ["history", "culture", "faith", "festivals", "trekking", "nature", "wildlife", "photography", "adventure", "people"] as const;
export const PAYMENT_METHODS = ["bank_transfer", "card_link", "mobile_money", "cash", "other"] as const;
export const PAYMENT_STATUSES = ["awaiting_confirmation", "counted", "rejected"];
export const CURRENCIES = ["USD", "EUR", "GBP", "ETB"] as const;

export interface BookingSummary {
  id: string; reference: string; status: BookingStatus; source: string; tourTitle: string | null; name: string; email: string; country: string | null; locale: string;
  startDate: string | null; adults: number; children: number; totalCents: number; paidCents: number; assignedTo: string | null; assignedName: string | null;
  createdAtUtc: string; updatedAtUtc: string; endDate: string | null;
}
export interface QuoteLine { description: string; quantity: number; unitCents: number; totalCents: number }
export interface Quote {
  id: string; number: number; startDate: string; endDate: string; adults: number; children: number; totalCents: number; depositPercent: number; depositCents: number;
  validUntil: string; note: string | null; sentAtUtc: string; sentByName: string | null; lines: QuoteLine[];
}
export interface Traveller { id: string; name: string; nationality: string | null; birthDate: string | null; dietary: string | null; notes: string | null }
export interface StatusChange { from: string | null; to: string; reason: string | null; byName: string | null; atUtc: string }
export interface BookingDetail {
  id: string; reference: string; status: BookingStatus; source: string; tourId: string | null; tourCode: string | null; tourTitle: string | null;
  name: string; email: string; phone: string | null; country: string | null; locale: string; startDate: string | null; endDate: string | null; flexibleDates: boolean;
  adults: number; children: number; message: string | null; interests: string[];
  destinations: string[]; days: number | null; budget: string | null; comfort: string | null; assignedTo: string | null; assignedName: string | null;
  totalCents: number; depositCents: number; paidCents: number; cancelReason: string | null; quotes: Quote[]; travellers: Traveller[]; history: StatusChange[];
  actions: string[]; version: string; createdAtUtc: string; updatedAtUtc: string;
}
export interface QuoteDraft { tourId: string | null; tourTitle: string | null; days: number; lines: QuoteLine[]; depositPercent: number; priceOnRequest: boolean }
export interface BookingCounts { byStatus: Record<string, number>; newToday: number; departuresNext30Days: number; openEnquiries: number }

export interface Payment {
  id: string; ownerType: string; ownerId: string; ownerReference: string; kind: "payment" | "refund"; amountCents: number; currency: string; rateToUsd: number; amountUsdCents: number;
  method: string; reference: string | null; receivedOn: string; note: string | null; status: "counted" | "awaiting_confirmation" | "rejected";
  recordedBy: string | null; recordedByName: string | null; confirmedBy: string | null; confirmedByName: string | null; confirmedAtUtc: string | null; rejectReason: string | null; createdAtUtc: string;
}
export interface PaymentRequest { id: string; kind: "deposit" | "balance"; amountUsdCents: number; dueOn: string; status: "open" | "paid" | "cancelled" }
export interface Ledger { ownerType: string; ownerId: string; requests: PaymentRequest[]; payments: Payment[]; paidUsdCents: number; dueUsdCents: number; awaitingUsdCents: number; confirmAboveUsdCents: number }
export interface Instructions {
  site: string; bankName: string | null; accountName: string | null; accountNumber: string | null; swift: string | null; iban: string | null;
  texts: Record<string, string | null>; version: string; updatedAtUtc: string;
}

/** US$ 1,234.50 from cents. */
export const money = (cents: number, currency = "USD") =>
  `${currency === "USD" ? "US$" : currency} ${(cents / 100).toLocaleString("en-GB", { minimumFractionDigits: cents % 100 === 0 ? 0 : 2, maximumFractionDigits: 2 })}`;

/** 12 Jan 2027 from an ISO date (yyyy-mm-dd) without shifting it across time zones. */
export const day = (iso: string | null | undefined) =>
  iso ? new Date(`${iso.slice(0, 10)}T12:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }) : "—";

export const party = (adults: number, children: number) => `${adults} adult${adults === 1 ? "" : "s"}${children ? `, ${children} child${children === 1 ? "" : "ren"}` : ""}`;

export const flag = (country: string | null) =>
  country && /^[A-Z]{2}$/.test(country) ? String.fromCodePoint(...[...country].map((c) => 0x1f1e6 + c.charCodeAt(0) - 65)) : "";

export const REVIEW_STATUSES = ["pending", "published", "hidden"] as const;
export interface Review {
  id: string; bookingId: string | null; bookingReference: string | null; tourId: string | null; tourTitle: string | null; displayName: string; country: string | null;
  locale: string; rating: number; title: string | null; text: string; status: (typeof REVIEW_STATUSES)[number]; source: "guest" | "imported"; sourceNote: string | null;
  createdAtUtc: string; publishedAtUtc: string | null; moderatedByName: string | null; version: string;
}
