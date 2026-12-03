import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { ProductsScreen } from "@/components/shop/shop-screens";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations("nav"))("products") };
}

export default function Page(props: { params: Promise<{ locale: string }> }) {
  return <ProductsScreen {...props} />;
}
