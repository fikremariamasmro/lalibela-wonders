import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { Package, ShoppingCart, Truck, UserRound } from "lucide-react";
import { publicUrl } from "@lalibela/site-config";
import { WorkspacePreview } from "@/components/shell/workspace-preview";
import { requireMe } from "@/lib/session";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations("workspace"))("shop.title") };
}

/** Shop (shop.lalibelawonderstours.com): handmade crosses, icons and textiles. */
export default async function ShopWorkspace({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  await requireMe(locale);
  const t = await getTranslations("workspace");
  return (
    <WorkspacePreview title={t("shop.title")} description={t("shop.description")} site={publicUrl("shop")} siteLabel={t("site")} siteState={t("siteSoon")}
      plannedTitle={t("planned")} planned={[
        { icon: Package, title: t("shop.products"), text: t("shop.productsText"), phase: t("phase", { n: 2 }) },
        { icon: ShoppingCart, title: t("shop.orders"), text: t("shop.ordersText"), phase: t("phase", { n: 2 }) },
        { icon: Truck, title: t("shop.shipping"), text: t("shop.shippingText"), phase: t("phase", { n: 2 }) },
        { icon: UserRound, title: t("shop.customers"), text: t("shop.customersText"), phase: t("phase", { n: 2 }) },
      ]} />
  );
}
