"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Alert, Field } from "../form-bits";
import { sendJson } from "../post-json";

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
    <form className="lw-stack" onSubmit={submit} noValidate>
      <h1>{t("forgotTitle")}</h1>
      {sent ? <Alert kind="success">{t("resetSent")}</Alert> : <p>{t("forgotLead")}</p>}
      {!sent ? (
        <>
          <Field label={t("email")} name="email" type="email" inputMode="email" autoComplete="username" value={email} onChange={setEmail} required autoFocus />
          <button className="lw-button" type="submit" disabled={busy || !email}>{busy ? t("checking") : t("sendLink")}</button>
        </>
      ) : null}
      <a className="lw-link" href={`/${locale}/sign-in`}>{t("backToSignIn")}</a>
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
      <div className="lw-stack">
        <h1>{t("resetTitle")}</h1>
        <Alert kind="success">{t("resetDone")}</Alert>
        <a className="lw-button" href={`/${locale}/sign-in`}>{t("signIn")}</a>
      </div>
    );
  }
  return (
    <form className="lw-stack" onSubmit={submit} noValidate>
      <h1>{t("resetTitle")}</h1>
      <Alert kind="error">{error}</Alert>
      <Field label={t("newPassword")} name="password" type="password" autoComplete="new-password" value={password} onChange={setPassword} hint={t("passwordRules")} required autoFocus />
      <Field label={t("repeatPassword")} name="repeat" type="password" autoComplete="new-password" value={repeat} onChange={setRepeat} required />
      <button className="lw-button" type="submit" disabled={busy || !password}>{busy ? t("checking") : t("savePassword")}</button>
    </form>
  );
}
