import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { Alert } from "@/components/form-bits";
import { PageHeader } from "@/components/shell/page-header";
import { apiFetch } from "@/lib/api";
import type { RecordSummary } from "@/lib/catalog";
import { KIND_STATUSES, money, PAYMENT_STATUSES, REVIEW_STATUSES, type Review, type BookingDetail, type Payment, type BookingSummary, type Instructions, type ListKind, type Ledger } from "@/lib/bookings";
import { accessToken, can, requireMe } from "@/lib/session";
import { BookingList, type ListState, type TourOption } from "./booking-list";
import { BookingView } from "./booking-detail";
import { BookingCalendar } from "./booking-calendar";
import { ViewSwitch } from "./view-switch";
import { PaymentsList, type PaymentListState } from "./payments-list";
import { ReviewsList, type ReviewListState } from "./reviews-list";

type Search = Promise<Record<string, string | string[] | undefined>>;
/** Today's date in Lalibela (UTC+3), as yyyy-mm-dd. */
function lalibelaToday() {
  return new Date(Date.now() + 3 * 3600_000).toISOString().slice(0, 10);
}

const GUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function tourOptions(token: string | null, allowed: boolean): Promise<TourOption[]> {
  if (!allowed) return [];
  const tours = (await apiFetch<RecordSummary[]>("/api/v1/catalog/tours", { token })).body.data ?? [];
  return tours.filter((x) => x.status !== "archived").map((x) => ({ id: x.id, title: `${x.heading ?? x.code ?? x.id}${x.status === "draft" ? " (draft)" : ""}` }));
}

/** Tours & Travel › Enquiries or Bookings: the shared table, paged on the server. */
export async function BookingListScreen({ kind, params, searchParams }: { kind: ListKind; params: Promise<{ locale: string }>; searchParams: Search }) {
  const { locale } = await params;
  const query = await searchParams;
  const me = await requireMe(locale);
  if (!can(me, "bookings.view")) notFound();
  const t = await getTranslations("bookings");
  const token = await accessToken();
  const one = (k: string) => (typeof query[k] === "string" ? (query[k] as string).slice(0, 100) : "");
  const size = Number(one("pageSize"));
  const status = KIND_STATUSES[kind].includes(one("status")) ? one("status") : "";
  const state: ListState = {
    status, search: one("search"), sort: ["start", "oldest"].includes(one("sort")) ? one("sort") : "",
    page: Math.max(1, Math.floor(Number(one("page"))) || 1), pageSize: [10, 25, 50, 100].includes(size) ? size : 25,
  };
  const api = new URLSearchParams({
    status: status || (kind === "enquiries" ? "open" : "booked"), page: String(state.page), pageSize: String(state.pageSize),
    ...(state.search ? { search: state.search } : {}), ...(state.sort ? { sort: state.sort } : {}),
  });
  const canAdd = can(me, "bookings.manage");
  // Calendar: a month (Lalibela time), with the trips overlapping the six weeks it shows.
  const calendar = one("view") === "calendar";
  const today = lalibelaToday();
  const month = /^\d{4}-(0[1-9]|1[0-2])$/.test(one("month")) ? one("month") : today.slice(0, 7);
  const first = new Date(`${month}-01T00:00:00Z`);
  const gridStart = new Date(first.getTime() - ((first.getUTCDay() + 6) % 7) * 864e5);
  const gridEnd = new Date(gridStart.getTime() + 41 * 864e5);
  const range = new URLSearchParams({ status: status || (kind === "enquiries" ? "open" : "booked"), page: "1", pageSize: "300",
    from: gridStart.toISOString().slice(0, 10), to: gridEnd.toISOString().slice(0, 10) });
  const [result, tours] = await Promise.all([
    apiFetch<{ items: BookingSummary[]; total: number }>(`/api/v1/bookings/bookings?${calendar ? range : api}`, { token }),
    tourOptions(token, canAdd && kind === "enquiries" && can(me, "catalog.view")),
  ]);
  return (
    <div className="flex flex-col">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <p style={{ margin: 0, fontSize: 12.5, color: "var(--muted-foreground)", lineHeight: 1.5, maxWidth: 760 }}>{t(`lead.${kind}`)}</p>
        <ViewSwitch locale={locale} kind={kind} calendar={calendar} labels={{ list: t("calendar.list"), calendar: t("calendar.label"), view: t("calendar.view") }} />
      </div>
      {!result.body.success ? <div className="mb-3"><Alert kind="error">{result.body.message}</Alert></div> : null}
      {calendar
        ? <BookingCalendar locale={locale} kind={kind} month={month} rows={result.body.data?.items ?? []} today={today} />
        : <BookingList locale={locale} kind={kind} rows={result.body.data?.items ?? []} total={result.body.data?.total ?? 0} state={state} canAdd={canAdd} tours={tours} />}
    </div>
  );
}

