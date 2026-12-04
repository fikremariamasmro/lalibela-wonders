"use client";

import { useMemo } from "react";
import { useTranslations } from "next-intl";
import { SearchSelect } from "@lalibela/ui";

/** Where most customers live first, then every other country, named in the visitor's language. */
const COMMON = ["DE", "FR", "US", "GB", "CH", "AT", "NL", "BE", "IT", "ES", "CA", "AU"];
const ALL = "AD AE AF AG AL AM AO AR AT AU AZ BA BB BD BE BF BG BH BI BJ BN BO BR BS BT BW BY BZ CA CD CF CG CH CI CL CM CN CO CR CU CV CY CZ DE DJ DK DM DO DZ EC EE EG ER ES ET FI FJ FR GA GB GD GE GH GM GN GQ GR GT GW GY HN HR HT HU ID IE IL IN IQ IR IS IT JM JO JP KE KG KH KM KN KR KW KZ LA LB LC LI LK LR LS LT LU LV LY MA MC MD ME MG MK ML MM MN MR MT MU MV MW MX MY MZ NA NE NG NI NL NO NP NZ OM PA PE PG PH PK PL PT PY QA RO RS RU RW SA SB SC SD SE SG SI SK SL SM SN SO SR SS ST SV SY SZ TD TG TH TJ TL TM TN TO TR TT TW TZ UA UG US UY UZ VA VC VE VN VU WS YE ZA ZM ZW".split(" ");
const flag = (c: string) => String.fromCodePoint(...[...c].map((x) => 0x1f1e6 + x.charCodeAt(0) - 65));

/** The country to send to: searchable in the visitor's language, the usual ones first; `only` limits it to where the shop ships. */
export function CountrySelect({ id, locale, value, onChange, invalid, only }: {
  id?: string; locale: string; value: string; onChange: (code: string) => void; invalid?: boolean; only?: string[] | null;
}) {
  const t = useTranslations("checkout");
  const options = useMemo(() => {
    const names = new Intl.DisplayNames([locale], { type: "region" });
    const named = (code: string, group: string) => ({ value: code, label: `${flag(code)}  ${names.of(code) ?? code}`, group });
    const allowed = (c: string) => !only || only.includes("*") || only.includes(c);
    return [
      ...COMMON.filter(allowed).map((c) => named(c, t("commonCountries"))),
      ...ALL.filter((c) => !COMMON.includes(c) && allowed(c)).map((c) => named(c, t("allCountries"))).sort((a, b) => a.label.slice(4).localeCompare(b.label.slice(4), locale)),
    ];
  }, [locale, t, only]);
  return (
    <SearchSelect id={id} name="address.country" size="public" value={value} onChange={onChange} options={options} invalid={invalid} clearable
      placeholder={t("choose")} searchPlaceholder={t("searchCountry")} emptyText={t("noCountry")} clearLabel={t("clearChoice")} searchable />
  );
}
