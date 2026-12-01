"use client";

import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { Icons } from "./icons";
import { TabPanel, Tabs } from "./tabs";

interface Field {
  label: string;
  value: ReactNode;
  mono?: boolean;
  wide?: boolean;
}

interface Tab {
  key: string;
  label: string;
  content: ReactNode;
}

export function DetailPanel({
  open,
  onClose,
  title,
  subtitle,
  badge,
  fields,
  tabs,
  onEdit,
  onDelete,
  deleteLabel = "Delete",
  actions,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  badge?: { label: string; color: string; bg: string };
  fields?: Field[];
  tabs?: Tab[];
  onEdit?: () => void;
  onDelete?: () => void;
  deleteLabel?: string;
  actions?: ReactNode;
}) {
  const [activeTab, setActiveTab] = useState(tabs?.[0]?.key ?? "");
  const [confirmDelete, setConfirmDelete] = useState(false);
  const panelId = `panel${useId().replace(/:/g, "")}`;
  const panelRef = useRef<HTMLDivElement>(null);

  // A dialog: focus moves into it when it opens and back to where it was when it closes.
  useEffect(() => {
    if (!open) return;
    const previous = document.activeElement as HTMLElement | null;
    panelRef.current?.focus();
    return () => previous?.focus?.();
  }, [open]);

  if (!open) return null;

  const currentTab = tabs?.find((t) => t.key === activeTab);

  return (
    <>
      <div
        style={{ position: "fixed", inset: 0, background: "rgba(43,31,22,0.45)", backdropFilter: "blur(2px)", zIndex: 40 }}
        onClick={onClose}
      />

      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={`${panelId}-title`}
        tabIndex={-1}
        // Escape closes it, but not when pressed in a modal opened from inside it (those render
        // elsewhere in the page, so they aren't inside this element).
        onKeyDown={(e) => { if (e.key === "Escape" && panelRef.current?.contains(e.target as Node)) { e.stopPropagation(); onClose(); } }}
        className="fixed top-0 right-0 bottom-0 flex flex-col"
        style={{
          width: "min(480px, 100vw)",
          background: "var(--card)",
          borderLeft: "1px solid var(--border)",
          zIndex: 50,
          boxShadow: "-8px 0 32px rgba(0,0,0,0.12)",
          animation: "lw-slide-in 0.2s ease",
        }}
      >
        <style>{`@keyframes lw-slide-in { from { transform: translateX(100%); opacity:0 } to { transform: translateX(0); opacity:1 } }`}</style>

        <div style={{ padding: "20px 24px 16px", borderBottom: "1px solid var(--border)" }}>
          <div className="flex items-start justify-between gap-3 mb-3">
            <div className="flex-1 min-w-0">
              {badge && (
                <span
                  style={{
                    display: "inline-block",
                    fontSize: 10,
                    fontWeight: 700,
                    fontFamily: "var(--font-mono)",
                    padding: "2px 8px",
                    borderRadius: 5,
                    marginBottom: 6,
                    background: badge.bg,
                    color: badge.color,
                  }}
                >
                  {badge.label}
                </span>
              )}
              <h2 id={`${panelId}-title`} style={{ fontFamily: "var(--font-heading)", fontWeight: 800, fontSize: 18, margin: 0, color: "var(--foreground)", letterSpacing: "-0.01em" }}>
                {title}
              </h2>
              {subtitle && <p style={{ fontSize: 12, color: "var(--muted-foreground)", margin: "3px 0 0" }}>{subtitle}</p>}
            </div>
            <button
              onClick={onClose}
              style={{
                width: 32,
                height: 32,
                borderRadius: 8,
                border: "1px solid var(--border)",
                background: "transparent",
                cursor: "pointer",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                color: "var(--muted-foreground)",
                flexShrink: 0,
                transition: "background 0.15s",
              }}
              onMouseEnter={(e) => (e.currentTarget.style.background = "var(--muted)")}
              onMouseLeave={(e) => (e.currentTarget.style.background = "transparent")}
            >
              <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
                <path d="M2 2L12 12M12 2L2 12" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
              </svg>
            </button>
          </div>

          {(onEdit || actions || onDelete) && (
            <div className="flex items-center gap-2">
              {onEdit && (
                <button
                  onClick={onEdit}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 5,
                    padding: "6px 12px",
                    borderRadius: 7,
                    border: "1px solid var(--border)",
                    background: "var(--background)",
                    fontSize: 12,
                    fontWeight: 600,
                    fontFamily: "var(--font-heading)",
                    cursor: "pointer",
                    color: "var(--foreground)",
                  }}
                >
                  <Icons.Edit />
                  Edit
                </button>
              )}
              {actions}
              <div style={{ flex: 1 }} />
              {onDelete && !confirmDelete && (
                <button
                  onClick={() => setConfirmDelete(true)}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 5,
                    padding: "6px 12px",
                    borderRadius: 7,
                    border: "1px solid #fecaca",
                    background: "#fef2f2",
                    fontSize: 12,
                    fontWeight: 600,
                    fontFamily: "var(--font-heading)",
                    cursor: "pointer",
                    color: "#dc2626",
                  }}
                >
                  <Icons.Trash />
                  {deleteLabel}
                </button>
              )}
              {confirmDelete && (
                <div className="flex items-center gap-2">
                  <span style={{ fontSize: 11, color: "#dc2626", fontWeight: 600 }}>Confirm?</span>
                  <button
                    onClick={() => {
                      onDelete?.();
                      setConfirmDelete(false);
                      onClose();
                    }}
                    style={{ padding: "5px 10px", borderRadius: 6, border: "none", background: "#dc2626", color: "#fff", fontSize: 11, fontWeight: 700, cursor: "pointer" }}
                  >
                    Yes
                  </button>
                  <button
                    onClick={() => setConfirmDelete(false)}
                    style={{ padding: "5px 10px", borderRadius: 6, border: "1px solid var(--border)", background: "transparent", fontSize: 11, fontWeight: 600, cursor: "pointer", color: "var(--muted-foreground)" }}
                  >
                    Cancel
                  </button>
                </div>
              )}
            </div>
          )}

          {tabs && tabs.length > 0 && (
            <div className="mt-4 -mb-px">
              <Tabs label={title} idPrefix={panelId} value={activeTab} onChange={setActiveTab} items={tabs.map((t) => ({ value: t.key, label: t.label }))} />
            </div>
          )}
        </div>

        <div style={{ flex: 1, overflowY: "auto", padding: 24 }}>
          {fields && !tabs && (
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16 }}>
              {fields.map((f, i) => (
                <div key={i} style={{ gridColumn: f.wide ? "span 2" : "span 1", padding: 14, borderRadius: 10, background: "var(--background)", border: "1px solid var(--border)" }}>
                  <div style={{ fontSize: 10, fontWeight: 600, letterSpacing: "0.07em", textTransform: "uppercase", color: "var(--muted-foreground)", marginBottom: 5 }}>
                    {f.label}
                  </div>
                  <div style={{ fontSize: 13, fontFamily: f.mono ? "var(--font-mono)" : undefined, color: "var(--foreground)", fontWeight: 500 }}>{f.value}</div>
                </div>
              ))}
            </div>
          )}

          {currentTab && <TabPanel idPrefix={panelId} value={currentTab.key}>{currentTab.content}</TabPanel>}
        </div>
      </div>
    </>
  );
}

export function DetailField({ label, value, mono }: { label: string; value: ReactNode; mono?: boolean }) {
  return (
    <div style={{ padding: 14, borderRadius: 10, background: "var(--background)", border: "1px solid var(--border)" }}>
      <div style={{ fontSize: 9, fontWeight: 700, letterSpacing: "0.08em", textTransform: "uppercase", color: "var(--muted-foreground)", marginBottom: 5 }}>{label}</div>
      <div style={{ fontSize: 13, fontFamily: mono ? "var(--font-mono)" : undefined, color: "var(--foreground)", fontWeight: 500 }}>{value}</div>
    </div>
  );
}
