import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { PageScreen } from "@/components/content/content-screens";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations("content"))("editor") };
}

export default function Page(props: { params: Promise<{ locale: string; id: string }> }) {
  return <PageScreen site="travel" {...props} />;
}
