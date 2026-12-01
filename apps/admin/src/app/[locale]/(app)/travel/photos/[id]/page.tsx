import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { PhotoPage } from "@/components/media/photo-page";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations("media"))("image") };
}

export default function Page(props: { params: Promise<{ locale: string; id: string }> }) {
  return <PhotoPage module="travel" {...props} />;
}
