"use client";

import Link from "next/link";
import { type CSSProperties, type ReactNode } from "react";

function Sparkline({ data, color, fill }: { data: number[]; color: string; fill?: string }) {
  const w = 80;
  const h = 32;
  const min = Math.min(...data);
  const max = Math.max(...data);
  const range = max - min || 1;
  const pts = data.map((v, i) => {
    const x = (i / (data.length - 1)) * w;
    const y = h - ((v - min) / range) * (h - 4) - 2;
    return `${x},${y}`;
  });
  const polyline = pts.join(" ");
  const area = `0,${h} ${polyline} ${w},${h}`;
  const [lastX, lastY] = pts[pts.length - 1].split(",");

  return (
    <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} fill="none">
      {fill && <polygon points={area} fill={fill} opacity="0.18" />}
      <polyline points={polyline} stroke={color} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" fill="none" />
      <circle cx={lastX} cy={lastY} r="2.5" fill={color} />
    </svg>
  );
}

export type StatCardColor = "blue" | "green" | "amber" | "red" | "violet" | "cyan";

const colorMap: Record<StatCardColor, { bg: string; text: string; border: string; fill: string }> = {
  blue: { bg: "color-mix(in srgb, var(--primary) 7%, transparent)", text: "var(--primary)", border: "var(--primary)", fill: "var(--primary)" },
  green: { bg: "rgba(34,197,94,0.06)", text: "#16a34a", border: "#22c55e", fill: "#22c55e" },
  amber: { bg: "rgba(245,158,11,0.06)", text: "#d97706", border: "#f59e0b", fill: "#f59e0b" },
  red: { bg: "rgba(239,68,68,0.06)", text: "#dc2626", border: "#ef4444", fill: "#ef4444" },
  violet: { bg: "rgba(139,92,246,0.06)", text: "#7c3aed", border: "#8b5cf6", fill: "#8b5cf6" },
  cyan: { bg: "rgba(14,165,233,0.06)", text: "#0284c7", border: "#0ea5e9", fill: "#0ea5e9" },
};

export function StatCard({
  label,
  value,
  delta,
  deltaUp,
  color = "blue",
  icon,
  sparkline,
  sublabel,
  onSelect,
  selected,
  href,
  renderLink,
}: {
  label: string;
  value: ReactNode;
  delta?: string;
  deltaUp?: boolean;
  color?: StatCardColor;
  icon?: ReactNode;
  sparkline?: number[];
  sublabel?: string;
  /** Makes the card a button that applies what it counts, e.g. filters the list below to those rows. */
  onSelect?: () => void;
  /** With onSelect: the list below is filtered by this card right now (pressed). */
  selected?: boolean;
  /** Makes the card a link to the page listing what it counts. */
  href?: string;
  /** Renders the link with the app's router link (client-side navigation, locale prefix). */
  renderLink?: (props: { href: string; className: string; style: CSSProperties; children: ReactNode }) => ReactNode;
}) {
  const c = colorMap[color];
  const interactive = Boolean(onSelect || href);
  const className = `stat-card relative overflow-hidden rounded-2xl transition-all duration-200 text-left w-full${interactive ? " stat-card-action cursor-pointer" : ""}`;
  const style: CSSProperties & Record<"--stat-accent", string> = {
    background: "var(--card)",
    border: "1px solid var(--border)",
    borderLeft: `3px solid ${c.border}`,
    padding: "20px 20px 18px",
    display: "block",
    color: "inherit",
    textDecoration: "none",
    font: "inherit",
    "--stat-accent": c.border,
    ...(selected ? { boxShadow: `0 0 0 2px ${c.border}` } : null),
  };

  const body = (
    <>
      <div style={{ position: "absolute", inset: 0, background: c.bg, pointerEvents: "none" }} />

      <div className="relative flex items-start justify-between gap-3">
        <div className="flex-1 min-w-0">
          <div
            style={{
              fontSize: 11,
              fontWeight: 600,
              letterSpacing: "0.07em",
              textTransform: "uppercase",
              color: "var(--muted-foreground)",
              marginBottom: 8,
            }}
          >
            {label}
          </div>

          <div
            style={{
              fontFamily: "var(--font-heading)",
              fontSize: 30,
              fontWeight: 800,
              color: "var(--foreground)",
              lineHeight: 1,
              letterSpacing: "-0.02em",
              marginBottom: 8,
            }}
          >
            {value}
          </div>

          {delta && (
            <div className="flex items-center gap-1.5">
              <span
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 3,
                  fontSize: 11,
                  fontWeight: 700,
                  padding: "2px 7px",
                  borderRadius: 20,
                  background: deltaUp ? "rgba(34,197,94,0.12)" : "rgba(239,68,68,0.12)",
                  color: deltaUp ? "#16a34a" : "#dc2626",
                }}
              >
                {deltaUp ? (
                  <svg width="8" height="8" viewBox="0 0 8 8" fill="none">
                    <path d="M4 1L7 5H1L4 1Z" fill="currentColor" />
                  </svg>
                ) : (
                  <svg width="8" height="8" viewBox="0 0 8 8" fill="none">
                    <path d="M4 7L1 3H7L4 7Z" fill="currentColor" />
                  </svg>
                )}
                {delta}
              </span>
            </div>
          )}

          {sublabel && <div style={{ fontSize: 11, color: "var(--muted-foreground)", marginTop: 4 }}>{sublabel}</div>}
        </div>

        <div className="flex flex-col items-end gap-3 flex-shrink-0">
          {icon && (
            <div
              style={{
                width: 40,
                height: 40,
                borderRadius: 12,
                background: c.bg,
                border: `1px solid ${c.border}25`,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                color: c.text,
              }}
            >
              {icon}
            </div>
          )}
          {sparkline && sparkline.length > 1 && <Sparkline data={sparkline} color={c.border} fill={c.fill} />}
        </div>
      </div>
    </>
  );

  if (href) {
    return renderLink ? <>{renderLink({ href, className, style, children: body })}</> : <Link href={href} className={className} style={style}>{body}</Link>;
  }
  if (onSelect) {
    return <button type="button" className={className} style={style} aria-pressed={selected ?? false} onClick={onSelect}>{body}</button>;
  }
  return <div className={className} style={style}>{body}</div>;
}
