import Link from "next/link";
import type { ReactNode } from "react";

/** The form's heading in the signed-out card: the title and a line under it. */
export function AuthHeading({ title, lead }: { title: string; lead?: ReactNode }) {
  return (
    <div className="flex flex-col gap-1.5">
      <h1 className="lw-display" style={{ fontSize: 24, margin: 0, lineHeight: 1.2, textWrap: "balance", color: "var(--foreground)" }}>{title}</h1>
      {lead ? <p style={{ fontSize: 14, color: "var(--muted-foreground)", margin: 0, lineHeight: 1.55 }}>{lead}</p> : null}
    </div>
  );
}

/** A quiet text action under a form ("Forgot your password?", "Use a recovery code instead"). */
export function TextAction({ children, onClick, href, disabled }: { children: ReactNode; onClick?: () => void; href?: string; disabled?: boolean }) {
  const style = { fontSize: 13, fontWeight: 600, color: "var(--primary)", background: "none", border: 0, padding: 0, cursor: disabled ? "default" : "pointer", textAlign: "left" as const, opacity: disabled ? 0.5 : 1 };
  return href ? <Link href={href} style={style} className="hover:underline">{children}</Link>
    : <button type="button" onClick={onClick} disabled={disabled} style={style} className="hover:underline">{children}</button>;
}
