"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { Alert, Field } from "../form-bits";
import { sendJson } from "../post-json";

export function InviteForm({ roles }: { roles: string[] }) {
  const t = useTranslations("team");
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [fullName, setFullName] = useState("");
  const [chosen, setChosen] = useState<string[]>([]);
  const [errors, setErrors] = useState<Record<string, string[]>>({});
  const [message, setMessage] = useState<{ kind: "success" | "error"; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setErrors({});
    setMessage(null);
    const result = await sendJson("/api/team/invitations", { email, fullName, roles: chosen });
    setBusy(false);
    if (result.success) {
      setMessage({ kind: "success", text: t("invited", { email }) });
      setEmail(""); setFullName(""); setChosen([]);
      router.refresh();
    } else {
      setErrors(result.errors ?? {});
      setMessage({ kind: "error", text: result.message });
    }
  }

  return (
    <form className="lw-stack lw-card" onSubmit={submit} noValidate>
      <h2>{t("inviteTitle")}</h2>
      {message ? <Alert kind={message.kind}>{message.text}</Alert> : null}
      <Field label={t("fullName")} name="fullName" value={fullName} onChange={setFullName} autoComplete="off" error={errors.fullName?.[0]} required />
      <Field label={t("email")} name="email" type="email" inputMode="email" value={email} onChange={setEmail} autoComplete="off" error={errors.email?.[0]} required />
      <fieldset className="lw-fieldset">
        <legend>{t("roles")}</legend>
        {roles.map((role) => (
          <label key={role} className="lw-check">
            <input type="checkbox" checked={chosen.includes(role)} onChange={(e) => setChosen(e.target.checked ? [...chosen, role] : chosen.filter((r) => r !== role))} />
            {t(`role.${role}`)}
          </label>
        ))}
        {errors.roles?.[0] ? <p className="lw-error">{errors.roles[0]}</p> : null}
      </fieldset>
      <button className="lw-button" type="submit" disabled={busy}>{busy ? t("sending") : t("invite")}</button>
    </form>
  );
}

/** The actions an admin can take on one staff member's row. The API refuses the ones that would lock someone out. */
export function UserActions({ id, status, isSelf }: { id: string; status: string; isSelf: boolean }) {
  const t = useTranslations("team");
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function run(action: string, confirmText?: string) {
    if (confirmText && !window.confirm(confirmText)) return;
    setBusy(true);
    setError("");
    const result = await sendJson(`/api/team/users/${id}/${action}`);
    setBusy(false);
    if (result.success) router.refresh();
    else setError(result.message);
  }

  if (isSelf) return <span className="lw-hint">{t("you")}</span>;
  return (
    <div className="lw-row-actions">
      {status === "invited" ? <button className="lw-button lw-button-quiet lw-button-small" disabled={busy} onClick={() => run("resend-invitation")}>{t("resend")}</button> : null}
      {status === "active" ? <button className="lw-button lw-button-quiet lw-button-small" disabled={busy} onClick={() => run("reset-two-factor", t("confirmReset"))}>{t("resetTwoFactor")}</button> : null}
      {status !== "deactivated"
        ? <button className="lw-button lw-button-danger lw-button-small" disabled={busy} onClick={() => run("deactivate", t("confirmDeactivate"))}>{t("deactivate")}</button>
        : <button className="lw-button lw-button-quiet lw-button-small" disabled={busy} onClick={() => run("reactivate")}>{t("reactivate")}</button>}
      {error ? <p className="lw-error" role="alert">{error}</p> : null}
    </div>
  );
}
