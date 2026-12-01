import { type ReactNode } from "react";

export function EmptyState({ title, description, action }: { title: string; description?: string; action?: ReactNode }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 12, padding: "64px 20px", textAlign: "center" }}>
      <svg width="40" height="40" viewBox="0 0 36 36" fill="none" style={{ opacity: 0.3, color: "var(--muted-foreground)" }}>
        <circle cx="18" cy="18" r="16" stroke="currentColor" strokeWidth="1.5" />
        <path d="M12 18h12M18 12v12" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" opacity=".4" />
      </svg>
      <div>
        <p style={{ fontSize: 13, fontWeight: 600, color: "var(--foreground)", margin: 0 }}>{title}</p>
        {description && <p style={{ fontSize: 12, color: "var(--muted-foreground)", margin: "4px 0 0", maxWidth: 320 }}>{description}</p>}
      </div>
      {action}
    </div>
  );
}

const KNOWN: Record<string, string> = {
  TENANT_INACTIVE: "This module isn't active for your account. Contact your administrator.",
  NOT_PERMITTED: "You don't have permission to see this.",
};

/** Distinguishes IModuleAccessService's two denial reasons (see
 * docs/standards/module-entitlements.md) — "ask an admin to activate this module" reads very
 * differently from "ask an admin for permission." */
export function ErrorState({ code, message }: { code?: string | null; message?: string }) {
  return <EmptyState title={(code && KNOWN[code]) ?? "Something went wrong."} description={code ? undefined : message} />;
}
