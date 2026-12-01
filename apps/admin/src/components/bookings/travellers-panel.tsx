"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Plus, Trash2 } from "lucide-react";
import { Button, Input } from "@lalibela/ui";
import type { BookingDetail } from "@/lib/bookings";
import { useSave } from "../catalog/bits";
import { Hint } from "../kit";
import { Panel } from "./booking-detail";

interface Row { key: string; name: string; nationality: string; birthDate: string; dietary: string; notes: string }

/** Who is travelling: names as in their passports, for hotels, permits and domestic flights (docs/modules/bookings/domain-model.md). */
export function TravellersPanel({ booking: b, canEdit }: { booking: BookingDetail; canEdit: boolean }) {
  const t = useTranslations("bookings");
  const save = useSave();
  const [rows, setRows] = useState<Row[]>(b.travellers.map((x) => ({
    key: x.id, name: x.name, nationality: x.nationality ?? "", birthDate: x.birthDate ?? "", dietary: x.dietary ?? "", notes: x.notes ?? "",
  })));
  const expected = b.adults + b.children;
  const set = (key: string, patch: Partial<Row>) => setRows((all) => all.map((r) => (r.key === key ? { ...r, ...patch } : r)));

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    await save.run(`/api/bookings/bookings/${b.id}/travellers`, {
      version: b.version,
      travellers: rows.filter((r) => r.name.trim()).map((r) => ({
        name: r.name, nationality: r.nationality || null, birthDate: r.birthDate || null, dietary: r.dietary || null, notes: r.notes || null,
      })),
    }, "PUT");
  }

  const cols = "minmax(0,1.4fr) 80px 140px minmax(0,1fr) minmax(0,1fr) 36px";
  return (
    <form onSubmit={submit} noValidate>
      <Panel title={t("tabs.travellers")} description={t("trav.lead", { count: expected })}
        actions={canEdit ? <Button type="submit" disabled={save.busy}>{save.busy ? t("saving") : t("trav.save")}</Button> : undefined}>
        {save.feedback}
        {rows.length === 0 && !canEdit ? <p style={{ margin: 0, fontSize: 13, color: "var(--muted-foreground)" }}>{t("trav.none")}</p> : null}
        {rows.length > 0 ? (
          <div className="flex flex-col gap-2 overflow-x-auto">
            <div className="grid gap-2" style={{ gridTemplateColumns: cols, minWidth: 720, fontSize: 11, fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.05em", color: "var(--muted-foreground)" }}>
              <span>{t("trav.name")}</span><span>{t("trav.nationality")}</span><span>{t("trav.birthDate")}</span><span>{t("trav.dietary")}</span><span>{t("trav.notes")}</span><span />
            </div>
            {rows.map((r, i) => (
              <fieldset key={r.key} disabled={!canEdit} className="grid gap-2" style={{ gridTemplateColumns: cols, minWidth: 720, border: 0, margin: 0, padding: 0 }}>
                <Input aria-label={t("trav.name")} value={r.name} maxLength={120} placeholder={t("trav.namePlaceholder")} onChange={(e) => set(r.key, { name: e.target.value })} invalid={Boolean(save.error(`travellers.${i}.name`))} />
                <Input aria-label={t("trav.nationality")} value={r.nationality} maxLength={2} placeholder="DE" onChange={(e) => set(r.key, { nationality: e.target.value.toUpperCase() })} invalid={Boolean(save.error(`travellers.${i}.nationality`))} />
                <Input aria-label={t("trav.birthDate")} type="date" value={r.birthDate} onChange={(e) => set(r.key, { birthDate: e.target.value })} invalid={Boolean(save.error(`travellers.${i}.birthDate`))} />
                <Input aria-label={t("trav.dietary")} value={r.dietary} maxLength={200} placeholder={t("trav.dietaryPlaceholder")} onChange={(e) => set(r.key, { dietary: e.target.value })} />
                <Input aria-label={t("trav.notes")} value={r.notes} maxLength={500} placeholder={t("ph.travellerNotes")} onChange={(e) => set(r.key, { notes: e.target.value })} />
                {canEdit ? (
                  <button type="button" aria-label={t("trav.remove")} className="flex size-9 items-center justify-center rounded-lg hover:bg-[var(--muted)]"
                    onClick={() => setRows((all) => all.filter((x) => x.key !== r.key))}><Trash2 className="size-4" style={{ color: "var(--muted-foreground)" }} /></button>
                ) : <span />}
              </fieldset>
            ))}
          </div>
        ) : null}
        {canEdit ? (
          <div className="flex flex-wrap items-center gap-3">
            <Button type="button" variant="ghost" icon={<Plus className="size-4" />}
              onClick={() => setRows((all) => [...all, { key: `new-${Date.now()}`, name: "", nationality: "", birthDate: "", dietary: "", notes: "" }])}>{t("trav.add")}</Button>
            {rows.length !== expected ? <Hint>{t("trav.count", { have: rows.length, expected })}</Hint> : null}
          </div>
        ) : null}
      </Panel>
    </form>
  );
}
