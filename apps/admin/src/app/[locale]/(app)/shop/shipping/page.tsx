import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { ShippingScreen } from "@/components/shop/shop-screens";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations("nav"))("shipping") };
}

export default function Page(props: { params: Promise<{ locale: string }> }) {
  return <ShippingScreen {...props} />;
}
