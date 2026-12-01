"use client";

import { useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { History, KeyRound, MailPlus, RotateCcw, UserPlus, UserX } from "lucide-react";
import { Badge, Button, DataTable, FormDrawer, FormField, FormSection, Input, Modal, StatusBadge, type Column, type RowAction } from "@lalibela/ui";
import { Check, ErrorText } from "../kit";
import { sendJson } from "../post-json";

export type StaffUser = { id: string; email: string; fullName: string; roles: string[]; status: string; twoFactorEnabled: boolean; lastSignInAtUtc: string | null };
type Row = StaffUser & Record<string, unknown>;

/** The staff list with each person's actions, and the invitation drawer. The API refuses actions that would lock someone out. */
export function TeamTable({ locale, users, roles, meId, canManage, canHistory }: {
  locale: string; users: StaffUser[]; roles: string[]; meId: string; canManage: boolean; canHistory: boolean;
}) {
  const t = useTranslations("team");
  const router = useRouter();
  const askedInvite = useSearchParams().get("invite") === "1";
  const [inviting, setInviting] = useState(askedInvite && canManage);
  const [confirm, setConfirm] = useState<{ user: StaffUser; action: string; title: string; text: string; danger?: boolean } | null>(null);
  const [busy, setBusy] = useState(false);

  async function run(user: StaffUser, action: string) {
    setBusy(true);
    const result = await sendJson(`/api/team/users/${user.id}/${action}`);
    setBusy(false);
    setConfirm(null);
    if (result.success) { toast.success(result.message || t("done")); router.refresh(); }
    else toast.error(result.message);
  }

  const initials = (name: string) => name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join("");
  const columns: Column<Row>[] = [
    {
      key: "fullName", header: t("name"), sortable: true,
      render: (u) => (
        <span className="flex items-center gap-3">
          <span className="flex size-9 shrink-0 items-center justify-center rounded-full" style={{ background: "var(--secondary)", color: "var(--primary)", fontSize: 12, fontWeight: 700 }}>{initials(u.fullName)}</span>
          <span className="flex min-w-0 flex-col">
            <span style={{ fontWeight: 600 }}>{u.fullName}{u.id === meId ? <span style={{ fontWeight: 400, color: "var(--muted-foreground)" }}> ({t("you")})</span> : null}</span>
            <span style={{ fontSize: 12, color: "var(--muted-foreground)" }}>{u.email}</span>
          </span>
        </span>
      ),
    },
    { key: "roles", header: t("roles"), render: (u) => <span className="flex flex-wrap gap-1">{u.roles.map((r) => <Badge key={r} label={t(`role.${r}`)} />)}</span> },
    {
      key: "status", header: t("status"), sortable: true, filterable: true,
      filterOptions: ["active", "invited", "deactivated"].map((s) => ({ value: s, label: t(`statusName.${s}`) })),
      render: (u) => <StatusBadge status={u.status} label={t(`statusName.${u.status}`)} />,
    },
    { key: "twoFactorEnabled", header: t("twoFactor"), render: (u) => <Badge label={u.twoFactorEnabled ? t("on") : t("off")} variant={u.twoFactorEnabled ? "success" : "neutral"} /> },
    {
      key: "lastSignInAtUtc", header: t("lastSignIn"), sortable: true,
      render: (u) => <span style={{ fontSize: 12, color: "var(--muted-foreground)" }}>{u.lastSignInAtUtc ? new Date(u.lastSignInAtUtc).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }) : t("never")}</span>,
    },
  ];
  const actions: RowAction<Row>[] = [
    ...(canHistory ? [{ label: t("history"), icon: <History className="size-4" />, onClick: (u: Row) => router.push(`/${locale}/audit?entityType=user&entityId=${u.id}`) }] : []),
    ...(canManage ? [
      { label: t("resend"), icon: <MailPlus className="size-4" />, hidden: (u: Row) => u.status !== "invited" || u.id === meId, onClick: (u: Row) => run(u, "resend-invitation") },
      { label: t("resetTwoFactor"), icon: <KeyRound className="size-4" />, hidden: (u: Row) => u.status !== "active" || u.id === meId,
        onClick: (u: Row) => setConfirm({ user: u, action: "reset-two-factor", title: t("resetTwoFactor"), text: t("confirmReset") }) },
      { label: t("deactivate"), icon: <UserX className="size-4" />, variant: "danger" as const, hidden: (u: Row) => u.status === "deactivated" || u.id === meId,
        onClick: (u: Row) => setConfirm({ user: u, action: "deactivate", title: t("deactivate"), text: t("confirmDeactivate"), danger: true }) },
      { label: t("reactivate"), icon: <RotateCcw className="size-4" />, hidden: (u: Row) => u.status !== "deactivated", onClick: (u: Row) => run(u, "reactivate") },
    ] : []),
  ];

  return (
    <>
      <DataTable<Row> columns={columns} data={users as Row[]} rowActions={actions.length ? actions : undefined} pageSize={25} storageKey="team"
        searchPlaceholder={t("search")} emptyMessage={t("empty")}
        toolbar={canManage ? <Button icon={<UserPlus className="size-4" />} onClick={() => setInviting(true)}>{t("inviteTitle")}</Button> : undefined} />
      {canManage ? <InviteDrawer open={inviting} onClose={() => setInviting(false)} roles={roles} /> : null}
      <Modal open={confirm !== null} onClose={() => setConfirm(null)} title={confirm?.title ?? ""}>
        <div className="flex flex-col gap-4">
          <p style={{ margin: 0, fontSize: 13, lineHeight: 1.55 }}><strong>{confirm?.user.fullName}</strong> · {confirm?.text}</p>
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setConfirm(null)}>{t("cancel")}</Button>
            <Button variant={confirm?.danger ? "danger" : "primary"} disabled={busy} onClick={() => confirm && run(confirm.user, confirm.action)}>{confirm?.title ?? ""}</Button>
          </div>
        </div>
      </Modal>
    </>
  );
}

