import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { RecordList } from "@/components/catalog/record-list";
import { Alert } from "@/components/form-bits";
import { apiFetch } from "@/lib/api";
import { isRecordPlural, singular, type RecordSummary } from "@/lib/catalog";
import { accessToken, can, requireMe } from "@/lib/session";

export async function generateMetadata({ params }: { params: Promise<{ type: string }> }): Promise<Metadata> {
  const { type } = await params;
  return { title: isRecordPlural(type) ? (await getTranslations("catalog"))(`list.${type}`) : undefined };
}

/** Tours, destinations or festivals: every record (archived ones too, filtered out by status), languages at a glance. */
export default async function CatalogListPage({ params }: { params: Promise<{ locale: string; type: string }> }) {
  const { locale, type } = await params;
  if (!isRecordPlural(type)) notFound();
  const me = await requireMe(locale);
  if (!can(me, "catalog.view")) notFound();
  const t = await getTranslations("catalog");
  const token = await accessToken();
  const [current, archived] = await Promise.all([
    apiFetch<RecordSummary[]>(`/api/v1/catalog/${type}`, { token }),
    apiFetch<RecordSummary[]>(`/api/v1/catalog/${type}?status=archived`, { token }),
  ]);
  const items = [...(current.body.data ?? []), ...(archived.body.data ?? [])];
  return (
    <div>
      <p className="mb-3" style={{ margin: "0 0 12px", fontSize: 12.5, color: "var(--muted-foreground)", lineHeight: 1.5 }}>{t(`lead.${type}`)}</p>
      {!current.body.success ? <Alert kind="error">{current.body.message}</Alert> : null}
      <RecordList type={singular(type)} locale={locale} items={items} canCreate={can(me, "catalog.edit")} />
    </div>
  );
}
