import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { SignInFlow } from "@/components/auth/sign-in-flow";
import { accessToken } from "@/lib/session";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations("auth"))("signInTitle") };
}

/** Only same-app paths are followed after sign-in, never another site. */
const safeNext = (locale: string, next: string | undefined) => (next && /^\/[a-z]{2}(\/[\w\-/]*)?$/.test(next) ? next : `/${locale}`);

export default async function SignInPage({ params, searchParams }: { params: Promise<{ locale: string }>; searchParams: Promise<{ next?: string }> }) {
  const { locale } = await params;
  const { next } = await searchParams;
  if (await accessToken()) redirect(safeNext(locale, next));
  return <SignInFlow locale={locale} next={safeNext(locale, next)} />;
}
