"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Plus, Trash2 } from "lucide-react";
import { Button, Input } from "@lalibela/ui";
import { money } from "@/lib/bookings";
import { METHODS, type Zone } from "@/lib/shop";
import { Field } from "../form-bits";
import { Check, Hint, Section, SelectField } from "../kit";
import { useSave } from "../catalog/bits";

interface RateRow { key: string; method: string; maxKg: string; price: string; daysMin: string; daysMax: string }
interface ZoneRow { key: string; id: string | null; name: string; countries: string; active: boolean; rates: RateRow[] }

let seq = 0;
const key = () => `k${++seq}`;

/** Where the shop sends and what it costs, by method and weight band (docs/modules/shop/workflows.md#set-up-the-shop-staff). */
export function ShippingForm({ zones, canEdit }: { zones: Zone[]; canEdit: boolean }) {
  const t = useTranslations("shop");
  const save = useSave();
  const [rows, setRows] = useState<ZoneRow[]>(zones.map((z) => ({
    key: key(), id: z.id, name: z.name, countries: z.countries.join(", "), active: z.active,
    rates: z.rates.map((r) => ({ key: key(), method: r.method, maxKg: (r.maxWeightGrams / 1000).toString(), price: (r.priceCents / 100).toString(), daysMin: String(r.daysMin), daysMax: String(r.daysMax) })),
  })));
  const setZone = (k: string, patch: Partial<ZoneRow>) => setRows((all) => all.map((z) => (z.key === k ? { ...z, ...patch } : z)));
  const setRate = (zk: string, rk: string, patch: Partial<RateRow>) => setRows((all) => all.map((z) => (z.key === zk ? { ...z, rates: z.rates.map((r) => (r.key === rk ? { ...r, ...patch } : r)) } : z)));

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    await save.run("/api/shop/shipping", {
      zones: rows.map((z) => ({
        id: z.id, name: z.name, active: z.active, countries: z.countries.split(/[\s,]+/).map((c) => c.trim().toUpperCase()).filter(Boolean),
        rates: z.rates.map((r) => ({ method: r.method, maxWeightGrams: Math.round((Number(r.maxKg.replace(",", ".")) || 0) * 1000), priceCents: Math.round((Number(r.price.replace(/,/g, "")) || 0) * 100), daysMin: Number(r.daysMin) || 0, daysMax: Number(r.daysMax) || 0 })),
      })),
    }, "PUT");
  }
  const cols = "140px 110px 120px 90px 90px 36px";
  return (
    <form className="flex flex-col gap-5" onSubmit={submit} noValidate>
      {save.feedback}
      <Hint>{t("shipping.lead")}</Hint>
      {rows.map((z, i) => (
        <Section key={z.key} title={z.name || t("shipping.newZone")}
          actions={canEdit && z.countries.trim() !== "*" ? <Button type="button" variant="ghost" icon={<Trash2 className="size-4" />} onClick={() => setRows((all) => all.filter((x) => x.key !== z.key))}>{t("shipping.removeZone")}</Button> : undefined}>
          <fieldset disabled={!canEdit} className="flex flex-col gap-4" style={{ border: 0, margin: 0, padding: 0, minWidth: 0 }}>
            <div className="grid gap-3" style={{ gridTemplateColumns: "minmax(0,1fr) minmax(0,2fr)" }}>
              <Field label={t("shipping.zoneName")} name={`zone-${i}`} value={z.name} onChange={(x) => setZone(z.key, { name: x })} maxLength={80} placeholder={t("shipping.zonePlaceholder")} error={save.error(`zones.${i}.name`)} />
              <Field label={t("shipping.countries")} name={`countries-${i}`} value={z.countries} onChange={(x) => setZone(z.key, { countries: x })} placeholder="DE, AT, CH, FR" hint={z.countries.trim() === "*" ? t("shipping.worldHint") : t("shipping.countriesHint")} error={save.error(`zones.${i}.countries`)} />
            </div>
            <Check label={t("shipping.active")} checked={z.active} onChange={(x) => setZone(z.key, { active: x })} />
            <div className="flex flex-col gap-2 overflow-x-auto">
              <div className="grid gap-2" style={{ gridTemplateColumns: cols, minWidth: 600, fontSize: 11, fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.05em", color: "var(--muted-foreground)" }}>
                <span>{t("shipping.method")}</span><span>{t("shipping.upTo")}</span><span>{t("shipping.price")}</span><span>{t("shipping.daysMin")}</span><span>{t("shipping.daysMax")}</span><span />
              </div>
              {z.rates.map((r, j) => (
                <div key={r.key} className="grid items-center gap-2" style={{ gridTemplateColumns: cols, minWidth: 600 }}>
                  <SelectField label="" value={r.method} onChange={(x) => setRate(z.key, r.key, { method: x })} options={METHODS.map((m) => ({ value: m, label: t(`method.${m}`) }))} />
                  <Input aria-label={t("shipping.upTo")} inputMode="decimal" value={r.maxKg} placeholder="2" onChange={(e) => setRate(z.key, r.key, { maxKg: e.target.value })} invalid={Boolean(save.error(`zones.${i}.rates.${j}.maxWeightGrams`))} />
                  <Input aria-label={t("shipping.price")} inputMode="decimal" value={r.price} placeholder="45" onChange={(e) => setRate(z.key, r.key, { price: e.target.value })} invalid={Boolean(save.error(`zones.${i}.rates.${j}.priceCents`))} />
                  <Input aria-label={t("shipping.daysMin")} inputMode="numeric" value={r.daysMin} placeholder="7" onChange={(e) => setRate(z.key, r.key, { daysMin: e.target.value })} invalid={Boolean(save.error(`zones.${i}.rates.${j}.days`))} />
                  <Input aria-label={t("shipping.daysMax")} inputMode="numeric" value={r.daysMax} placeholder="14" onChange={(e) => setRate(z.key, r.key, { daysMax: e.target.value })} invalid={Boolean(save.error(`zones.${i}.rates.${j}.days`))} />
                  {canEdit ? <button type="button" aria-label={t("shipping.removeRate")} className="flex size-8 items-center justify-center rounded-lg hover:bg-[var(--muted)]" onClick={() => setZone(z.key, { rates: z.rates.filter((x) => x.key !== r.key) })}><Trash2 className="size-4" style={{ color: "var(--muted-foreground)" }} /></button> : <span />}
                </div>
              ))}
              {save.error(`zones.${i}.rates`) ? <p role="alert" style={{ margin: 0, fontSize: 12.5, color: "var(--destructive)" }}>{save.error(`zones.${i}.rates`)}</p> : null}
              {canEdit ? <div><Button type="button" variant="ghost" icon={<Plus className="size-4" />} onClick={() => setZone(z.key, { rates: [...z.rates, { key: key(), method: "standard", maxKg: "", price: "", daysMin: "", daysMax: "" }] })}>{t("shipping.addRate")}</Button></div> : null}
              {z.rates.length > 0 ? <p style={{ margin: 0, fontSize: 12, color: "var(--muted-foreground)" }}>{t("shipping.example", { price: money(Math.round((Number(z.rates[0]!.price) || 0) * 100)), weight: z.rates[0]!.maxKg || "?" })}</p> : null}
            </div>
          </fieldset>
        </Section>
      ))}
      {canEdit ? (
        <div className="flex flex-wrap justify-between gap-2">
          <Button type="button" variant="secondary" icon={<Plus className="size-4" />} onClick={() => setRows((all) => [...all, { key: key(), id: null, name: "", countries: "", active: true, rates: [] }])}>{t("shipping.addZone")}</Button>
          <Button type="submit" size="md" disabled={save.busy}>{save.busy ? t("saving") : t("shipping.save")}</Button>
        </div>
      ) : null}
    </form>
  );
}
