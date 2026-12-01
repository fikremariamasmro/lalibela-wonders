import Link from "next/link";
import { useTranslations } from "next-intl";
import { CalendarDays, MapPin, Mountain } from "lucide-react";
import type { DestinationCard as Dest, TourCard as TourItem } from "@/lib/data";
import { Picture } from "./picture";
import { Price } from "./price";

/** A tour as a card: photo, length, place, title, summary and price. */
export function TourCard({ tour, locale }: { tour: TourItem; locale: string }) {
  const t = useTranslations("tours");
  return (
    <article className="lw-tour-card">
      <Link href={`/${locale}/tours/${tour.slug}`} className="lw-tour-card-link">
        <span className="lw-tour-card-media">
          <Picture image={tour.cover} locale={locale} sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 400px" className="lw-fill" />
          <span className="lw-chip lw-chip-dark"><CalendarDays size={14} aria-hidden="true" />{t("daysNights", { days: tour.days, nights: tour.nights })}</span>
        </span>
        <span className="lw-tour-card-body">
          {tour.destinations[0] ? <span className="lw-eyebrow-dark"><MapPin size={13} aria-hidden="true" />{tour.destinations.map((d) => d.name).join(" · ")}</span> : null}
          <span className="lw-tour-card-title">{tour.title}</span>
          {tour.summary ? <span className="lw-tour-card-summary">{tour.summary}</span> : null}
          <span className="lw-tour-card-foot">
            <span className="lw-difficulty"><Mountain size={14} aria-hidden="true" />{t(`difficulty.${tour.difficulty}`)}</span>
            <Price from={tour.from} onRequest={tour.priceOnRequest} locale={locale} />
          </span>
        </span>
      </Link>
    </article>
  );
}

/** A destination as a tall photo card with its name. */
export function DestinationCard({ destination, locale }: { destination: Dest; locale: string }) {
  return (
    <Link href={`/${locale}/destinations/${destination.slug}`} className="lw-dest-card">
      <Picture image={destination.cover} locale={locale} sizes="(max-width: 640px) 100vw, 33vw" className="lw-fill" />
      <span className="lw-dest-card-shade" aria-hidden="true" />
      <span className="lw-dest-card-text">
        {destination.region ? <span className="lw-dest-card-region">{destination.region}</span> : null}
        <span className="lw-dest-card-name">{destination.name}</span>
        {destination.summary ? <span className="lw-dest-card-summary">{destination.summary}</span> : null}
      </span>
    </Link>
  );
}
