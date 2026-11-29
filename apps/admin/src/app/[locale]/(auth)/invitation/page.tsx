import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { InvitationFlow } from "@/components/auth/invitation-flow";
import { Alert } from "@/components/form-bits";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations("auth"))("invitationTitle"), referrer: "no-referrer" };
}

export default async function InvitationPage({ params, searchParams }: { params: Promise<{ locale: string }>; searchParams: Promise<{ token?: string }> }) {
  const { locale } = await params;
  const { token } = await searchParams;
  const t = await getTranslations("auth");
  if (!token) return <Alert kind="error">{t("linkInvalid")}</Alert>;
  return <InvitationFlow locale={locale} token={token} />;
}
