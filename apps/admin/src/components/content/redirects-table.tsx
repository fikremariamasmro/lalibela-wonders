"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { ArrowRight, CornerDownRight, Pencil, Plus, Trash2 } from "lucide-react";
import { Badge, Button, DataTable, FormDrawer, FormField, FormSection, Input, Modal, Select, type Column, type TableQuery } from "@lalibela/ui";
import type { Redirect, Site } from "@/lib/content";
import { sendJson } from "../post-json";

type Row = Redirect & Record<string, unknown>;
export interface RedirectState { search: string; page: number; pageSize: number }

/** A site's redirects in the shared table, server-paged; add and change in a drawer (docs/modules/content/workflows.md#redirects). */
export function RedirectsTable({ locale, site, basePath, rows, total, state, canManage }: {
  locale: string; site: Site; basePath: string; rows: Redirect[]; total: number; state: RedirectState; canManage: boolean;
}) {
  const t = useTranslations("content");
  const router = useRouter();
  const latest = useRef(state);
  useEffect(() => { latest.current = state; }, [state]);
  const [editing, setEditing] = useState<Redirect | "new" | null>(null);
  const [removing, setRemoving] = useState<Redirect | null>(null);

  const go = (next: Partial<RedirectState>) => {
    const s = { ...latest.current, ...next };
    latest.current = s;
    const q = new URLSearchParams({ tab: "redirects" });
    if (s.search) q.set("search", s.search);
    if (s.page > 1) q.set("page", String(s.page));
    if (s.pageSize !== 25) q.set("pageSize", String(s.pageSize));
    router.push(`/${locale}${basePath}?${q}`, { scroll: false });
  };

  async function remove(r: Redirect) {
    const result = await sendJson(`/api/content/redirects/${r.id}`, undefined, "DELETE");
    setRemoving(null);
    if (result.success) { toast.success(result.message); router.refresh(); } else toast.error(result.message);
  }

  const columns: Column<Row>[] = [
    { key: "from", header: t("redirects.from"), render: (r) => <code className="mono" style={{ fontSize: 12.5 }}>{r.from}</code> },
    { key: "to", header: t("redirects.to"), render: (r) => <span className="flex min-w-0 items-center gap-1.5"><ArrowRight className="size-3.5 shrink-0" aria-hidden style={{ color: "var(--muted-foreground)" }} /><code className="mono truncate" style={{ fontSize: 12.5 }} title={r.to}>{r.to}</code></span> },
    { key: "statusCode", header: t("redirects.kind"), width: "150px", render: (r) => <Badge label={r.statusCode === 301 ? t("redirects.permanent") : t("redirects.temporary")} variant={r.statusCode === 301 ? "neutral" : "warning"} /> },
    { key: "source", header: t("redirects.source"), width: "120px", render: (r) => <span style={{ fontSize: 12.5, color: "var(--muted-foreground)" }}>{t(`redirects.sources.${r.source}`)}</span> },
    { key: "note", header: t("redirects.note"), render: (r) => <span className="block max-w-64 truncate" style={{ fontSize: 12.5, color: "var(--muted-foreground)" }}>{r.note ?? "—"}</span> },
  ];
  const query: TableQuery = { search: state.search, filters: {}, sortKey: null, sortDir: "asc" };

  return (
    <>
      <DataTable<Row>
        columns={columns}
        data={rows as Row[]}
        storageKey={`content-redirects-${site}`}
        searchPlaceholder={t("redirects.search")}
        emptyMessage={t("redirects.empty")}
        query={query}
        onQueryChange={(q) => go({ search: q.search.trim(), page: 1 })}
        server={{ total, page: state.page, pageSize: state.pageSize, onPage: (page) => go({ page }), onPageSize: (pageSize) => go({ pageSize, page: 1 }) }}
        onRowClick={canManage ? (r) => setEditing(r) : undefined}
        rowActions={canManage ? [
          { label: t("redirects.edit"), icon: <Pencil className="size-4" />, onClick: (r) => setEditing(r) },
          { label: t("redirects.remove"), icon: <Trash2 className="size-4" />, variant: "danger", onClick: (r) => setRemoving(r) },
        ] : undefined}
        toolbar={canManage ? <Button icon={<Plus className="size-4" />} onClick={() => setEditing("new")}>{t("redirects.add")}</Button> : undefined}
      />
      {editing ? <RedirectDrawer site={site} redirect={editing === "new" ? null : editing} onClose={() => setEditing(null)} /> : null}
      <Modal open={removing !== null} onClose={() => setRemoving(null)} title={t("redirects.removeTitle")}>
        <p style={{ margin: "0 0 16px", fontSize: 13, lineHeight: 1.5 }}>{t("redirects.removeText", { from: removing?.from ?? "" })}</p>
        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={() => setRemoving(null)}>{t("cancel")}</Button>
          <Button variant="danger" onClick={() => removing && void remove(removing)}>{t("redirects.remove")}</Button>
        </div>
      </Modal>
    </>
  );
}

