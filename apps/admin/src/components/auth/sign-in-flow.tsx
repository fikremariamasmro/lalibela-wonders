"use client";

import { useCallback, useState } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { Alert, Field } from "../form-bits";
import { sendJson } from "../post-json";
import { EnrollStep, signInEnrollment } from "./enroll-step";

type Step =
  | { kind: "password" }
  | { kind: "two-factor"; challenge: string; method: "authenticator" | "email" }
  | { kind: "enroll"; challenge: string; methods: string[] };

interface StepAnswer { step: "two-factor" | "enroll" | "done"; challenge?: string; method?: "authenticator" | "email"; methods?: string[] }

/**
 * Email and password; then, where asked, the second factor (authenticator code, emailed code, or a recovery
 * code) or its setup. Locally, and on test for anyone who hasn't turned it on, the password alone signs in.
 */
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
  const [notice, setNotice] = useState("");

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
    const result = await sendJson<StepAnswer>("/api/session/sign-in", { email, password });
    setBusy(false);
    const data = result.data;
    if (result.success && data?.step === "done") finish();
    else if (result.success && data?.step === "two-factor") setStep({ kind: "two-factor", challenge: data.challenge!, method: data.method ?? "authenticator" });
    else if (result.success && data?.step === "enroll") setStep({ kind: "enroll", challenge: data.challenge!, methods: data.methods ?? ["authenticator"] });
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
    else setError(step.method === "email" && !useRecovery ? t("emailCodeInvalid") : t("codeInvalid"));
  }

  async function resend() {
    if (step.kind !== "two-factor") return;
    setNotice("");
    const result = await sendJson("/api/session/resend-code", { challenge: step.challenge });
    if (result.code === "session_expired") expired();
    else setNotice(result.message || t("codeResent"));
  }

  if (step.kind === "enroll") return <EnrollStep endpoints={signInEnrollment(step.challenge)} methods={step.methods} onDone={finish} onExpired={expired} />;

  if (step.kind === "two-factor") {
    return (
      <form className="lw-stack" onSubmit={submitCode} noValidate>
        <h1>{t("twoFactorTitle")}</h1>
        <p>{useRecovery ? t("recoveryPrompt") : step.method === "email" ? t("twoFactorEmailLead") : t("twoFactorLead")}</p>
        <Alert kind="info">{notice}</Alert>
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
          {useRecovery ? (step.method === "email" ? t("useEmailCode") : t("useAuthenticator")) : t("useRecovery")}
        </button>
        {step.method === "email" && !useRecovery ? <button className="lw-link" type="button" onClick={resend}>{t("sendAgain")}</button> : null}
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