/** One enquiry or booking. The same page from either tab; the breadcrumb follows where it stands now. */
export async function BookingScreen({ params }: { params: Promise<{ locale: string; id: string }> }) {
  const { locale, id } = await params;
  if (!GUID.test(id)) notFound();
  const me = await requireMe(locale);
  if (!can(me, "bookings.view")) notFound();
  const t = await getTranslations("bookings");
  const nav = await getTranslations("nav");
  const token = await accessToken();
  const payView = can(me, "payments.view");
  const [result, ledger, instructions, tours] = await Promise.all([
    apiFetch<BookingDetail>(`/api/v1/bookings/bookings/${id}`, { token }),
    payView ? apiFetch<Ledger>(`/api/v1/payments/ledger/booking/${id}`, { token }) : null,
    payView ? apiFetch<Instructions>("/api/v1/payments/instructions/travel", { token }) : null,
    tourOptions(token, can(me, "bookings.quote") && can(me, "catalog.view")),
  ]);
  const b = result.body.data;
  if (!b) notFound();
  // The trip builder's places, by name (catalog ids are stored).
  const places = b.destinations.length && can(me, "catalog.view")
    ? new Map(((await apiFetch<RecordSummary[]>("/api/v1/catalog/destinations", { token })).body.data ?? []).map((d) => [d.id, d.heading ?? d.id]))
    : new Map<string, string>();
  const destinationNames = b.destinations.map((id) => places.get(id) ?? t("unknownPlace"));
  const tab = ["enquiry", "quoted", "declined"].includes(b.status) ? "enquiries" : "bookings";
  const ins = instructions?.body.data;
  const instructionsSet = Boolean(ins && (ins.accountNumber || ins.iban || Object.values(ins.texts).some(Boolean)));
  return (
    <div className="flex flex-col">
      <PageHeader crumbs={[{ label: nav("travel"), href: "/travel" }, { label: nav(tab), href: `/travel/${tab}` }, { label: b.reference }]}
        title={b.name} description={`${b.tourTitle ?? (b.source === "web_builder" ? t("customTrip") : t("privateTrip"))} · ${t(`status.${b.status}`)}`} />
      <BookingView booking={b} destinationNames={destinationNames} ledger={ledger?.body.data ?? null} instructionsSet={instructionsSet || !payView} tours={tours}
        can={{ manage: can(me, "bookings.manage"), quote: can(me, "bookings.quote"), payView, payRecord: can(me, "payments.record"), payConfirm: can(me, "payments.confirm") }} />
    </div>
  );
}

