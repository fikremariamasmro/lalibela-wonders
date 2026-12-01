import { redirect } from "next/navigation";

/** The shared library became each module's Photos tab; old links land on Tours & Travel's, where the existing photos are. */
export default async function MediaRedirect({ params, searchParams }: { params: Promise<{ locale: string }>; searchParams: Promise<Record<string, string>> }) {
  const { locale } = await params;
  const query = new URLSearchParams(await searchParams).toString();
  redirect(`/${locale}/travel/photos${query ? `?${query}` : ""}`);
}
