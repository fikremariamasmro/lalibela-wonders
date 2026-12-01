"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { KeyRound, Mail } from "lucide-react";
import { Button } from "@lalibela/ui";
import { Alert, Field } from "../form-bits";
import { AuthHeading, TextAction } from "./auth-bits";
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

  const full = { width: "100%", justifyContent: "center", minHeight: 42 } as const;
  const title = (text: string, lead?: string) => heading
    ? <AuthHeading title={text} lead={lead} />
    : <div className="flex flex-col gap-1"><h3 style={{ margin: 0, fontSize: 15, fontWeight: 700 }}>{text}</h3>{lead ? <p style={{ margin: 0, fontSize: 13, color: "var(--muted-foreground)" }}>{lead}</p> : null}</div>;

  if (recoveryCodes) {
    return (
      <div className="flex flex-col gap-4">
        {title(t("recoveryTitle"), t("recoveryLead"))}
        <ul className="lw-codes" aria-label={t("recoveryTitle")}>{recoveryCodes.map((c) => <li key={c}><code>{c}</code></li>)}</ul>
        <label className="flex items-center gap-2" style={{ fontSize: 13 }}>
          <input type="checkbox" className="size-4 accent-[var(--primary)]" checked={saved} onChange={(e) => setSaved(e.target.checked)} /> {t("recoverySaved")}
        </label>
        <Button size="md" disabled={!saved} onClick={onDone} style={full}>{t("continue")}</Button>
      </div>
    );
  }

  if (!setup) {
    return (
      <div className="flex flex-col gap-4">
        {title(t("enrollTitle"), choices.length > 1 ? t("chooseMethod") : t("enrollLead"))}
        <Alert kind="error">{error}</Alert>
        <div className="grid gap-3">
          {choices.map((m) => {
            const Icon = m === "email" ? Mail : KeyRound;
            return (
              <button key={m} type="button" disabled={busy} onClick={() => start(m)}
                className="flex items-start gap-3 rounded-xl border p-4 text-left transition-colors hover:border-[var(--primary)] hover:bg-[var(--secondary)] disabled:opacity-50"
                style={{ background: "var(--card)", cursor: busy ? "wait" : "pointer" }}>
                <span className="flex size-9 shrink-0 items-center justify-center rounded-lg" style={{ background: "var(--secondary)", color: "var(--primary)" }}><Icon className="size-[18px]" /></span>
                <span className="flex flex-col gap-0.5">
                  <span style={{ fontSize: 14, fontWeight: 600 }}>{m === "email" ? t("methodEmail") : t("methodAuthenticator")}</span>
                  <span style={{ fontSize: 12, color: "var(--muted-foreground)", lineHeight: 1.45 }}>{m === "email" ? t("methodEmailHint") : t("enrollApps")}</span>
                </span>
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  return (
    <form className="flex flex-col gap-4" onSubmit={confirm} noValidate>
      {title(t("enrollTitle"), setup.method === "email" ? t("enrollEmailLead") : t("enrollLead"))}
      {setup.method === "authenticator" ? (
        <div className="flex flex-col items-center gap-3">
          {/* eslint-disable-next-line @next/next/no-img-element -- a data URL drawn on our server; nothing for next/image to optimise */}
          {setup.qr ? <img className="lw-qr" src={setup.qr} alt={t("qrAlt")} width={200} height={200} /> : null}
          {setup.secret ? (
            <p style={{ margin: 0, fontSize: 12, color: "var(--muted-foreground)", textAlign: "center" }}>
              {t("enrollKey")}<br />
              <code className="mono" style={{ fontSize: 13, color: "var(--foreground)", letterSpacing: "0.04em" }}>{setup.secret.match(/.{1,4}/g)?.join(" ")}</code>
            </p>
          ) : null}
        </div>
      ) : null}
      <Field label={t("code")} name="code" value={code} onChange={setCode} inputMode="numeric" autoComplete="one-time-code" placeholder="123456" error={error} required autoFocus />
      <Button type="submit" size="md" disabled={busy || code.length < 6} style={full}>{busy ? t("checking") : t("enrollConfirm")}</Button>
      <div className="flex flex-wrap justify-between gap-3">
        {setup.method === "email" ? <TextAction disabled={busy} onClick={() => start("email")}>{t("sendAgain")}</TextAction> : null}
        {choices.length > 1 ? <TextAction disabled={busy} onClick={() => { setSetup(null); setError(""); }}>{t("otherMethod")}</TextAction> : null}
      </div>
    </form>
  );
}
