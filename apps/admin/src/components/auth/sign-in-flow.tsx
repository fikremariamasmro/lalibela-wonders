"use client";

import { useCallback, useState } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { Alert, Field } from "../form-bits";
import { sendJson } from "../post-json";
import { EnrollStep } from "./enroll-step";

type Step = { kind: "password" } | { kind: "two-factor"; challenge: string } | { kind: "enroll"; challenge: string };

/** Email and password, then the authenticator code (or a recovery code), or two-factor setup on the first sign-in. */
export function SignInFlow({ locale, next }: { locale: string; next: string }) {
  const t = useTranslations("auth");
  const router = useRouter();
  const [step, setStep] = useState<Step>({ kind: "password" });
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [useRecovery, setUseRecovery] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const finish = useCallback(() => {
    router.replace(next);
    router.refresh();
  }, [next, router]);
  const expired = useCallback(() => {
    setStep({ kind: "password" });
    setPassword("");
    setError(t("expired"));
  }, [t]);

  async function submitPassword(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    const result = await sendJson<{ step: "two-factor" | "enroll"; challenge: string }>("/api/session/sign-in", { email, password });
    setBusy(false);
    if (result.success && result.data) setStep({ kind: result.data.step, challenge: result.data.challenge });
    else setError(result.code === "rate_limited" ? t("tooMany") : result.code === "network" ? t("network") : t("invalidCredentials"));
  }

  async function submitCode(e: React.FormEvent) {
    e.preventDefault();
    if (step.kind !== "two-factor") return;
    setBusy(true);
    setError("");
    const result = await sendJson("/api/session/two-factor", useRecovery ? { challenge: step.challenge, recoveryCode: code } : { challenge: step.challenge, code });
    setBusy(false);
    if (result.success) finish();
    else if (result.code === "session_expired") expired();
    else setError(t("codeInvalid"));
  }

  if (step.kind === "enroll") return <EnrollStep challenge={step.challenge} onDone={finish} onExpired={expired} />;

  if (step.kind === "two-factor") {
    return (
      <form className="lw-stack" onSubmit={submitCode} noValidate>
        <h1>{t("twoFactorTitle")}</h1>
        <p>{useRecovery ? t("recoveryPrompt") : t("twoFactorLead")}</p>
        <Field
          label={useRecovery ? t("recoveryCode") : t("code")}
          name="code"
          value={code}
          onChange={setCode}
          inputMode={useRecovery ? "text" : "numeric"}
          autoComplete="one-time-code"
          error={error}
          required
          autoFocus
        />
        <button className="lw-button" type="submit" disabled={busy || code.length < 6}>{busy ? t("checking") : t("verify")}</button>
        <button className="lw-link" type="button" onClick={() => { setUseRecovery(!useRecovery); setCode(""); setError(""); }}>
          {useRecovery ? t("useAuthenticator") : t("useRecovery")}
        </button>
      </form>
    );
  }

  return (
    <form className="lw-stack" onSubmit={submitPassword} noValidate>
      <h1>{t("signInTitle")}</h1>
      <Alert kind="error">{error}</Alert>
      <Field label={t("email")} name="email" type="email" inputMode="email" autoComplete="username" value={email} onChange={setEmail} required autoFocus />
      <Field label={t("password")} name="password" type="password" autoComplete="current-password" value={password} onChange={setPassword} required />
      <button className="lw-button" type="submit" disabled={busy || !email || !password}>{busy ? t("checking") : t("signIn")}</button>
      <a className="lw-link" href={`/${locale}/forgot-password`}>{t("forgot")}</a>
    </form>
  );
}
