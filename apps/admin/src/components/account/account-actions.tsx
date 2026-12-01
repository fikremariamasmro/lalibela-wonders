"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { ShieldCheck, ShieldOff } from "lucide-react";
import { Badge, Button } from "@lalibela/ui";
import { Alert, Field } from "../form-bits";
import { sendJson } from "../post-json";
import { EnrollStep, accountEnrollment } from "../auth/enroll-step";

export function RevokeSessionButton({ familyId }: { familyId: string }) {
  const t = useTranslations("account");
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  return (
    <Button size="xs" variant="secondary" disabled={busy}
      onClick={async () => { setBusy(true); await sendJson(`/api/account/sessions/${familyId}`, undefined, "DELETE"); toast.success(t("deviceSignedOut")); router.refresh(); }}>
      {t("signOutDevice")}
    </Button>
  );
}

export function ChangePasswordForm() {
  const t = useTranslations("account");
  const ta = useTranslations("auth");
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setErrors({});
    const result = await sendJson("/api/account/password", { currentPassword: current, newPassword: next });
    setBusy(false);
    if (result.success) { toast.success(t("passwordChanged")); setCurrent(""); setNext(""); }
    else setErrors({ currentPassword: result.errors?.currentPassword?.[0] ?? "", newPassword: result.errors?.newPassword?.[0] ?? (result.errors ? "" : result.message) });
  }

  return (
    <form className="flex flex-col gap-4" onSubmit={submit} noValidate>
      <div className="grid gap-4" style={{ gridTemplateColumns: "repeat(auto-fill, minmax(220px, 1fr))" }}>
        <Field label={t("currentPassword")} name="currentPassword" type="password" autoComplete="current-password" value={current} onChange={setCurrent}
          placeholder={t("currentPasswordPlaceholder")} error={errors.currentPassword} required />
        <Field label={ta("newPassword")} name="newPassword" type="password" autoComplete="new-password" value={next} onChange={setNext}
          placeholder={t("newPasswordPlaceholder")} hint={ta("passwordRules")} error={errors.newPassword} required />
      </div>
      <div className="flex justify-end"><Button type="submit" disabled={busy || !current || !next}>{busy ? ta("checking") : ta("savePassword")}</Button></div>
    </form>
  );
}

/** Two-factor on My account: its state, and turning it on or off where the environment allows. */
export function TwoFactorSection({ enabled, method, policy, methods }: {
  enabled: boolean; method: string | null; policy: "off" | "optional" | "required"; methods: string[];
}) {
  const t = useTranslations("account");
  const router = useRouter();
  const [mode, setMode] = useState<"view" | "enable" | "disable">("view");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function disable(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    const result = await sendJson("/api/account/two-factor/disable", { password });
    setBusy(false);
    if (result.success) { setMode("view"); setPassword(""); router.refresh(); }
    else setError(result.errors?.password?.[0] ?? result.message);
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-4">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-xl" style={{ background: enabled ? "#e7f5ec" : "var(--secondary)", color: enabled ? "#2f8f4e" : "var(--primary)" }}>
          {enabled ? <ShieldCheck className="size-5" aria-hidden /> : <ShieldOff className="size-5" aria-hidden />}
        </span>
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <span className="flex flex-wrap items-center gap-2"><strong style={{ fontSize: 14 }}>{t("twoFactorTitle")}</strong>
            <Badge label={enabled ? t("on") : t("off")} variant={enabled ? "success" : "neutral"} dot /></span>
          <span style={{ fontSize: 13, color: "var(--muted-foreground)", lineHeight: 1.5 }}>{enabled ? t(method === "email" ? "twoFactorOnEmail" : "twoFactorOnAuthenticator") : t("twoFactorOff")}</span>
        </div>
        {!enabled && mode === "view" ? <Button onClick={() => setMode("enable")}>{t("twoFactorTurnOn")}</Button> : null}
        {enabled && policy !== "required" && mode === "view" ? <Button variant="secondary" onClick={() => setMode("disable")}>{t("twoFactorTurnOff")}</Button> : null}
      </div>
      <Alert kind="info">{t(`twoFactorPolicy.${policy}`)}</Alert>
      {!enabled && mode === "enable" ? (
        <EnrollStep endpoints={accountEnrollment} methods={methods} heading={false}
          onDone={() => { setMode("view"); router.refresh(); }} onExpired={() => { setMode("view"); router.refresh(); }} />
      ) : null}
      {enabled && mode === "disable" ? (
        <form className="flex max-w-md flex-col gap-3" onSubmit={disable} noValidate>
          <Field label={t("currentPassword")} name="password" type="password" autoComplete="current-password" value={password} onChange={setPassword}
            placeholder={t("currentPasswordPlaceholder")} hint={t("confirmTurnOff")} error={error} required autoFocus />
          <div className="flex gap-2">
            <Button type="submit" variant="danger" disabled={busy || !password}>{t("twoFactorTurnOff")}</Button>
            <Button variant="ghost" onClick={() => { setMode("view"); setError(""); }}>{t("cancel")}</Button>
          </div>
        </form>
      ) : null}
    </div>
  );
}