function RedirectDrawer({ site, redirect, onClose }: { site: Site; redirect: Redirect | null; onClose: () => void }) {
  const t = useTranslations("content");
  const router = useRouter();
  const [from, setFrom] = useState(redirect?.from ?? "");
  const [to, setTo] = useState(redirect?.to ?? "");
  const [statusCode, setStatusCode] = useState(String(redirect?.statusCode ?? 301));
  const [note, setNote] = useState(redirect?.note ?? "");
  const [errors, setErrors] = useState<Record<string, string[]>>({});
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    const body = { site, from, to, statusCode: Number(statusCode), note: note || null, version: redirect?.version };
    const result = redirect ? await sendJson(`/api/content/redirects/${redirect.id}`, body, "PUT") : await sendJson("/api/content/redirects", body);
    setBusy(false);
    if (result.success) { toast.success(result.message); onClose(); router.refresh(); }
    else setErrors(result.errors ?? { to: [result.message] });
  }

  return (
    <FormDrawer onClose={onClose} title={redirect ? t("redirects.editTitle") : t("redirects.addTitle")} subtitle={t("redirects.lead")} icon={<CornerDownRight className="size-4" />}
      onSubmit={submit} submitLabel={busy ? t("saving") : t("save")} cancelLabel={t("cancel")} pending={busy} submitDisabled={!from.trim() || !to.trim()}>
      <FormSection title={t("redirects.addresses")}>
        <FormField label={t("redirects.from")} htmlFor="redirect-from" error={errors.from?.[0]} hint={redirect ? t("redirects.fromFixed") : t("redirects.fromHint")}>
          <Input id="redirect-from" value={from} disabled={Boolean(redirect)} maxLength={300} placeholder="/tours/simien-trek" autoFocus={!redirect} onChange={(e) => setFrom(e.target.value)} invalid={Boolean(errors.from)} />
        </FormField>
        <FormField label={t("redirects.to")} htmlFor="redirect-to" error={errors.to?.[0]} hint={t("redirects.toHint")}>
          <Input id="redirect-to" value={to} maxLength={500} placeholder="/en/tours/simien-mountains-trek" autoFocus={Boolean(redirect)} onChange={(e) => setTo(e.target.value)} invalid={Boolean(errors.to)} />
        </FormField>
      </FormSection>
      <FormSection title={t("redirects.details")}>
        <FormField label={t("redirects.kind")} htmlFor="redirect-kind" error={errors.statusCode?.[0]} hint={t("redirects.kindHint")}>
          <Select id="redirect-kind" value={statusCode} onChange={(e) => setStatusCode(e.target.value)}>
            <option value="301">{t("redirects.permanent")}</option>
            <option value="302">{t("redirects.temporary")}</option>
          </Select>
        </FormField>
        <FormField label={t("redirects.note")} htmlFor="redirect-note" error={errors.note?.[0]}>
          <Input id="redirect-note" value={note} maxLength={200} placeholder={t("redirects.notePlaceholder")} onChange={(e) => setNote(e.target.value)} />
        </FormField>
      </FormSection>
    </FormDrawer>
  );
}
