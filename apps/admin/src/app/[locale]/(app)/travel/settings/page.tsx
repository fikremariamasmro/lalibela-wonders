import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { SettingsScreen } from "@/components/content/content-screens";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations("nav"))("siteSettings") };
}

export default function Page(props: { params: Promise<{ locale: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  return <SettingsScreen site="travel" {...props} />;
}
