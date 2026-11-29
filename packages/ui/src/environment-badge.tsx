export type Badge = { key: "test" | "dev"; label: string; color: string } | null;

/** A strip across the top of every screen outside production, so a test copy is never mistaken for the real site. */
export function EnvironmentBadge({ badge }: { badge: Badge }) {
  if (!badge) return null;
  return (
    <div
      role="note"
      aria-label={`${badge.label} environment`}
      style={{ background: badge.color, color: "#fff", font: "600 12px/1.8 var(--lw-font-body)", textAlign: "center", letterSpacing: "0.08em" }}
    >
      {badge.label}
    </div>
  );
}
