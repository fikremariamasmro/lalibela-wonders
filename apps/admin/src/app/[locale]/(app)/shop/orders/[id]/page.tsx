import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { OrderScreen } from "@/components/shop/shop-screens";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations("shop"))("order.pageTitle") };
}

export default function Page(props: { params: Promise<{ locale: string; id: string }> }) {
  return <OrderScreen {...props} />;
}
