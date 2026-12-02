import type React from "react";
import Link from "next/link";
import { CalendarDays, List } from "lucide-react";

/** List or calendar: a segmented switch; the address keeps the choice. */
export function ViewSwitch({ locale, kind, calendar, labels }: { locale: string; kind: string; calendar: boolean; labels: { list: string; calendar: string; view: string } }) {
  const item = (on: boolean, href: string, icon: React.ReactNode, text: string) => (
    <Link href={href} aria-current={on ? "page" : undefined} className="inline-flex items-center gap-1.5 px-3 py-1.5"
      style={{ fontSize: 12.5, fontWeight: 600, textDecoration: "none", background: on ? "var(--primary)" : "var(--card)", color: on ? "var(--primary-foreground)" : "var(--foreground)" }}>
      {icon}{text}
    </Link>
  );
  return (
    <nav aria-label={labels.view} className="inline-flex overflow-hidden rounded-lg border" style={{ borderColor: "var(--border)" }}>
      {item(!calendar, `/${locale}/travel/${kind}`, <List className="size-4" aria-hidden />, labels.list)}
      {item(calendar, `/${locale}/travel/${kind}?view=calendar`, <CalendarDays className="size-4" aria-hidden />, labels.calendar)}
    </nav>
  );
}
