import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { publicUrl } from "@lalibela/site-config";
import { ModuleOverview } from "@/components/shell/module-overview";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations("nav"))("news") };
}

export default function Page() {
  return <ModuleOverview module="news" site={publicUrl("media")} />;
}
