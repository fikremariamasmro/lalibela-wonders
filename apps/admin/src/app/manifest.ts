import type { MetadataRoute } from "next";
import { deploymentBadge } from "@lalibela/web-security";

// Read per request: an installed test app must say so.
export const dynamic = "force-dynamic";

/**
 * Installs the admin as an app on phones and computers (docs/standards/pwa.md): its own window and icon, shortcuts on the
 * icon's long-press menu, a second launch focusing the open window, and screenshots for Android's install sheet.
 */
export default function manifest(): MetadataRoute.Manifest {
  const badge = deploymentBadge();
  const name = "Lalibela Wonders Admin";
  return {
    id: "/",
    name: badge ? `${name} (${badge.label})` : name,
    short_name: badge ? `LW Admin ${badge.label}` : "LW Admin",
    description: "Bookings, enquiries, shop orders, content and payments for Lalibela Wonders, with notifications on this device.",
    start_url: "/en",
    scope: "/",
    display: "standalone",
    orientation: "any",
    background_color: "#FDFBF7",
    theme_color: "#6B4F3A",
    lang: "en",
    dir: "ltr",
    categories: ["business", "productivity", "travel"],
    prefer_related_applications: false,
    launch_handler: { client_mode: ["focus-existing", "auto"] },
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
      { src: "/icons/icon.svg", sizes: "any", type: "image/svg+xml", purpose: "any" },
    ],
    shortcuts: [
      { name: "Shop orders", short_name: "Orders", url: "/en/shop/orders", icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }] },
      { name: "Bookings", url: "/en/travel/bookings", icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }] },
      { name: "Enquiries", url: "/en/travel/enquiries", icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }] },
      { name: "Notifications", url: "/en/notifications", icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }] },
    ],
    screenshots: [
      { src: "/screenshots/phone.png", sizes: "780x1688", type: "image/png", form_factor: "narrow", label: "The admin on a phone" },
      { src: "/screenshots/desktop.png", sizes: "1280x800", type: "image/png", form_factor: "wide", label: "The admin on a computer" },
    ],
  };
}
