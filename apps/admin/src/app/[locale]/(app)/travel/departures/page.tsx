import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { DepartureList } from "@/components/catalog/departure-list";
import { Alert } from "@/components/form-bits";
import { apiFetch } from "@/lib/api";
import type { Departure } from "@/lib/catalog";
import { accessToken, can, requireMe } from "@/lib/session";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations("catalog"))("list.departures") };
}

/** Every tour's upcoming departures in date order, with seats and status; changes are made on the tour. */
export default async function DeparturesPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const me = await requireMe(locale);
  if (!can(me, "catalog.view")) notFound();
  const t = await getTranslations("catalog");
  const result = await apiFetch<Departure[]>("/api/v1/catalog/departures", { token: await accessToken() });
  return (
    <div>
      <p className="mb-3" style={{ margin: "0 0 12px", fontSize: 12.5, color: "var(--muted-foreground)", lineHeight: 1.5 }}>{t("lead.departures")}</p>
      {!result.body.success ? <Alert kind="error">{result.body.message}</Alert> : null}
      <DepartureList locale={locale} items={result.body.data ?? []} />
    </div>
  );
}
