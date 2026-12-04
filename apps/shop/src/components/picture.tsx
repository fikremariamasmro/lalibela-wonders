import type { Image } from "@/lib/data";

/**
 * A stored image at the right size for the screen: AVIF, then WebP, then JPEG, on its average colour and blurred
 * placeholder while it loads. `sizes` says how wide it shows; `priority` for the first image a visitor sees.
 */
export function Picture({ image, locale, sizes, priority = false, className, style }: {
  image: Image | null | undefined; locale: string; sizes: string; priority?: boolean; className?: string; style?: React.CSSProperties;
}) {
  if (!image) return <span aria-hidden className={className} style={{ display: "block", background: "linear-gradient(135deg, #3b2a1c, #6B4F3A)", ...style }} />;
  const set = (format: string) => image.sources.filter((s) => s.format === format).sort((a, b) => a.width - b.width).map((s) => `${s.url} ${s.width}w`).join(", ");
  const jpeg = image.sources.filter((s) => s.format === "jpeg" || s.format === "png").sort((a, b) => a.width - b.width);
  const fallback = jpeg.find((s) => s.width >= 960) ?? jpeg[jpeg.length - 1];
  const alt = image.alt[locale] ?? image.alt.en ?? "";
  return (
    <picture className={className} style={{ display: "block", backgroundColor: image.color ?? "#6B4F3A", backgroundImage: image.placeholder ? `url("${image.placeholder}")` : undefined, backgroundSize: "cover", ...style }}>
      {set("avif") ? <source type="image/avif" srcSet={set("avif")} sizes={sizes} /> : null}
      {set("webp") ? <source type="image/webp" srcSet={set("webp")} sizes={sizes} /> : null}
      <img src={fallback?.url} srcSet={jpeg.map((s) => `${s.url} ${s.width}w`).join(", ")} sizes={sizes} alt={alt} width={image.width} height={image.height}
        loading={priority ? "eager" : "lazy"} decoding="async" fetchPriority={priority ? "high" : "auto"}
        style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }} />
    </picture>
  );
}
