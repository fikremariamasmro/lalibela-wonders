"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { Alert, Field } from "../form-bits";
import { sendJson } from "../post-json";

export function SignOutButton({ locale }: { locale: string }) {
  const t = useTranslations("nav");
  const router = useRouter();
  return (
    <button className="lw-link" type="button" onClick={async () => { await sendJson("/api/session/sign-out"); router.replace(`/${locale}/sign-in`); router.refresh(); }}>
      {t("signOut")}
    </button>
  );
}

export function RevokeSessionButton({ familyId }: { familyId: string }) {
  const t = useTranslations("account");
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  return (
    <button className="lw-button lw-button-quiet lw-button-small" type="button" disabled={busy}
      onClick={async () => { setBusy(true); await sendJson(`/api/account/sessions/${familyId}`, undefined, "DELETE"); router.refresh(); }}>
      {t("signOutDevice")}
    </button>
  );
}

export function ChangePasswordForm() {
  const t = useTranslations("account");
  const ta = useTranslations("auth");
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setErrors({});
    setMessage("");
    const result = await sendJson("/api/account/password", { currentPassword: current, newPassword: next });
    setBusy(false);
    if (result.success) { setMessage(t("passwordChanged")); setCurrent(""); setNext(""); }
    else setErrors({ currentPassword: result.errors?.currentPassword?.[0] ?? "", newPassword: result.errors?.newPassword?.[0] ?? (result.errors ? "" : result.message) });
  }

  return (
    <form className="lw-stack" onSubmit={submit} noValidate>
      <h2>{t("passwordTitle")}</h2>
      <Alert kind="success">{message}</Alert>
      <Field label={t("currentPassword")} name="currentPassword" type="password" autoComplete="current-password" value={current} onChange={setCurrent} error={errors.currentPassword} required />
      <Field label={ta("newPassword")} name="newPassword" type="password" autoComplete="new-password" value={next} onChange={setNext} hint={ta("passwordRules")} error={errors.newPassword} required />
      <button className="lw-button" type="submit" disabled={busy || !current || !next}>{busy ? ta("checking") : ta("savePassword")}</button>
    </form>
  );
}
