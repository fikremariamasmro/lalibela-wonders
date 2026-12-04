"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import type { Image } from "@/lib/data";
import { Picture } from "./picture";

/** The product's photos: one large, the others as thumbnails to switch to. */
export function Gallery({ images, locale }: { images: Image[]; locale: string }) {
  const t = useTranslations("product");
  const [shown, setShown] = useState(0);
  const main = images[shown] ?? null;
  return (
    <div className="lw-gallery-viewer">
      <div className="lw-gallery-main">
        <Picture image={main} locale={locale} sizes="(max-width: 960px) 100vw, 640px" priority={shown === 0} className="lw-fill" />
      </div>
      {images.length > 1 ? (
        <ul className="lw-gallery-thumbs" aria-label={t("photos")}>
          {images.map((image, i) => (
            <li key={image.id}>
              <button type="button" aria-pressed={i === shown} aria-label={t("photo", { n: i + 1, total: images.length })} onClick={() => setShown(i)}>
                <Picture image={image} locale={locale} sizes="96px" className="lw-fill" />
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
