import type { ReactNode } from "react";

/** A screen's heading: the title in the display face, a line under it, and its main actions on the right. */
export function PageHeader({ title, description, actions, back }: { title: string; description?: string; actions?: ReactNode; back?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-col gap-3">
      {back}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          <h1 className="lw-display" style={{ fontSize: 26, margin: 0, color: "var(--foreground)", lineHeight: 1.2 }}>{title}</h1>
          {description && <p style={{ margin: "6px 0 0", fontSize: 13, color: "var(--muted-foreground)", maxWidth: 720, lineHeight: 1.5 }}>{description}</p>}
        </div>
        {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
      </div>
    </div>
  );
}
