import { useTranslations } from "next-intl";
import type { From } from "@/lib/data";

/** "From $1,150 per person", or "Price on request". Prices are stored in US dollars. */
export function Price({ from, onRequest, locale, large = false }: { from: From | null; onRequest: boolean; locale: string; large?: boolean }) {
  const t = useTranslations("tours");
  if (onRequest || !from) return <span className={large ? "lw-price lw-price-large" : "lw-price"}>{t("onRequest")}</span>;
  const amount = new Intl.NumberFormat(locale, { style: "currency", currency: "USD", maximumFractionDigits: 0 }).format(from.priceCents / 100);
  return (
    <span className={large ? "lw-price lw-price-large" : "lw-price"}>
      <span className="lw-price-from">{t("from")}</span> <strong>{amount}</strong> <span className="lw-price-unit">{t("perPerson")}</span>
    </span>
  );
}
