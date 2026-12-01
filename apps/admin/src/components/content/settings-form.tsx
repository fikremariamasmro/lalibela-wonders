"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Button, FormField, Input, Switch } from "@lalibela/ui";
import { LOCALES } from "@/lib/catalog";
import { DAYS, NETWORKS, type DayHours, type SiteSettings } from "@/lib/content";
import { Field } from "../form-bits";
import { Grid, Hint, Section } from "../kit";
import { useSave } from "../catalog/bits";

/** How a site's business is reached: one source for its pages, footer and search engines (docs/modules/content/domain-model.md#site-settings). */
export function SettingsForm({ settings, canEdit }: { settings: SiteSettings; canEdit: boolean }) {
  const t = useTranslations("content");
  const save = useSave();
  const s = settings;
  const [v, setV] = useState({
    businessName: s.businessName ?? "", legalName: s.legalName ?? "", phone: s.phone ?? "", whatsApp: s.whatsApp ?? "", email: s.email ?? "",
    street: s.street ?? "", town: s.town ?? "", region: s.region ?? "", postalCode: s.postalCode ?? "", country: s.country ?? "",
    latitude: s.latitude?.toString() ?? "", longitude: s.longitude?.toString() ?? "",
  });
  const [hours, setHours] = useState<Record<string, DayHours>>(s.openingHours);
  const [social, setSocial] = useState<Record<string, string>>(s.social);
  const [texts, setTexts] = useState(Object.fromEntries(LOCALES.map((l) => [l.code, { tagline: s.translations[l.code]?.tagline ?? "", hoursNote: s.translations[l.code]?.hoursNote ?? "" }])));
  const field = (k: keyof typeof v) => (value: string) => setV((x) => ({ ...x, [k]: value }));
  const num = (text: string) => (text.trim() === "" ? null : Number(text));

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    await save.run(`/api/content/settings/${s.site}`, {
      version: s.version, ...v, latitude: num(v.latitude), longitude: num(v.longitude), openingHours: hours, social, texts,
    }, "PUT");
  }

  return (
    <form className="flex flex-col gap-5" onSubmit={submit} noValidate>
      {save.feedback}
      {!canEdit ? <Hint>{t("settings.readOnly")}</Hint> : null}
      <fieldset disabled={!canEdit} className="flex flex-col gap-5" style={{ border: 0, margin: 0, padding: 0, minWidth: 0 }}>
        <Section title={t("settings.business")} description={t("settings.businessLead")}>
          <Grid min={240}>
            <Field label={t("settings.businessName")} name="businessName" value={v.businessName} onChange={field("businessName")} maxLength={120} placeholder="Lalibela Wonders Tours" error={save.error("businessName")} />
            <Field label={t("settings.legalName")} name="legalName" value={v.legalName} onChange={field("legalName")} maxLength={160} placeholder={t("settings.legalNamePlaceholder")} hint={t("settings.legalNameHint")} error={save.error("legalName")} />
          </Grid>
          <div className="flex flex-col gap-3">
            {LOCALES.map((l) => (
              <Field key={l.code} label={t("settings.tagline", { language: l.name })} name={`tagline-${l.code}`} value={texts[l.code]!.tagline} maxLength={160}
                onChange={(x) => setTexts((all) => ({ ...all, [l.code]: { ...all[l.code]!, tagline: x } }))} placeholder={t("settings.taglinePlaceholder")} error={save.error(`texts.${l.code}.tagline`)} />
            ))}
          </div>
        </Section>
        <Section title={t("settings.contact")} description={t("settings.contactLead")}>
          <Grid min={220}>
            <Field label={t("settings.phone")} name="phone" type="tel" inputMode="text" value={v.phone} onChange={field("phone")} placeholder="+251 92 196 3678" hint={t("settings.phoneHint")} error={save.error("phone")} />
            <Field label={t("settings.whatsApp")} name="whatsApp" type="tel" inputMode="text" value={v.whatsApp} onChange={field("whatsApp")} placeholder="+251 92 196 3678" error={save.error("whatsApp")} />
            <Field label={t("settings.email")} name="email" type="email" inputMode="email" value={v.email} onChange={field("email")} placeholder="info@lalibelawonderstours.com" error={save.error("email")} />
          </Grid>
        </Section>
        <Section title={t("settings.address")} description={t("settings.addressLead")}>
          <Grid min={200}>
            <Field label={t("settings.street")} name="street" value={v.street} onChange={field("street")} maxLength={160} placeholder={t("settings.streetPlaceholder")} error={save.error("street")} />
            <Field label={t("settings.town")} name="town" value={v.town} onChange={field("town")} maxLength={80} placeholder="Lalibela" error={save.error("town")} />
            <Field label={t("settings.region")} name="region" value={v.region} onChange={field("region")} maxLength={80} placeholder="Amhara" error={save.error("region")} />
            <Field label={t("settings.postalCode")} name="postalCode" value={v.postalCode} onChange={field("postalCode")} maxLength={20} placeholder="—" error={save.error("postalCode")} />
            <Field label={t("settings.country")} name="country" value={v.country} onChange={(x) => field("country")(x.toUpperCase())} maxLength={2} placeholder="ET" hint={t("settings.countryHint")} error={save.error("country")} />
            <Field label={t("settings.latitude")} name="latitude" inputMode="decimal" value={v.latitude} onChange={field("latitude")} placeholder="12.0317" error={save.error("latitude")} />
            <Field label={t("settings.longitude")} name="longitude" inputMode="decimal" value={v.longitude} onChange={field("longitude")} placeholder="39.0476" error={save.error("longitude")} />
          </Grid>
        </Section>
        <Section title={t("settings.hours")} description={t("settings.hoursLead")}>
          <div className="overflow-hidden rounded-xl border" style={{ borderColor: "var(--border)" }}>
            {DAYS.map((d, i) => {
              const day = hours[d];
              return (
                <div key={d} className="flex flex-wrap items-center gap-3 px-4 py-2.5" style={{ borderTop: i ? "1px solid var(--border)" : undefined }}>
                  <span style={{ width: 110, fontSize: 13, fontWeight: 600 }}>{t(`day.${d}`)}</span>
                  <Switch aria-label={t("settings.openOn", { day: t(`day.${d}`) })} checked={Boolean(day)} disabled={!canEdit}
                    onCheckedChange={(on) => setHours((h) => { const next = { ...h }; if (on) next[d] = { opens: "08:00", closes: "18:00" }; else delete next[d]; return next; })} />
                  {day ? (
                    <span className="flex items-center gap-2" style={{ fontSize: 13 }}>
                      <Input type="time" aria-label={t("settings.opens")} value={day.opens} onChange={(e) => setHours((h) => ({ ...h, [d]: { ...day, opens: e.target.value } }))} style={{ width: 120 }} />
                      <span>–</span>
                      <Input type="time" aria-label={t("settings.closes")} value={day.closes} onChange={(e) => setHours((h) => ({ ...h, [d]: { ...day, closes: e.target.value } }))} style={{ width: 120 }} />
                    </span>
                  ) : <span style={{ fontSize: 12.5, color: "var(--muted-foreground)" }}>{t("settings.closed")}</span>}
                  {save.error(`openingHours.${d}`) ? <span role="alert" style={{ fontSize: 12, color: "var(--destructive)" }}>{save.error(`openingHours.${d}`)}</span> : null}
                </div>
              );
            })}
          </div>
          <Grid min={240}>
            {LOCALES.map((l) => (
              <Field key={l.code} label={t("settings.hoursNote", { language: l.name })} name={`hoursNote-${l.code}`} value={texts[l.code]!.hoursNote} maxLength={200}
                onChange={(x) => setTexts((all) => ({ ...all, [l.code]: { ...all[l.code]!, hoursNote: x } }))} placeholder={t("settings.hoursNotePlaceholder")} />
            ))}
          </Grid>
        </Section>
        <Section title={t("settings.social")} description={t("settings.socialLead")}>
          <Grid min={260}>
            {NETWORKS.map((n) => (
              <FormField key={n} label={t(`network.${n}`)} error={save.error(`social.${n}`)}>
                <Input type="url" value={social[n] ?? ""} placeholder={`https://${n === "x" ? "x.com" : `${n}.com`}/…`}
                  onChange={(e) => setSocial((x) => ({ ...x, [n]: e.target.value }))} invalid={Boolean(save.error(`social.${n}`))} />
              </FormField>
            ))}
          </Grid>
        </Section>
      </fieldset>
      {canEdit ? (
        <div className="sticky bottom-0 z-[4] flex items-center justify-end gap-3 rounded-xl border px-4 py-3 shadow-sm"
          style={{ background: "color-mix(in srgb, var(--card) 94%, transparent)", backdropFilter: "blur(6px)", borderColor: "var(--border)" }}>
          <span className="flex-1" style={{ fontSize: 12, color: "var(--muted-foreground)" }}>{t("settings.saveHint")}</span>
          <Button type="submit" size="md" disabled={save.busy}>{save.busy ? t("saving") : t("settings.save")}</Button>
        </div>
      ) : null}
    </form>
  );
}
