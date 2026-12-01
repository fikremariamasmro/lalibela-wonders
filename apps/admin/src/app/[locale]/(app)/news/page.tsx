import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { BookOpen, Film, Images, Newspaper } from "lucide-react";
import { publicUrl } from "@lalibela/site-config";
import { WorkspacePreview } from "@/components/shell/workspace-preview";
import { requireMe } from "@/lib/session";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations("workspace"))("news.title") };
}

/** News & Stories (media.lalibelawonderstours.com): stories, travel guides and films. */
export default async function NewsWorkspace({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  await requireMe(locale);
  const t = await getTranslations("workspace");
  return (
    <WorkspacePreview title={t("news.title")} description={t("news.description")} site={publicUrl("media")} siteLabel={t("site")} siteState={t("siteSoon")}
      plannedTitle={t("planned")} planned={[
        { icon: Newspaper, title: t("news.stories"), text: t("news.storiesText"), phase: t("phase", { n: 3 }) },
        { icon: BookOpen, title: t("news.guides"), text: t("news.guidesText"), phase: t("phase", { n: 1 }) },
        { icon: Film, title: t("news.films"), text: t("news.filmsText"), phase: t("phase", { n: 3 }) },
        { icon: Images, title: t("news.galleries"), text: t("news.galleriesText"), phase: t("phase", { n: 3 }) },
      ]} />
  );
}
