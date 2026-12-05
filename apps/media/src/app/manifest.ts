import type { MetadataRoute } from "next";
import { deploymentBadge } from "@lalibela/web-security";

// Read per request: an installed test app must say so.
export const dynamic = "force-dynamic";

/** Lets the app be installed on a phone (docs/standards/pwa.md). */
export default function manifest(): MetadataRoute.Manifest {
  const badge = deploymentBadge();
  const name = "Lalibela Wonders Stories";
  return {
    id: "/",
    name: badge ? `${name} (${badge.label})` : name,
    short_name: badge ? `LW Stories ${badge.label}` : "LW Stories",
    start_url: "/en",
    scope: "/",
    display: "standalone",
    background_color: "#FDFBF7",
    theme_color: "#6B4F3A",
    lang: "en",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
      { src: "/icons/icon.svg", sizes: "any", type: "image/svg+xml", purpose: "any" },
    ],
  };
}
