import { useTranslations } from "next-intl";
import type { From } from "@/lib/data";
import { Amount } from "./currency";

/** "From $1,150 per person", or "Price on request". Prices are stored in US dollars. */
export function Price({ from, onRequest, large = false }: { from: From | null; onRequest: boolean; locale?: string; large?: boolean }) {
  const t = useTranslations("tours");
  if (onRequest || !from) return <span className={large ? "lw-price lw-price-large" : "lw-price"}>{t("onRequest")}</span>;
  return (
    <span className={large ? "lw-price lw-price-large" : "lw-price"}>
      <span className="lw-price-from">{t("from")}</span> <strong><Amount cents={from.priceCents} /></strong> <span className="lw-price-unit">{t("perPerson")}</span>
    </span>
  );
}
