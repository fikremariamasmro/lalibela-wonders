"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Alert, Field } from "../form-bits";
import { sendJson, type Envelope } from "../post-json";

interface Setup { method: "authenticator" | "email"; secret: string | null; enrollment: string; qr: string | null }

export interface EnrollEndpoints {
  start: (method: string) => Promise<Envelope<Setup>>;
  confirm: (enrollment: string, code: string) => Promise<Envelope<{ recoveryCodes: string[] }>>;
}

/** Endpoints for setup during sign-in (after the password, or an accepted invitation). */
export const signInEnrollment = (challenge: string): EnrollEndpoints => ({
  start: (method) => sendJson<Setup>("/api/session/enroll", { challenge, method }),
  confirm: (enrollment, code) => sendJson("/api/session/enroll-confirm", { enrollment, code }),
});

/** Endpoints for turning two-factor on from My account. */
export const accountEnrollment: EnrollEndpoints = {
  start: (method) => sendJson<Setup>("/api/account/two-factor", { method }),
  confirm: (enrollment, code) => sendJson("/api/account/two-factor/confirm", { enrollment, code }),
};

/**
 * Two-factor setup: choose a method where there is a choice (authenticator app, or a code by email), confirm
 * with the first code, and save the recovery codes.
 */
export function EnrollStep({ endpoints, methods, onDone, onExpired, heading = true }: {
  endpoints: EnrollEndpoints; methods: string[]; onDone: () => void; onExpired: () => void; heading?: boolean;
}) {
  const t = useTranslations("auth");
  const [setup, setSetup] = useState<Setup | null>(null);
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [recoveryCodes, setRecoveryCodes] = useState<string[] | null>(null);
  const [saved, setSaved] = useState(false);
  const choices = methods.length > 0 ? methods : ["authenticator"];

  async function start(method: string) {
    setBusy(true);
    setError("");
    const result = await endpoints.start(method);
    setBusy(false);
    if (result.success && result.data) { setSetup(result.data); setCode(""); }
    else if (result.code === "session_expired") onExpired();
    else setError(result.message || t("network"));
  }

  async function confirm(e: React.FormEvent) {
    e.preventDefault();
    if (!setup) return;
    setBusy(true);
    setError("");
    const result = await endpoints.confirm(setup.enrollment, code);
    setBusy(false);
    if (result.success && result.data) setRecoveryCodes(result.data.recoveryCodes);
    else if (result.code === "session_expired") onExpired();
    else setError(result.message || t("codeInvalid"));
  }

  if (recoveryCodes) {
    return (
      <div className="lw-stack">
        {heading ? <h1>{t("recoveryTitle")}</h1> : <h3>{t("recoveryTitle")}</h3>}
        <p>{t("recoveryLead")}</p>
        <ul className="lw-codes" aria-label={t("recoveryTitle")}>{recoveryCodes.map((c) => <li key={c}><code>{c}</code></li>)}</ul>
        <label className="lw-check"><input type="checkbox" checked={saved} onChange={(e) => setSaved(e.target.checked)} /> {t("recoverySaved")}</label>
        <button className="lw-button" type="button" disabled={!saved} onClick={onDone}>{t("continue")}</button>
      </div>
    );
  }

  if (!setup) {
    return (
      <div className="lw-stack">
        {heading ? <h1>{t("enrollTitle")}</h1> : null}
        <p>{choices.length > 1 ? t("chooseMethod") : t("enrollLead")}</p>
        <Alert kind="error">{error}</Alert>
        {choices.map((m) => (
          <button key={m} type="button" className={`lw-button ${m === "authenticator" ? "" : "lw-button-quiet"}`} disabled={busy} onClick={() => start(m)}>
            {m === "email" ? t("methodEmail") : t("methodAuthenticator")}
          </button>
        ))}
        {choices.includes("authenticator") ? <Alert kind="info">{t("enrollApps")}</Alert> : null}
      </div>
    );
  }

  return (
    <form className="lw-stack" onSubmit={confirm} noValidate>
      {heading ? <h1>{t("enrollTitle")}</h1> : null}
      {setup.method === "email" ? (
        <p>{t("enrollEmailLead")}</p>
      ) : (
        <>
          <p>{t("enrollLead")}</p>
          {/* eslint-disable-next-line @next/next/no-img-element -- a data URL drawn on our server; nothing for next/image to optimise */}
          {setup.qr ? <img className="lw-qr" src={setup.qr} alt={t("qrAlt")} width={240} height={240} /> : null}
          {setup.secret ? <p className="lw-hint">{t("enrollKey")} <code className="lw-secret">{setup.secret.match(/.{1,4}/g)?.join(" ")}</code></p> : null}
        </>
      )}
      <Field label={t("code")} name="code" value={code} onChange={setCode} inputMode="numeric" autoComplete="one-time-code" error={error} required autoFocus />
      <button className="lw-button" type="submit" disabled={busy || code.length < 6}>{busy ? t("checking") : t("enrollConfirm")}</button>
      {setup.method === "email" ? (
        <button className="lw-link" type="button" disabled={busy} onClick={() => start("email")}>{t("sendAgain")}</button>
      ) : null}
      {choices.length > 1 ? (
        <button className="lw-link" type="button" disabled={busy} onClick={() => { setSetup(null); setError(""); }}>{t("otherMethod")}</button>
      ) : null}
    </form>
  );
}
