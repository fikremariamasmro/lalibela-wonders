"use client";

import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { Alert, Field } from "../form-bits";
import { sendJson } from "../post-json";

interface Enrollment { secret: string; otpAuthUri: string; enrollment: string; qr: string }

/** Two-factor setup: scan the QR code (or type the key), confirm with the first code, save the recovery codes. */
export function EnrollStep({ challenge, onDone, onExpired }: { challenge: string; onDone: () => void; onExpired: () => void }) {
  const t = useTranslations("auth");
  const [setup, setSetup] = useState<Enrollment | null>(null);
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [recoveryCodes, setRecoveryCodes] = useState<string[] | null>(null);
  const [saved, setSaved] = useState(false);
  const started = useRef(false);

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    sendJson<Enrollment>("/api/session/enroll", { challenge }).then((result) => {
      if (result.success && result.data) setSetup(result.data);
      else onExpired();
    });
  }, [challenge, onExpired]);

  async function confirm(e: React.FormEvent) {
    e.preventDefault();
    if (!setup) return;
    setBusy(true);
    setError("");
    const result = await sendJson<{ recoveryCodes: string[] }>("/api/session/enroll-confirm", { enrollment: setup.enrollment, code });
    setBusy(false);
    if (result.success && result.data) setRecoveryCodes(result.data.recoveryCodes);
    else if (result.code === "session_expired") onExpired();
    else setError(t("codeInvalid"));
  }

  if (recoveryCodes) {
    return (
      <div className="lw-stack">
        <h1>{t("recoveryTitle")}</h1>
        <p>{t("recoveryLead")}</p>
        <ul className="lw-codes" aria-label={t("recoveryTitle")}>{recoveryCodes.map((c) => <li key={c}><code>{c}</code></li>)}</ul>
        <label className="lw-check"><input type="checkbox" checked={saved} onChange={(e) => setSaved(e.target.checked)} /> {t("recoverySaved")}</label>
        <button className="lw-button" type="button" disabled={!saved} onClick={onDone}>{t("continue")}</button>
      </div>
    );
  }

  return (
    <form className="lw-stack" onSubmit={confirm} noValidate>
      <h1>{t("enrollTitle")}</h1>
      <p>{t("enrollLead")}</p>
      {setup ? (
        <>
          {/* eslint-disable-next-line @next/next/no-img-element -- a data URL drawn on our server; nothing for next/image to optimise */}
          <img className="lw-qr" src={setup.qr} alt={t("qrAlt")} width={240} height={240} />
          <p className="lw-hint">{t("enrollKey")} <code className="lw-secret">{setup.secret.match(/.{1,4}/g)?.join(" ")}</code></p>
          <Field label={t("code")} name="code" value={code} onChange={setCode} inputMode="numeric" autoComplete="one-time-code" error={error} required autoFocus />
          <button className="lw-button" type="submit" disabled={busy || code.length < 6}>{busy ? t("checking") : t("enrollConfirm")}</button>
        </>
      ) : (
        <p role="status">{t("loading")}</p>
      )}
      <Alert kind="info">{t("enrollApps")}</Alert>
    </form>
  );
}
