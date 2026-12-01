// Design source: /home/fkl21/Downloads/ui design/src/components/ui.tsx — ported verbatim, this
// is the canonical Badge for the whole portal now (superseding the shadcn Badge primitive).
export type BadgeVariant = "default" | "success" | "warning" | "danger" | "info" | "neutral";

// Text colours reach 4.5:1 on their own backgrounds (WCAG AA) at the badge's 11px.
const badgeColors: Record<BadgeVariant, { bg: string; text: string; dot: string }> = {
  default: { bg: "var(--secondary)", text: "var(--secondary-foreground)", dot: "var(--primary)" },
  success: { bg: "#f0fdf4", text: "#15803d", dot: "#22c55e" },
  warning: { bg: "#fffbeb", text: "#b45309", dot: "#f59e0b" },
  danger: { bg: "#fef2f2", text: "#b91c1c", dot: "#ef4444" },
  info: { bg: "#f0f9ff", text: "#0369a1", dot: "#0ea5e9" },
  neutral: { bg: "var(--muted)", text: "var(--muted-foreground)", dot: "var(--muted-foreground)" },
};

export function Badge({
  label,
  variant = "default",
  dot = false,
}: {
  label: string;
  variant?: BadgeVariant;
  dot?: boolean;
}) {
  const { bg, text, dot: dotColor } = badgeColors[variant];
  return (
    <span
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: 4,
        padding: "2px 8px",
        borderRadius: 20,
        fontSize: 11,
        fontWeight: 600,
        fontFamily: "var(--font-heading)",
        background: bg,
        color: text,
        whiteSpace: "nowrap",
      }}
    >
      {dot && <span style={{ width: 5, height: 5, borderRadius: "50%", background: dotColor, flexShrink: 0 }} />}
      {label}
    </span>
  );
}

/** Maps the system's status values (record, media, departure, delivery status...)
 * to a consistent Badge variant, so call sites don't need a per-enum switch statement. */
const STATUS_VARIANT: Record<string, BadgeVariant> = {
  active: "success",
  confirmed: "success",
  completed: "success",
  resolved: "success",
  verified: "success",
  trial: "warning",
  pending: "warning",
  processing: "warning",
  pastdue: "warning",
  underreview: "warning",
  suspended: "danger",
  cancelled: "danger",
  failed: "danger",
  revoked: "danger",
  rejected: "danger",
  expired: "danger",
  open: "neutral",
  notstarted: "neutral",
  draft: "neutral",
  // Lalibela Wonders: catalog records and translations, images, departures, staff, deliveries.
  published: "success",
  reviewed: "success",
  ready: "success",
  guaranteed: "success",
  sent: "success",
  delivered: "success",
  closed: "warning",
  invited: "warning",
  queued: "warning",
  archived: "neutral",
  missing: "neutral",
  // Bookings and payments.
  enquiry: "info",
  quoted: "warning",
  deposit_paid: "info",
  declined: "neutral",
  counted: "success",
  awaiting_confirmation: "warning",
  paid: "success",
  skipped: "neutral",
  deactivated: "danger",
  locked: "danger",
};

export function StatusBadge({ status, label }: { status: string; label?: string }) {
  return <Badge label={label ?? status} variant={STATUS_VARIANT[status.toLowerCase()] ?? "neutral"} dot />;
}
