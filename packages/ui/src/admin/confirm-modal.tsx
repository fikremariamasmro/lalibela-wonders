"use client";

import { useState, type ReactNode } from "react";
import { toast } from "sonner";
import { Button } from "./button";

function confirmErrorMessage(err: unknown): string {
  if (err && typeof err === "object" && "message" in err && typeof (err as { message: unknown }).message === "string") {
    return (err as { message: string }).message;
  }
  return "Couldn't reach the server. Check your connection and try again.";
}

/** A controlled, generic modal (form content, not a plain confirm) — same chrome as
 * ConfirmModal below, for "create a user" / "create a role" style dialogs. */
export function Modal({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: string; children: ReactNode }) {
  if (!open) return null;
  return (
    <>
      <div style={{ position: "fixed", inset: 0, background: "rgba(43,31,22,0.45)", backdropFilter: "blur(2px)", zIndex: 60 }} onClick={onClose} />
      <div
        role="dialog"
        aria-modal="true"
        style={{
          position: "fixed",
          top: "50%",
          left: "50%",
          transform: "translate(-50%, -50%)",
          width: "min(440px, calc(100vw - 32px))",
          maxHeight: "calc(100vh - 48px)",
          overflowY: "auto",
          background: "var(--card)",
          border: "1px solid var(--border)",
          borderRadius: 14,
          boxShadow: "0 16px 48px rgba(0,0,0,0.18)",
          zIndex: 61,
          padding: 24,
        }}
      >
        <div className="flex items-center justify-between mb-4">
          <h2 style={{ fontFamily: "var(--font-heading)", fontWeight: 800, fontSize: 16, margin: 0, color: "var(--foreground)" }}>{title}</h2>
          <button
            onClick={onClose}
            style={{ width: 28, height: 28, borderRadius: 7, border: "1px solid var(--border)", background: "transparent", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", color: "var(--muted-foreground)" }}
          >
            <svg width="12" height="12" viewBox="0 0 14 14" fill="none">
              <path d="M2 2L12 12M12 2L2 12" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
            </svg>
          </button>
        </div>
        {children}
      </div>
    </>
  );
}

/**
 * Every non-instantly-reversible action (suspend a tenant, revoke a link, deactivate a module)
 * goes through this instead of firing on a bare click. Styled to the same tokens as the rest of
 * this design (the Figma mockup didn't include a confirm dialog of its own — DetailPanel's
 * inline delete-confirm is the closest precedent, generalized here for a plain trigger button).
 */
export function ConfirmModal({
  trigger,
  title,
  description,
  confirmLabel = "Confirm",
  cancelLabel = "Cancel",
  destructive = false,
  onConfirm,
}: {
  trigger: ReactNode;
  title: string;
  description?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  destructive?: boolean;
  onConfirm: () => void | Promise<void>;
}) {
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState(false);

  async function handleConfirm() {
    setPending(true);
    try {
      await onConfirm();
      setOpen(false);
    } catch (err) {
      toast.error(confirmErrorMessage(err));
    } finally {
      setPending(false);
    }
  }

  return (
    <>
      <span onClick={() => setOpen(true)} style={{ display: "contents" }}>
        {trigger}
      </span>
      {open && (
        <>
          <div style={{ position: "fixed", inset: 0, background: "rgba(43,31,22,0.45)", backdropFilter: "blur(2px)", zIndex: 60 }} onClick={() => !pending && setOpen(false)} />
          <div
            role="alertdialog"
            aria-modal="true"
            style={{
              position: "fixed",
              top: "50%",
              left: "50%",
              transform: "translate(-50%, -50%)",
              width: "min(400px, calc(100vw - 32px))",
              background: "var(--card)",
              border: "1px solid var(--border)",
              borderRadius: 14,
              boxShadow: "0 16px 48px rgba(0,0,0,0.18)",
              zIndex: 61,
              padding: 24,
            }}
          >
            <h2 style={{ fontFamily: "var(--font-heading)", fontWeight: 800, fontSize: 16, margin: "0 0 8px", color: "var(--foreground)" }}>{title}</h2>
            {description && <p style={{ fontSize: 13, color: "var(--muted-foreground)", margin: "0 0 20px", lineHeight: 1.5 }}>{description}</p>}
            <div className="flex justify-end gap-2">
              <Button variant="ghost" size="md" onClick={() => setOpen(false)} disabled={pending}>
                {cancelLabel}
              </Button>
              <Button variant={destructive ? "danger" : "primary"} size="md" onClick={handleConfirm} disabled={pending}>
                {pending ? "…" : confirmLabel}
              </Button>
            </div>
          </div>
        </>
      )}
    </>
  );
}
