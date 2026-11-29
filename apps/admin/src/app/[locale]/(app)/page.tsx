import { getTranslations } from "next-intl/server";
import { Alert } from "@/components/form-bits";
import { requireMe } from "@/lib/session";

export default async function Dashboard({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const me = await requireMe(locale);
  const t = await getTranslations("dashboard");
  return (
    <section className="lw-stack">
      <h1>{t("greeting", { name: me.fullName })}</h1>
      <p>{t("lead")}</p>
      {me.recoveryCodesRemaining <= 3 ? <Alert kind="info">{t("fewRecoveryCodes", { count: me.recoveryCodesRemaining })}</Alert> : null}
    </section>
  );
}
