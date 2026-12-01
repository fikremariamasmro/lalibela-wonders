"use client";

import { type ButtonHTMLAttributes, type ReactNode } from "react";

export type ButtonVariant = "primary" | "secondary" | "ghost" | "danger";
export type ButtonSize = "xs" | "sm" | "md";

const buttonStyles: Record<ButtonVariant, React.CSSProperties> = {
  primary: { background: "var(--primary)", color: "#fff", border: "1px solid var(--primary)" },
  secondary: { background: "var(--secondary)", color: "var(--secondary-foreground)", border: "1px solid var(--border)" },
  ghost: { background: "transparent", color: "var(--muted-foreground)", border: "1px solid var(--border)" },
  danger: { background: "#fef2f2", color: "#dc2626", border: "1px solid #fecaca" },
};

const buttonSizes: Record<ButtonSize, React.CSSProperties> = {
  xs: { padding: "3px 8px", fontSize: 11, borderRadius: 6 },
  sm: { padding: "5px 11px", fontSize: 12, borderRadius: 7 },
  md: { padding: "8px 16px", fontSize: 13, borderRadius: 8 },
};

export function Button({
  children,
  variant = "primary",
  size = "sm",
  onClick,
  disabled,
  icon,
  type = "button",
  className,
  style,
  ...attributes
}: Omit<ButtonHTMLAttributes<HTMLButtonElement>, "onClick" | "type" | "style" | "className" | "disabled" | "children"> & {
  children: ReactNode;
  variant?: ButtonVariant;
  size?: ButtonSize;
  onClick?: () => void;
  disabled?: boolean;
  icon?: ReactNode;
  type?: "button" | "submit";
  className?: string;
  style?: React.CSSProperties;
}) {
  return (
    <button
      {...attributes}
      type={type}
      onClick={onClick}
      disabled={disabled}
      className={className}
      style={{
        ...buttonStyles[variant],
        ...buttonSizes[size],
        fontWeight: 600,
        fontFamily: "var(--font-heading)",
        cursor: disabled ? "not-allowed" : "pointer",
        opacity: disabled ? 0.5 : 1,
        display: "inline-flex",
        alignItems: "center",
        gap: 5,
        transition: "all 0.15s",
        whiteSpace: "nowrap",
        ...style,
      }}
      onMouseEnter={(e) => {
        if (!disabled) (e.currentTarget as HTMLElement).style.opacity = "0.82";
      }}
      onMouseLeave={(e) => {
        (e.currentTarget as HTMLElement).style.opacity = disabled ? "0.5" : "1";
      }}
    >
      {icon && <span style={{ display: "flex", flexShrink: 0 }}>{icon}</span>}
      {children}
    </button>
  );
}
