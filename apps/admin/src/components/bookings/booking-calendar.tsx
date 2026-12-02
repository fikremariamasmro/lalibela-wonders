"use client";

import Link from "next/link";
import { useTranslations } from "next-intl";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { party, type BookingSummary } from "@/lib/bookings";

const iso = (d: Date) => d.toISOString().slice(0, 10);
const utc = (s: string) => new Date(`${s}T00:00:00Z`);
const addDays = (d: Date, n: number) => new Date(d.getTime() + n * 864e5);
const TONE: Record<string, { bg: string; fg: string }> = {
  deposit_paid: { bg: "#e0f2fe", fg: "#075985" },
  confirmed: { bg: "#dcfce7", fg: "#166534" },
  completed: { bg: "#f1f5f9", fg: "#475569" },
  quoted: { bg: "#fef3c7", fg: "#92400e" },
  enquiry: { bg: "#ede9fe", fg: "#5b21b6" },
};

interface Segment { b: BookingSummary; from: number; to: number; lane: number; starts: boolean; ends: boolean }

/** A month of trips: each booking a bar from its first to its last day, laid out in lanes per week (Monday first). */
export function BookingCalendar({ locale, kind, month, rows, today }: { locale: string; kind: string; month: string; rows: BookingSummary[]; today: string }) {
  const t = useTranslations("bookings");
  const first = utc(`${month}-01`);
  const gridStart = addDays(first, -((first.getUTCDay() + 6) % 7));
  const nextMonth = new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 1));
  const prevMonth = new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() - 1, 1));
  const weeks: Date[] = [];
  for (let w = gridStart; w < nextMonth; w = addDays(w, 7)) weeks.push(w);
  const title = new Intl.DateTimeFormat("en-GB", { month: "long", year: "numeric", timeZone: "UTC" }).format(first);
  const dayNames = Array.from({ length: 7 }, (_, i) => new Intl.DateTimeFormat("en-GB", { weekday: "short", timeZone: "UTC" }).format(addDays(utc("2026-01-05"), i)));
  const href = (m: Date) => `/${locale}/travel/${kind}?view=calendar&month=${iso(m).slice(0, 7)}`;

  const segmentsFor = (weekStart: Date): Segment[] => {
    const weekEnd = addDays(weekStart, 6);
    const items = rows.filter((b) => b.startDate).map((b) => ({ b, s: utc(b.startDate!), e: utc(b.endDate ?? b.startDate!) }))
      .filter((x) => x.s <= weekEnd && x.e >= weekStart).sort((a, z) => a.s.getTime() - z.s.getTime());
    const lanes: number[] = [];
    return items.map(({ b, s, e }) => {
      const from = Math.max(0, Math.round((s.getTime() - weekStart.getTime()) / 864e5));
      const to = Math.min(6, Math.round((e.getTime() - weekStart.getTime()) / 864e5));
      let lane = lanes.findIndex((end) => end < from);
      if (lane === -1) { lane = lanes.length; lanes.push(to); } else lanes[lane] = to;
      return { b, from, to, lane, starts: s >= weekStart, ends: e <= weekEnd };
    });
  };

  return (
    <section className="flex flex-col gap-3 rounded-2xl border p-4" style={{ background: "var(--card)", borderColor: "var(--border)" }} aria-label={t("calendar.label")}>
      <header className="flex flex-wrap items-center justify-between gap-2">
        <h2 style={{ margin: 0, fontSize: 16, fontWeight: 700 }}>{title}</h2>
        <nav className="flex items-center gap-1" aria-label={t("calendar.months")}>
          <Link href={href(prevMonth)} className="lw-cal-nav" aria-label={t("calendar.previous")}><ChevronLeft className="size-4" /></Link>
          <Link href={`/${locale}/travel/${kind}?view=calendar`} className="lw-cal-nav lw-cal-today">{t("calendar.today")}</Link>
          <Link href={href(nextMonth)} className="lw-cal-nav" aria-label={t("calendar.next")}><ChevronRight className="size-4" /></Link>
        </nav>
      </header>
      <div className="lw-cal" role="grid" aria-readonly="true">
        <div className="lw-cal-head" role="row">{dayNames.map((d) => <span key={d} role="columnheader">{d}</span>)}</div>
        {weeks.map((w) => {
          const segs = segmentsFor(w);
          const lanes = Math.max(1, ...segs.map((s) => s.lane + 1));
          return (
            <div key={iso(w)} className="lw-cal-week" role="row" style={{ gridTemplateRows: `26px repeat(${lanes}, 26px) 8px` }}>
              {Array.from({ length: 7 }, (_, i) => {
                const d = addDays(w, i);
                const inMonth = d.getUTCMonth() === first.getUTCMonth();
                return (
                  <span key={i} role="gridcell" className={`lw-cal-day${inMonth ? "" : " is-out"}${iso(d) === today ? " is-today" : ""}`} style={{ gridColumn: i + 1, gridRow: `1 / span ${lanes + 2}` }}>
                    {d.getUTCDate()}
                  </span>
                );
              })}
              {segs.map((s) => {
                const tone = TONE[s.b.status] ?? TONE.completed!;
                return (
                  <Link key={`${s.b.id}-${iso(w)}`} href={`/${locale}/travel/${kind}/${s.b.id}`} className="lw-cal-bar"
                    title={`${s.b.reference} · ${s.b.name} · ${s.b.tourTitle ?? t("privateTrip")} · ${party(s.b.adults, s.b.children)} · ${t(`status.${s.b.status}`)}`}
                    style={{ gridColumn: `${s.from + 1} / ${s.to + 2}`, gridRow: s.lane + 2, background: tone.bg, color: tone.fg,
                      borderTopLeftRadius: s.starts ? 6 : 0, borderBottomLeftRadius: s.starts ? 6 : 0, borderTopRightRadius: s.ends ? 6 : 0, borderBottomRightRadius: s.ends ? 6 : 0 }}>
                    <strong>{s.b.name}</strong><span>{s.b.tourTitle ?? t("privateTrip")}</span>
                  </Link>
                );
              })}
            </div>
          );
        })}
      </div>
      <footer className="flex flex-wrap gap-3" style={{ fontSize: 12, color: "var(--muted-foreground)" }}>
        {Object.entries(TONE).filter(([k]) => kind === "bookings" ? ["deposit_paid", "confirmed", "completed"].includes(k) : ["enquiry", "quoted"].includes(k)).map(([k, v]) => (
          <span key={k} className="inline-flex items-center gap-1.5"><span aria-hidden style={{ width: 12, height: 12, borderRadius: 3, background: v.bg, border: `1px solid ${v.fg}33` }} />{t(`status.${k}`)}</span>
        ))}
        <span>{t("calendar.count", { count: rows.length })}</span>
        {rows.some((b) => !b.startDate) ? <span>{t("calendar.undated")}</span> : null}
      </footer>
    </section>
  );
}
