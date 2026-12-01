"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@lalibela/ui";
import { Alert, Field } from "../form-bits";
import { sendJson } from "../post-json";
import { AuthHeading, TextAction } from "./auth-bits";

const full = { width: "100%", justifyContent: "center", minHeight: 42 } as const;

/** Asking for a reset link. The answer is the same whether or not the email has an account. */
export function ForgotPasswordForm({ locale }: { locale: string }) {
  const t = useTranslations("auth");
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    await sendJson("/api/session/password-reset", { email });
    setBusy(false);
    setSent(true);
  }

  return (
    <form className="flex flex-col gap-4" onSubmit={submit} noValidate>
      <AuthHeading title={t("forgotTitle")} lead={sent ? undefined : t("forgotLead")} />
      {sent ? <Alert kind="success">{t("resetSent")}</Alert> : (
        <>
          <Field label={t("email")} name="email" type="email" inputMode="email" autoComplete="username" value={email} onChange={setEmail} placeholder={t("emailPlaceholder")} required autoFocus />
          <Button type="submit" size="md" disabled={busy || !email} style={full}>{busy ? t("checking") : t("sendLink")}</Button>
        </>
      )}
      <TextAction href={`/${locale}/sign-in`}>{t("backToSignIn")}</TextAction>
    </form>
  );
}

/** Choosing a new password from a reset link; every device is signed out afterwards. */
export function ResetPasswordForm({ locale, token }: { locale: string; token: string }) {
  const t = useTranslations("auth");
  const [password, setPassword] = useState("");
  const [repeat, setRepeat] = useState("");
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (password !== repeat) { setError(t("passwordsDiffer")); return; }
    setBusy(true);
    setError("");
    const result = await sendJson("/api/session/password-reset-complete", { token, newPassword: password });
    setBusy(false);
    if (result.success) setDone(true);
    else setError(result.errors?.newPassword?.[0] ?? result.message ?? t("linkInvalid"));
  }

  if (done) {
    return (
      <div className="flex flex-col gap-4">
        <AuthHeading title={t("resetTitle")} />
        <Alert kind="success">{t("resetDone")}</Alert>
        <TextAction href={`/${locale}/sign-in`}>{t("signIn")}</TextAction>
      </div>
    );
  }
  return (
    <form className="flex flex-col gap-4" onSubmit={submit} noValidate>
      <AuthHeading title={t("resetTitle")} />
      <Alert kind="error">{error}</Alert>
      <Field label={t("newPassword")} name="password" type="password" autoComplete="new-password" value={password} onChange={setPassword} placeholder={t("newPasswordPlaceholder")} hint={t("passwordRules")} required autoFocus />
      <Field label={t("repeatPassword")} name="repeat" type="password" autoComplete="new-password" value={repeat} onChange={setRepeat} placeholder={t("repeatPlaceholder")} required />
      <Button type="submit" size="md" disabled={busy || !password} style={full}>{busy ? t("checking") : t("savePassword")}</Button>
    </form>
  );
}