function InviteDrawer({ open, onClose, roles }: { open: boolean; onClose: () => void; roles: string[] }) {
  const t = useTranslations("team");
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [fullName, setFullName] = useState("");
  const [chosen, setChosen] = useState<string[]>([]);
  const [errors, setErrors] = useState<Record<string, string[]>>({});
  const [busy, setBusy] = useState(false);

  async function submit() {
    setBusy(true);
    setErrors({});
    const result = await sendJson("/api/team/invitations", { email, fullName, roles: chosen });
    setBusy(false);
    if (result.success) {
      toast.success(t("invited", { email }));
      setEmail(""); setFullName(""); setChosen([]);
      onClose();
      router.refresh();
    } else {
      setErrors(result.errors ?? {});
      if (!result.errors) toast.error(result.message);
    }
  }

  return (
    <FormDrawer open={open} onClose={onClose} title={t("inviteTitle")} subtitle={t("inviteLead")} onSubmit={submit}
      submitLabel={busy ? t("sending") : t("invite")} cancelLabel={t("cancel")} pending={busy} submitDisabled={!email || !fullName || chosen.length === 0}>
      <FormSection title={t("person")}>
        <FormField label={t("fullName")} htmlFor="invite-name" error={errors.fullName?.[0]}><Input id="invite-name" value={fullName} autoComplete="off" placeholder={t("namePlaceholder")} onChange={(e) => setFullName(e.target.value)} /></FormField>
        <FormField label={t("email")} htmlFor="invite-email" error={errors.email?.[0]}><Input id="invite-email" type="email" inputMode="email" value={email} autoComplete="off" placeholder={t("emailPlaceholder")} onChange={(e) => setEmail(e.target.value)} /></FormField>
      </FormSection>
      <FormSection title={t("roles")} description={t("rolesLead")}>
        {roles.map((role) => (
          <Check key={role} label={t(`role.${role}`)} hint={t(`roleHint.${role}`)} checked={chosen.includes(role)}
            onChange={(on) => setChosen(on ? [...chosen, role] : chosen.filter((r) => r !== role))} />
        ))}
        <ErrorText text={errors.roles?.[0]} />
      </FormSection>
    </FormDrawer>
  );
}