/** Tours & Travel › Payments: every payment and refund on bookings; those waiting for a second person first in the lead. */
export async function PaymentsScreen({ params, searchParams }: { params: Promise<{ locale: string }>; searchParams: Search }) {
  const { locale } = await params;
  const query = await searchParams;
  const me = await requireMe(locale);
  if (!can(me, "payments.view")) notFound();
  const t = await getTranslations("bookings");
  const token = await accessToken();
  const one = (k: string) => (typeof query[k] === "string" ? (query[k] as string).slice(0, 100) : "");
  const size = Number(one("pageSize"));
  const state: PaymentListState = {
    status: PAYMENT_STATUSES.includes(one("status")) ? one("status") : "", search: one("search"),
    page: Math.max(1, Math.floor(Number(one("page"))) || 1), pageSize: [10, 25, 50, 100].includes(size) ? size : 25,
  };
  const api = new URLSearchParams({ ownerType: "booking", page: String(state.page), pageSize: String(state.pageSize), ...(state.status ? { status: state.status } : {}), ...(state.search ? { search: state.search } : {}) });
  const [result, awaiting] = await Promise.all([
    apiFetch<{ items: Payment[]; total: number }>(`/api/v1/payments/payments?${api}`, { token }),
    apiFetch<{ items: Payment[]; total: number }>("/api/v1/payments/payments?ownerType=booking&status=awaiting_confirmation&page=1&pageSize=100", { token }),
  ]);
  const waiting = awaiting.body.data?.items ?? [];
  return (
    <div className="flex flex-col gap-3">
      <p style={{ margin: 0, fontSize: 12.5, color: "var(--muted-foreground)", lineHeight: 1.5, maxWidth: 760 }}>{t("pay.listLead")}</p>
      {waiting.length > 0 ? (
        <Alert kind="info">{t("pay.waitingBanner", { count: waiting.length, amount: money(waiting.reduce((a, p) => a + p.amountUsdCents, 0)) })}</Alert>
      ) : null}
      {!result.body.success ? <Alert kind="error">{result.body.message}</Alert> : null}
      <PaymentsList locale={locale} rows={result.body.data?.items ?? []} total={result.body.data?.total ?? 0} state={state} />
    </div>
  );
}

/** Tours & Travel › Reviews: what travellers wrote, to read and publish. */
export async function ReviewsScreen({ params, searchParams }: { params: Promise<{ locale: string }>; searchParams: Search }) {
  const { locale } = await params;
  const query = await searchParams;
  const me = await requireMe(locale);
  if (!can(me, "bookings.view")) notFound();
  const t = await getTranslations("reviews");
  const token = await accessToken();
  const one = (k: string) => (typeof query[k] === "string" ? (query[k] as string).slice(0, 100) : "");
  const size = Number(one("pageSize"));
  const state: ReviewListState = {
    status: (REVIEW_STATUSES as readonly string[]).includes(one("status")) ? one("status") : "", search: one("search"),
    page: Math.max(1, Math.floor(Number(one("page"))) || 1), pageSize: [10, 25, 50, 100].includes(size) ? size : 25,
  };
  const api = new URLSearchParams({ page: String(state.page), pageSize: String(state.pageSize), ...(state.status ? { status: state.status } : {}), ...(state.search ? { search: state.search } : {}) });
  const canManage = can(me, "bookings.manage");
  const [result, tours] = await Promise.all([
    apiFetch<{ items: Review[]; total: number; counts: Record<string, number> }>(`/api/v1/bookings/reviews?${api}`, { token }),
    tourOptions(token, canManage && can(me, "catalog.view")),
  ]);
  const pending = result.body.data?.counts.pending ?? 0;
  return (
    <div className="flex flex-col gap-3">
      <p style={{ margin: 0, fontSize: 12.5, color: "var(--muted-foreground)", lineHeight: 1.5, maxWidth: 760 }}>{t("lead")}</p>
      {pending > 0 ? <Alert kind="info">{t("pendingBanner", { count: pending })}</Alert> : null}
      {!result.body.success ? <Alert kind="error">{result.body.message}</Alert> : null}
      <ReviewsList locale={locale} rows={result.body.data?.items ?? []} total={result.body.data?.total ?? 0} state={state} canManage={canManage} tours={tours} />
    </div>
  );
}
