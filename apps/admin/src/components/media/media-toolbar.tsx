"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { Search, X } from "lucide-react";
import { Button, Input, Select } from "@lalibela/ui";

/** Search, tag, status and two toggles in one row, like BranaPay's table toolbar; each change applies at once. */
export function MediaToolbar({ locale, filters, tags }: { locale: string; filters: Record<string, string>; tags: { tag: string; count: number }[] }) {
  const t = useTranslations("media");
  const router = useRouter();
  const [search, setSearch] = useState(filters.search ?? "");
  const go = (next: Record<string, string | undefined>) => {
    const merged = Object.fromEntries(Object.entries({ ...filters, ...next }).filter(([, v]) => v)) as Record<string, string>;
    const q = new URLSearchParams(merged).toString();
    router.push(`/${locale}/media${q ? `?${q}` : ""}`);
  };
  const submit = (e: FormEvent) => { e.preventDefault(); go({ search: search.trim() || undefined }); };
  const toggle = (key: "needsAlt" | "archived", label: string) => {
    const on = filters[key] === "true";
    return (
      <button type="button" aria-pressed={on} onClick={() => go({ [key]: on ? undefined : "true" })}
        className="inline-flex h-9 items-center gap-1.5 rounded-lg border px-3 transition-colors"
        style={{ fontSize: 13, fontWeight: 500, cursor: "pointer", borderColor: on ? "var(--primary)" : "var(--border)", background: on ? "var(--secondary)" : "var(--card)", color: on ? "var(--primary)" : "var(--foreground)" }}>
        {label}
      </button>
    );
  };
  const any = Object.keys(filters).length > 0;
  return (
    <div role="search" aria-label={t("filters")} className="flex flex-wrap items-center gap-2 rounded-2xl border p-3" style={{ background: "var(--card)", borderColor: "var(--border)" }}>
      <form onSubmit={submit} className="relative min-w-56 flex-1">
        <Search aria-hidden className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2" style={{ color: "var(--muted-foreground)" }} />
        <Input type="search" aria-label={t("search")} placeholder={t("searchPlaceholder")} value={search} maxLength={100} onChange={(e) => setSearch(e.target.value)} style={{ paddingLeft: 34 }} />
      </form>
      <Select aria-label={t("tag")} value={filters.tag ?? ""} onChange={(e) => go({ tag: e.target.value || undefined })} style={{ width: "auto", minWidth: 150 }}>
        <option value="">{t("anyTag")}</option>
        {tags.map((x) => <option key={x.tag} value={x.tag}>{`${x.tag} (${x.count})`}</option>)}
      </Select>
      <Select aria-label={t("statusLabel")} value={filters.status ?? ""} onChange={(e) => go({ status: e.target.value || undefined })} style={{ width: "auto", minWidth: 140 }}>
        <option value="">{t("anyStatus")}</option>
        {["processing", "ready", "failed"].map((s) => <option key={s} value={s}>{t(`state.${s}`)}</option>)}
      </Select>
      {toggle("needsAlt", t("needsAlt"))}
      {toggle("archived", t("archivedOnly"))}
      {any ? <Button variant="ghost" icon={<X className="size-4" />} onClick={() => { setSearch(""); router.push(`/${locale}/media`); }}>{t("clear")}</Button> : null}
    </div>
  );
}
