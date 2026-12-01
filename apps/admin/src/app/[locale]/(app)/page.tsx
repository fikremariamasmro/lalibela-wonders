import { redirect } from "next/navigation";

/** The admin opens on the Tours & Travel workspace: the one running today. */
export default async function Home({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  redirect(`/${locale}/travel`);
}
