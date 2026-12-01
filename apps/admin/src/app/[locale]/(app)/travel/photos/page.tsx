import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { PhotosPage } from "@/components/media/photos-page";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations("nav"))("photos") };
}

export default function Page(props: { params: Promise<{ locale: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  return <PhotosPage module="travel" {...props} />;
}
