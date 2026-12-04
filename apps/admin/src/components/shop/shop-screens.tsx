import Link from "next/link";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { ExternalLink, PackageCheck, PackageX, Scale, ShoppingCart, Wallet } from "lucide-react";
import { Badge, StatCard } from "@lalibela/ui";
import { publicUrl } from "@lalibela/site-config";
import { Alert } from "@/components/form-bits";
import { PageHeader } from "@/components/shell/page-header";
import { apiFetch } from "@/lib/api";
import { money, type Ledger } from "@/lib/bookings";
import type { RecordSummary } from "@/lib/catalog";
import { ORDER_STATUSES, type Artisan, type Category, type OrderCounts, type OrderDetail, type OrderSummary, type ProductDetail, type ProductSummary, type StockMovement, type Zone } from "@/lib/shop";
import { accessToken, can, requireMe } from "@/lib/session";
import { OrdersList, type OrderListState } from "./orders-list";
import { OrderView } from "./order-detail";
import { ProductsList } from "./products-list";
import { ProductEditor } from "./product-editor";
import { ArtisansList, CategoriesList } from "./categories-artisans";
import { ShippingForm } from "./shipping-form";

type Params = Promise<{ locale: string }>;
type Search = Promise<Record<string, string | string[] | undefined>>;
const GUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const lead = (text: string) => <p style={{ margin: "0 0 12px", fontSize: 12.5, color: "var(--muted-foreground)", lineHeight: 1.5, maxWidth: 760 }}>{text}</p>;

async function places(token: string | null) {
  return ((await apiFetch<RecordSummary[]>("/api/v1/catalog/destinations", { token })).body.data ?? []).map((d) => ({ id: d.id, name: d.heading ?? d.id }));
}

