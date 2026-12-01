// Design source: ui.tsx's Icons object, ported verbatim — small inline SVGs sized for the
// 13px row-action/button icon slot used throughout this design.
export const Icons = {
  Eye: () => (
    <svg width="13" height="13" viewBox="0 0 13 13" fill="none">
      <ellipse cx="6.5" cy="6.5" rx="5" ry="3.5" stroke="currentColor" strokeWidth="1.3" />
      <circle cx="6.5" cy="6.5" r="1.5" fill="currentColor" />
    </svg>
  ),
  Edit: () => (
    <svg width="13" height="13" viewBox="0 0 13 13" fill="none">
      <path d="M9 2L11 4L4.5 10.5H2.5V8.5L9 2Z" stroke="currentColor" strokeWidth="1.3" strokeLinejoin="round" />
    </svg>
  ),
  Trash: () => (
    <svg width="13" height="13" viewBox="0 0 13 13" fill="none">
      <path
        d="M2 3.5H11M5 3.5V2.5H8V3.5M4.5 3.5V10.5H8.5V3.5"
        stroke="currentColor"
        strokeWidth="1.3"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  ),
  Copy: () => (
    <svg width="13" height="13" viewBox="0 0 13 13" fill="none">
      <rect x="4" y="4" width="7" height="7" rx="1" stroke="currentColor" strokeWidth="1.3" />
      <path d="M2 9V2h7" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" />
    </svg>
  ),
  Plus: () => (
    <svg width="13" height="13" viewBox="0 0 13 13" fill="none">
      <path d="M6.5 2V11M2 6.5H11" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  ),
  Export: () => (
    <svg width="13" height="13" viewBox="0 0 13 13" fill="none">
      <path d="M6.5 1V8M4 5.5L6.5 8L9 5.5" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M2 9.5V11H11V9.5" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" />
    </svg>
  ),
  Key: () => (
    <svg width="13" height="13" viewBox="0 0 13 13" fill="none">
      <circle cx="5" cy="5.5" r="3" stroke="currentColor" strokeWidth="1.3" />
      <path d="M7.5 7.5L11 11M9 9l1-1" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" />
    </svg>
  ),
  Shield: () => (
    <svg width="13" height="13" viewBox="0 0 13 13" fill="none">
      <path d="M6.5 1.5L11 3.5V7C11 9.5 6.5 11.5 6.5 11.5S2 9.5 2 7V3.5L6.5 1.5Z" stroke="currentColor" strokeWidth="1.3" strokeLinejoin="round" />
    </svg>
  ),
  Ban: () => (
    <svg width="13" height="13" viewBox="0 0 13 13" fill="none">
      <circle cx="6.5" cy="6.5" r="5" stroke="currentColor" strokeWidth="1.3" />
      <path d="M3 10L10 3" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" />
    </svg>
  ),
  Check: () => (
    <svg width="13" height="13" viewBox="0 0 13 13" fill="none">
      <path d="M2.5 6.5L5 9L10.5 3" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  ),
};

const methodColors: Record<string, { bg: string; text: string }> = {
  GET: { bg: "#f0fdf4", text: "#16a34a" },
  POST: { bg: "#eff6ff", text: "#1d4ed8" },
  PUT: { bg: "#fffbeb", text: "#b45309" },
  PATCH: { bg: "#fefce8", text: "#a16207" },
  DELETE: { bg: "#fef2f2", text: "#dc2626" },
};

export function EndpointTag({ path }: { path: string }) {
  const [method, ...rest] = path.split(" ");
  const mc = methodColors[method] ?? { bg: "var(--muted)", text: "var(--muted-foreground)" };
  return (
    <span
      style={{
        display: "inline-flex",
        alignItems: "center",
        border: "1px solid var(--border)",
        borderRadius: 6,
        overflow: "hidden",
        fontSize: 10,
        fontFamily: "var(--font-mono)",
      }}
    >
      <span style={{ padding: "2px 6px", background: mc.bg, color: mc.text, fontWeight: 700 }}>{method}</span>
      <span style={{ padding: "2px 8px", background: "var(--muted)", color: "var(--muted-foreground)" }}>{rest.join(" ")}</span>
    </span>
  );
}
