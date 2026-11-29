"use client";

import { useCallback, useState } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { Alert, Field } from "../form-bits";
import { sendJson } from "../post-json";
import { EnrollStep } from "./enroll-step";

/** Accepting an invitation: choose a password, then set up two-factor. */
export function InvitationFlow({ locale, token }: { locale: string; token: string }) {
  const t = useTranslations("auth");
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [repeat, setRepeat] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [challenge, setChallenge] = useState<string | null>(null);

  const finish = useCallback(() => { router.replace(`/${locale}`); router.refresh(); }, [locale, router]);
  const expired = useCallback(() => router.replace(`/${locale}/sign-in`), [locale, router]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (password !== repeat) { setError(t("passwordsDiffer")); return; }
    setBusy(true);
    setError("");
    const result = await sendJson<{ challenge: string }>("/api/session/accept-invitation", { token, password });
    setBusy(false);
    if (result.success && result.data) setChallenge(result.data.challenge);
    else setError(result.errors?.password?.[0] ?? result.message ?? t("linkInvalid"));
  }

  if (challenge) return <EnrollStep challenge={challenge} onDone={finish} onExpired={expired} />;
  return (
    <form className="lw-stack" onSubmit={submit} noValidate>
      <h1>{t("invitationTitle")}</h1>
      <p>{t("invitationLead")}</p>
      <Alert kind="error">{error}</Alert>
      <Field label={t("newPassword")} name="password" type="password" autoComplete="new-password" value={password} onChange={setPassword} hint={t("passwordRules")} required autoFocus />
      <Field label={t("repeatPassword")} name="repeat" type="password" autoComplete="new-password" value={repeat} onChange={setRepeat} required />
      <button className="lw-button" type="submit" disabled={busy || !password}>{busy ? t("checking") : t("continue")}</button>
    </form>
  );
}
