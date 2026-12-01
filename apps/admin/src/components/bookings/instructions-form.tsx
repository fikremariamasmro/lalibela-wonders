"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@lalibela/ui";
import { LOCALES } from "@/lib/catalog";
import type { Instructions } from "@/lib/bookings";
import { Field } from "../form-bits";
import { useSave } from "../catalog/bits";
import { Grid, Hint, Section, TextAreaField } from "../kit";

/** How travellers pay: shown in every quote and reminder email, in their language (docs/modules/payments/domain-model.md#instructions). */
export function InstructionsForm({ instructions: x, canEdit }: { instructions: Instructions; canEdit: boolean }) {
  const t = useTranslations("bookings");
  const save = useSave();
  const [v, setV] = useState({ bankName: x.bankName ?? "", accountName: x.accountName ?? "", accountNumber: x.accountNumber ?? "", swift: x.swift ?? "", iban: x.iban ?? "" });
  const [texts, setTexts] = useState<Record<string, string>>(Object.fromEntries(LOCALES.map((l) => [l.code, x.texts[l.code] ?? ""])));
  const field = (k: keyof typeof v) => (value: string) => setV((s) => ({ ...s, [k]: value }));
  const blank = (s: string) => (s.trim() ? s.trim() : null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    await save.run(`/api/payments/instructions/${x.site}`, {
      version: x.version, bankName: blank(v.bankName), accountName: blank(v.accountName), accountNumber: blank(v.accountNumber),
      swift: blank(v.swift.toUpperCase()), iban: blank(v.iban.replace(/\s/g, "").toUpperCase()), texts: Object.fromEntries(LOCALES.map((l) => [l.code, blank(texts[l.code] ?? "")])),
    }, "PUT");
  }

  return (
    <form className="flex flex-col gap-5" onSubmit={submit} noValidate>
      {save.feedback}
      {!canEdit ? <Hint>{t("instr.readOnly")}</Hint> : null}
      <fieldset disabled={!canEdit} className="flex flex-col gap-5" style={{ border: 0, margin: 0, padding: 0, minWidth: 0 }}>
        <Section title={t("instr.bank")} description={t("instr.bankLead")}>
          <Grid min={240}>
            <Field label={t("instr.bankName")} name="bankName" value={v.bankName} onChange={field("bankName")} maxLength={120} placeholder="Commercial Bank of Ethiopia" error={save.error("bankName")} />
            <Field label={t("instr.accountName")} name="accountName" value={v.accountName} onChange={field("accountName")} maxLength={120} placeholder="Lalibela Wonders Tours" error={save.error("accountName")} />
            <Field label={t("instr.accountNumber")} name="accountNumber" value={v.accountNumber} onChange={field("accountNumber")} maxLength={40} placeholder="1000123456789" error={save.error("accountNumber")} />
            <Field label={t("instr.swift")} name="swift" value={v.swift} onChange={field("swift")} maxLength={11} placeholder="CBETETAA" hint={t("instr.swiftHint")} error={save.error("swift")} />
            <Field label={t("instr.iban")} name="iban" value={v.iban} onChange={field("iban")} maxLength={40} placeholder="DE89 3704 0044 0532 0130 00" hint={t("instr.ibanHint")} error={save.error("iban")} />
          </Grid>
        </Section>
        <Section title={t("instr.texts")} description={t("instr.textsLead")}>
          <div className="flex flex-col gap-4">
            {LOCALES.map((l) => (
              <TextAreaField key={l.code} lang={l.code} label={t("instr.textIn", { language: l.name })} value={texts[l.code] ?? ""} rows={3} placeholder={t("instr.textPlaceholder")}
                onChange={(s) => setTexts((all) => ({ ...all, [l.code]: s }))} hint={l.code === "en" ? t("instr.textHint") : undefined} error={save.error(`texts.${l.code}`)} />
            ))}
          </div>
        </Section>
      </fieldset>
      {canEdit ? (
        <div className="sticky bottom-0 z-[4] flex items-center justify-end gap-3 rounded-xl border px-4 py-3 shadow-sm"
          style={{ background: "color-mix(in srgb, var(--card) 94%, transparent)", backdropFilter: "blur(6px)", borderColor: "var(--border)" }}>
          <span className="flex-1" style={{ fontSize: 12, color: "var(--muted-foreground)" }}>{t("instr.saveHint")}</span>
          <Button type="submit" size="md" disabled={save.busy}>{save.busy ? t("saving") : t("instr.save")}</Button>
        </div>
      ) : null}
    </form>
  );
}
