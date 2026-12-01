import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { PagesScreen } from "@/components/content/content-screens";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations("nav"))("pages") };
}

export default function Page(props: { params: Promise<{ locale: string }> }) {
  return <PagesScreen site="travel" {...props} />;
}
