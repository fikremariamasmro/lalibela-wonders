import type { CSSProperties } from "react";

/** The Lalibela Wonders roundel (Bete Giyorgis at sunset in Ethiopia's colours), cut to a circle.
 * Served by every app from /brand/logo-{64,128,256}.png (copied from packages/ui/assets). */
export function BrandMark({ size = 36, title = "Lalibela Wonders", className, style }: { size?: number; title?: string; className?: string; style?: CSSProperties }) {
  const file = size <= 32 ? 64 : size <= 64 ? 128 : 256;
  return (
    // eslint-disable-next-line @next/next/no-img-element -- a small fixed brand image; next/image adds nothing here
    <img src={`/brand/logo-${file}.png`} alt={title} width={size} height={size} className={className}
      style={{ width: size, height: size, borderRadius: "50%", flex: "none", ...style }} />
  );
}

/** The mark with the name beside it, in the display face. `tone` picks the text colour for light or dark grounds. */
export function BrandLockup({ size = 36, tone = "dark", subtitle }: { size?: number; tone?: "dark" | "light"; subtitle?: string }) {
  return (
    <span style={{ display: "inline-flex", alignItems: "center", gap: 10 }}>
      <BrandMark size={size} title="" />
      <span style={{ display: "flex", flexDirection: "column", lineHeight: 1.15 }}>
        <span className="lw-display" style={{ fontSize: Math.round(size * 0.46), color: tone === "light" ? "#ffffff" : "var(--lw-primary)" }}>
          Lalibela <span style={{ color: "var(--lw-accent)" }}>Wonders</span>
        </span>
        {subtitle ? <span style={{ fontSize: 10, letterSpacing: "0.06em", textTransform: "uppercase", opacity: 0.75, color: tone === "light" ? "#eadfce" : "var(--muted-foreground)" }}>{subtitle}</span> : null}
      </span>
    </span>
  );
}