/** Shop › Overview: what needs doing (orders to pack, waiting for payment, low stock), this month's sales, the latest orders. */
export async function ShopOverviewScreen({ params }: { params: Params }) {
  const { locale } = await params;
  const me = await requireMe(locale);
  const t = await getTranslations("shop");
  const token = await accessToken();
  const orders = can(me, "shop.orders.view");
  const [counts, latest] = await Promise.all([
    orders ? apiFetch<OrderCounts>("/api/v1/shop/orders/summary", { token }) : null,
    orders ? apiFetch<{ items: OrderSummary[] }>("/api/v1/shop/orders?page=1&pageSize=6", { token }) : null,
  ]);
  const c = counts?.body.data;
  const card = { background: "var(--card)", borderColor: "var(--border)" } as const;
  const site = publicUrl("shop");
  return (
    <div className="flex min-w-0 flex-col gap-4">
      {c ? (
        <div className="grid gap-4" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))" }}>
          <StatCard label={t("overview.toPack")} value={c.toPack} sublabel={t("overview.toPackHint")} color="amber" icon={<PackageCheck className="size-5" />} href={`/${locale}/shop/orders?status=paid`} />
          <StatCard label={t("overview.toConfirm")} value={c.toConfirm} sublabel={t("overview.toConfirmHint")} color="blue" icon={<Scale className="size-5" />} href={`/${locale}/shop/orders?status=placed`} />
          <StatCard label={t("overview.awaiting")} value={(c.byStatus.placed ?? 0) - c.toConfirm} sublabel={t("overview.awaitingHint")} color="violet" icon={<ShoppingCart className="size-5" />} href={`/${locale}/shop/orders?status=placed`} />
          <StatCard label={t("overview.month")} value={money(c.paidThisMonthCents)} sublabel={t("overview.newToday", { count: c.newToday })} color="green" icon={<Wallet className="size-5" />} />
          <StatCard label={t("overview.lowStock")} value={c.lowStock} sublabel={t("overview.lowStockHint")} color="red" icon={<PackageX className="size-5" />} href={`/${locale}/shop/products`} />
        </div>
      ) : null}
      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        {latest ? (
          <section className="flex flex-col gap-3 rounded-2xl border p-5" style={card}>
            <h2 style={{ margin: 0, fontSize: 15, fontWeight: 700 }}>{t("overview.latest")}</h2>
            {(latest.body.data?.items ?? []).length === 0 ? <p style={{ margin: 0, fontSize: 13, color: "var(--muted-foreground)" }}>{t("order.empty")}</p> : (
              <ul className="flex flex-col" style={{ listStyle: "none", margin: 0, padding: 0 }}>
                {latest.body.data!.items.map((o) => (
                  <li key={o.id} style={{ borderBottom: "1px solid var(--border)" }}>
                    <Link href={`/${locale}/shop/orders/${o.id}`} className="flex items-center justify-between gap-3 py-2.5" style={{ fontSize: 13, color: "var(--foreground)", textDecoration: "none" }}>
                      <span className="flex min-w-0 flex-col"><span className="truncate" style={{ fontWeight: 600 }}>{o.name}</span><span style={{ fontSize: 12, color: "var(--muted-foreground)" }}>{o.reference} · {t("order.pieces", { count: o.itemCount })} · {money(o.totalCents)}</span></span>
                      <Badge label={t(`status.${o.status}`)} variant={o.status === "paid" || o.status === "cleared" ? "warning" : o.status === "delivered" ? "success" : "neutral"} />
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>
        ) : null}
        <section className="flex flex-col gap-3 rounded-2xl border p-5" style={card}>
          <h2 style={{ margin: 0, fontSize: 15, fontWeight: 700 }}>{t("overview.site")}</h2>
          <a href={site} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 hover:underline" style={{ fontSize: 14, fontWeight: 700, color: "var(--primary)" }}>{site.replace(/^https?:\/\//, "")}<ExternalLink className="size-3.5" aria-hidden /></a>
          <p style={{ margin: 0, fontSize: 12.5, color: "var(--muted-foreground)", lineHeight: 1.5 }}>{t("overview.siteHint")}</p>
        </section>
      </div>
    </div>
  );
}

export async function OrdersScreen({ params, searchParams }: { params: Params; searchParams: Search }) {
  const { locale } = await params;
  const query = await searchParams;
  const me = await requireMe(locale);
  if (!can(me, "shop.orders.view")) notFound();
  const t = await getTranslations("shop");
  const one = (k: string) => (typeof query[k] === "string" ? (query[k] as string).slice(0, 100) : "");
  const size = Number(one("pageSize"));
  const state: OrderListState = {
    status: (ORDER_STATUSES as readonly string[]).includes(one("status")) ? one("status") : "", search: one("search"),
    page: Math.max(1, Math.floor(Number(one("page"))) || 1), pageSize: [10, 25, 50, 100].includes(size) ? size : 25,
  };
  const api = new URLSearchParams({ page: String(state.page), pageSize: String(state.pageSize), ...(state.status ? { status: state.status } : {}), ...(state.search ? { search: state.search } : {}) });
  const result = await apiFetch<{ items: OrderSummary[]; total: number }>(`/api/v1/shop/orders?${api}`, { token: await accessToken() });
  return (
    <div className="flex flex-col">
      {lead(t("order.lead"))}
      {!result.body.success ? <div className="mb-3"><Alert kind="error">{result.body.message}</Alert></div> : null}
      <OrdersList locale={locale} rows={result.body.data?.items ?? []} total={result.body.data?.total ?? 0} state={state} />
    </div>
  );
}

export async function OrderScreen({ params }: { params: Promise<{ locale: string; id: string }> }) {
  const { locale, id } = await params;
  if (!GUID.test(id)) notFound();
  const me = await requireMe(locale);
  if (!can(me, "shop.orders.view")) notFound();
  const nav = await getTranslations("nav");
  const t = await getTranslations("shop");
  const token = await accessToken();
  const payView = can(me, "payments.view");
  const [result, ledger] = await Promise.all([
    apiFetch<OrderDetail>(`/api/v1/shop/orders/${id}`, { token }),
    payView ? apiFetch<Ledger>(`/api/v1/payments/ledger/order/${id}`, { token }) : null,
  ]);
  const o = result.body.data;
  if (!o) notFound();
  return (
    <div className="flex flex-col">
      <PageHeader crumbs={[{ label: nav("shop"), href: "/shop" }, { label: nav("orders"), href: "/shop/orders" }, { label: o.reference }]}
        title={o.name} description={`${t("order.pieces", { count: o.lines.reduce((a, l) => a + l.quantity, 0) })} · ${money(o.totalCents)} · ${t(`status.${o.status}`)}`} />
      <OrderView order={o} ledger={ledger?.body.data ?? null}
        can={{ manage: can(me, "shop.orders.manage"), payView, payRecord: can(me, "payments.record"), payConfirm: can(me, "payments.confirm") }} />
    </div>
  );
}

export async function ProductsScreen({ params }: { params: Params }) {
  const { locale } = await params;
  const me = await requireMe(locale);
  if (!can(me, "shop.view")) notFound();
  const t = await getTranslations("shop");
  const token = await accessToken();
  const [products, categories] = await Promise.all([
    apiFetch<ProductSummary[]>("/api/v1/shop/products", { token }),
    apiFetch<Category[]>("/api/v1/shop/categories", { token }),
  ]);
  return (
    <div className="flex flex-col">
      {lead(t("product.lead"))}
      {!products.body.success ? <div className="mb-3"><Alert kind="error">{products.body.message}</Alert></div> : null}
      <ProductsList locale={locale} items={products.body.data ?? []} categories={categories.body.data ?? []} canCreate={can(me, "shop.catalog.manage")} />
    </div>
  );
}

export async function ProductScreen({ params }: { params: Promise<{ locale: string; id: string }> }) {
  const { locale, id } = await params;
  if (!GUID.test(id)) notFound();
  const me = await requireMe(locale);
  if (!can(me, "shop.view")) notFound();
  const nav = await getTranslations("nav");
  const t = await getTranslations("shop");
  const token = await accessToken();
  const [product, categories, artisans, stock, placeList] = await Promise.all([
    apiFetch<ProductDetail>(`/api/v1/shop/products/${id}`, { token }),
    apiFetch<Category[]>("/api/v1/shop/categories", { token }),
    apiFetch<Artisan[]>("/api/v1/shop/artisans", { token }),
    apiFetch<StockMovement[]>(`/api/v1/shop/products/${id}/stock`, { token }),
    can(me, "catalog.view") ? places(token) : Promise.resolve([]),
  ]);
  const p = product.body.data;
  if (!p) notFound();
  const title = p.texts.en?.title ?? t("product.untitled");
  return (
    <div className="flex flex-col">
      <PageHeader crumbs={[{ label: nav("shop"), href: "/shop" }, { label: nav("products"), href: "/shop/products" }, { label: title }]} title={title}
        description={`${p.code} · ${t(`productStatus.${p.status}`)}`} />
      <ProductEditor product={p} categories={categories.body.data ?? []} artisans={artisans.body.data ?? []} places={placeList} stock={stock.body.data ?? []}
        shopUrl={publicUrl("shop")} can={{ edit: can(me, "shop.catalog.manage") }} />
    </div>
  );
}

export async function CategoriesScreen({ params }: { params: Params }) {
  const { locale } = await params;
  const me = await requireMe(locale);
  if (!can(me, "shop.view")) notFound();
  const t = await getTranslations("shop");
  const result = await apiFetch<Category[]>("/api/v1/shop/categories", { token: await accessToken() });
  return <div className="flex flex-col">{lead(t("category.lead"))}<CategoriesList items={result.body.data ?? []} canEdit={can(me, "shop.catalog.manage")} /></div>;
}

export async function ArtisansScreen({ params }: { params: Params }) {
  const { locale } = await params;
  const me = await requireMe(locale);
  if (!can(me, "shop.view")) notFound();
  const t = await getTranslations("shop");
  const token = await accessToken();
  const [result, placeList] = await Promise.all([apiFetch<Artisan[]>("/api/v1/shop/artisans", { token }), can(me, "catalog.view") ? places(token) : Promise.resolve([])]);
  return <div className="flex flex-col">{lead(t("artisan.lead"))}<ArtisansList items={result.body.data ?? []} places={placeList} canEdit={can(me, "shop.catalog.manage")} /></div>;
}

export async function ShippingScreen({ params }: { params: Params }) {
  const { locale } = await params;
  const me = await requireMe(locale);
  if (!can(me, "shop.view")) notFound();
  const result = await apiFetch<Zone[]>("/api/v1/shop/shipping", { token: await accessToken() });
  return <ShippingForm zones={result.body.data ?? []} canEdit={can(me, "shop.settings.manage")} />;
}
