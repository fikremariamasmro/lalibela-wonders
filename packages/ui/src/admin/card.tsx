import { type ReactNode } from "react";

export function Card({ children, className, style }: { children: ReactNode; className?: string; style?: React.CSSProperties }) {
  return (
    <div
      className={className}
      style={{ background: "var(--card)", border: "1px solid var(--border)", borderRadius: 14, padding: 20, ...style }}
    >
      {children}
    </div>
  );
}

export function SectionHeader({ title, subtitle, action }: { title: string; subtitle?: string; action?: ReactNode }) {
  return (
    <div className="flex items-center justify-between mb-4 gap-3 flex-wrap">
      <div>
        <h2
          style={{
            fontFamily: "var(--font-heading)",
            fontWeight: 800,
            fontSize: 16,
            margin: 0,
            color: "var(--foreground)",
            letterSpacing: "-0.01em",
          }}
        >
          {title}
        </h2>
        {subtitle && <p style={{ fontSize: 11, color: "var(--muted-foreground)", margin: "2px 0 0" }}>{subtitle}</p>}
      </div>
      {action}
    </div>
  );
}

export function ProgressBar({
  value,
  max,
  color = "var(--primary)",
  size = "sm",
}: {
  value: number;
  max: number;
  color?: string;
  size?: "xs" | "sm" | "md";
}) {
  const h = size === "xs" ? 4 : size === "sm" ? 6 : 8;
  const pct = Math.min(100, max > 0 ? (value / max) * 100 : 0);
  return (
    <div style={{ height: h, background: "var(--muted)", borderRadius: h, overflow: "hidden" }}>
      <div
        style={{
          height: "100%",
          width: `${pct}%`,
          background: color,
          borderRadius: h,
          transition: "width 0.5s cubic-bezier(0.4,0,0.2,1)",
        }}
      />
    </div>
  );
}
