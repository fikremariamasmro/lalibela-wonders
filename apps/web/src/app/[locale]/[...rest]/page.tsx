import { notFound, permanentRedirect, redirect } from "next/navigation";
import { resolveRedirect } from "@/lib/data";

/** Any other address in a language: an old one that moved (a redirect), or not found. */
export default async function Rest({ params }: { params: Promise<{ locale: string; rest: string[] }> }) {
  const { locale, rest } = await params;
  const moved = await resolveRedirect(`/${locale}/${rest.join("/")}`);
  if (moved.data) (moved.data.statusCode === 302 ? redirect : permanentRedirect)(moved.data.to);
  notFound();
}
