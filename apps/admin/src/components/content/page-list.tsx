"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { BookOpen, FileText, HelpCircle, Plus, Scale } from "lucide-react";
import { Badge, Button, ChoiceCards, DataTable, FormDrawer, FormField, FormSection, Input, Select, StatusBadge, type Column } from "@lalibela/ui";
import { LOCALES } from "@/lib/catalog";
import { PAGE_KEYS, type PageKind, type PageSummary, type Site } from "@/lib/content";
import { sendJson } from "../post-json";

type Row = PageSummary & Record<string, unknown>;
const LOCALE_TONE = { reviewed: "success", draft: "warning", missing: "neutral" } as const;
const KIND_ICON = { standard: FileText, faq: HelpCircle, legal: Scale, guide: BookOpen } as const;

/** A site's pages in the shared table, and a drawer for a new one (docs/modules/content/workflows.md#write-a-page). */
export function PageList({ locale, site, items, canCreate, takenKeys }: { locale: string; site: Site; items: PageSummary[]; canCreate: boolean; takenKeys: string[] }) {
  const t = useTranslations("content");
  const router = useRouter();
  const [creating, setCreating] = useState(false);
  const kinds: PageKind[] = site === "travel" ? ["standard", "guide", "faq", "legal"] : ["standard", "faq", "legal"];
  const columns: Column<Row>[] = [
    {
      key: "title", header: t("page"), sortable: true,
      render: (r) => {
        const Icon = KIND_ICON[r.kind];
        return (
          <span className="flex min-w-0 items-center gap-3">
            <span className="flex size-9 shrink-0 items-center justify-center rounded-lg" style={{ background: "var(--secondary)", color: "var(--primary)" }}><Icon className="size-4" aria-hidden /></span>
            <span className="flex min-w-0 flex-col">
              <span className="truncate" style={{ fontWeight: 600 }}>{r.title ?? t("untitled")}</span>
              <span className="truncate" style={{ fontSize: 11.5, color: "var(--muted-foreground)", fontFamily: "var(--font-mono)" }}>/{"{lang}"}/{r.slug ?? "…"}</span>
            </span>
          </span>
        );
      },
    },
    {
      key: "kind", header: t("kindLabel"), width: "150px", filterOptions: kinds.map((k) => ({ value: k, label: t(`kind.${k}`) })),
      render: (r) => <span className="flex flex-wrap items-center gap-1.5"><span style={{ fontSize: 13 }}>{t(`kind.${r.kind}`)}</span>{r.key ? <Badge label={t(`key.${r.key}`)} variant="info" /> : null}</span>,
    },
    {
      key: "status", header: t("statusLabel"), width: "130px",
      filterOptions: (["draft", "published"] as const).map((s) => ({ value: s, label: t(`status.${s}`) })),
      render: (r) => <StatusBadge status={r.status} label={t(`status.${r.status}`)} />,
    },
    {
      key: "locales", header: t("languages"), width: "150px",
      render: (r) => <span className="flex gap-1">{LOCALES.map((l) => <span key={l.code} title={`${l.name}: ${t(`locale.${r.locales[l.code] ?? "missing"}`)}`}><Badge label={l.code.toUpperCase()} variant={LOCALE_TONE[(r.locales[l.code] ?? "missing") as keyof typeof LOCALE_TONE]} /></span>)}</span>,
    },
    { key: "placement", header: t("placementLabel"), width: "120px", render: (r) => <span style={{ fontSize: 12.5, color: "var(--muted-foreground)" }}>{t(`placement.${r.placement}`)}</span> },
    {
      key: "updatedAtUtc", header: t("updated"), sortable: true, width: "120px",
      render: (r) => <time dateTime={r.updatedAtUtc} style={{ fontSize: 12, color: "var(--muted-foreground)" }}>{new Date(r.updatedAtUtc).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}</time>,
    },
  ];
  return (
    <>
      <DataTable<Row>
        columns={columns}
        data={items as Row[]}
        storageKey={`content-pages-${site}`}
        searchPlaceholder={t("searchPlaceholder")}
        emptyMessage={t("empty")}
        pageSize={20}
        onRowClick={(r) => router.push(`/${locale}/${site}/pages/${r.id}`)}
        rowAccent={(r) => (r.status === "published" ? "#2f8f4e" : undefined)}
        toolbar={canCreate ? <Button icon={<Plus className="size-4" />} onClick={() => setCreating(true)}>{t("new.button")}</Button> : undefined}
      />
      {creating ? <NewPageDrawer locale={locale} site={site} kinds={kinds} takenKeys={takenKeys} onClose={() => setCreating(false)} /> : null}
    </>
  );
}

function NewPageDrawer({ locale, site, kinds, takenKeys, onClose }: { locale: string; site: Site; kinds: PageKind[]; takenKeys: string[]; onClose: () => void }) {
  const t = useTranslations("content");
  const router = useRouter();
  const [kind, setKind] = useState<PageKind>("standard");
  const [title, setTitle] = useState("");
  const [key, setKey] = useState("");
  const [errors, setErrors] = useState<Record<string, string[]>>({});
  const [busy, setBusy] = useState(false);
  const free = PAGE_KEYS.filter((k) => !takenKeys.includes(k));

  async function create(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    const result = await sendJson<{ id: string }>("/api/content/pages", { site, kind, title, key: key || null });
    setBusy(false);
    if (result.success && result.data) router.push(`/${locale}/${site}/pages/${result.data.id}`);
    else setErrors(result.errors ?? { title: [result.message] });
  }

  return (
    <FormDrawer onClose={onClose} title={t("new.title")} subtitle={t("new.lead")} icon={<Plus className="size-4" />}
      onSubmit={create} submitLabel={busy ? t("saving") : t("new.create")} cancelLabel={t("cancel")} pending={busy} submitDisabled={!title.trim()}>
      <FormSection title={t("kindLabel")}>
        <ChoiceCards<PageKind> name="kind" legend={t("kindLabel")} value={kind} onChange={(k) => { setKind(k); if (k === "guide") setKey(""); }}
          options={kinds.map((k) => ({ value: k, label: t(`kind.${k}`), hint: t(`kindHint.${k}`) }))} />
      </FormSection>
      <FormSection title={t("new.details")}>
        <FormField label={t("new.titleLabel")} htmlFor="new-page-title" error={errors.title?.[0]} hint={kind === "guide" ? t("new.guideTitleHint") : t("new.titleHint")}>
          <Input id="new-page-title" value={title} maxLength={120} autoFocus placeholder={t(`new.placeholder.${kind}`)} onChange={(e) => setTitle(e.target.value)} invalid={Boolean(errors.title)} />
        </FormField>
        {kind !== "guide" && free.length > 0 ? (
          <FormField label={t("new.keyLabel")} htmlFor="new-page-key" error={errors.key?.[0]} hint={t("new.keyHint")}>
            <Select id="new-page-key" value={key} onChange={(e) => setKey(e.target.value)}>
              <option value="">{t("new.noKey")}</option>
              {free.map((k) => <option key={k} value={k}>{t(`key.${k}`)}</option>)}
            </Select>
          </FormField>
        ) : null}
      </FormSection>
    </FormDrawer>
  );
}
