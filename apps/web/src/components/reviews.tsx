import { useTranslations } from "next-intl";
import { Quote, Star } from "lucide-react";
import type { ReviewList } from "@/lib/data";

const flag = (c: string | null) => (c && /^[A-Z]{2}$/.test(c) ? String.fromCodePoint(...[...c].map((x) => 0x1f1e6 + x.charCodeAt(0) - 65)) : "");

export function Stars({ value, label }: { value: number; label: string }) {
  return (
    <span className="lw-stars" role="img" aria-label={label}>
      {[1, 2, 3, 4, 5].map((n) => <Star key={n} size={16} aria-hidden="true" className={n <= Math.round(value) ? "is-on" : undefined} />)}
    </span>
  );
}

/** What travellers wrote, approved by the team; the average and count above. Nothing shows when there are none. */
export function Reviews({ list, locale, title, showTour = false }: { list: ReviewList | null | undefined; locale: string; title: string; showTour?: boolean }) {
  const t = useTranslations("reviews");
  if (!list || list.count === 0) return null;
  const date = new Intl.DateTimeFormat(locale, { month: "long", year: "numeric" });
  return (
    <section className="lw-reviews" aria-labelledby="reviews-title">
      <div className="lw-reviews-head">
        <h2 id="reviews-title">{title}</h2>
        <p className="lw-reviews-score">
          <Stars value={list.average} label={t("average", { average: list.average.toLocaleString(locale) })} />
          <strong>{list.average.toLocaleString(locale, { minimumFractionDigits: 1 })}</strong>
          <span>{t("count", { count: list.count })}</span>
        </p>
      </div>
      <ul className="lw-review-grid">
        {list.items.map((r, i) => (
          <li key={i} className="lw-review" lang={r.locale}>
            <Quote size={22} aria-hidden="true" className="lw-review-mark" />
            <Stars value={r.rating} label={t("rated", { rating: r.rating })} />
            {r.title ? <h3>{r.title}</h3> : null}
            <p>{r.text}</p>
            <footer>
              <strong>{flag(r.country)} {r.displayName}</strong>
              <span>{showTour && r.tourTitle ? `${r.tourTitle} · ` : ""}{date.format(new Date(r.publishedAtUtc))}</span>
            </footer>
          </li>
        ))}
      </ul>
      <p className="lw-note">{t("verified")}</p>
    </section>
  );
}
