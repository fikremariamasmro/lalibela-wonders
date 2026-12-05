# PWA and Responsiveness Standard

## Both apps
- `app/manifest.ts` (dynamic, so a test deployment's installed app is labelled `TEST`), theme colour from brand tokens.
- Icons from `node scripts/brand/icons.mjs` (the gold cross on brand brown) into each app's `public/icons/`:
  `icon-192.png`, `icon-512.png` and `icon.svg` (any), `maskable-512.png` (cross inside the 80% safe zone),
  `apple-touch-icon.png` (180, full-bleed: iOS rounds it), `badge-96.png` (white on transparent, Android's
  notification badge) and `favicon-32.png`. The layouts' `metadata.icons` point at the favicon and the Apple icon.
- Hand-written `public/sw.js`, versioned cache name, ported from BranaPay's portal worker:
  - navigations always go to the network; on failure, serve `/offline.html` (localized minimal page);
  - only fingerprinted `/_next/static/*`, fonts and icons are cached (cache-first);
  - API calls, `/api/*`, cart and checkout are never cached;
  - old caches deleted on activate; `skipWaiting` + `clients.claim`.
- Registered only in production builds; CSP allows `worker-src 'self'` and `manifest-src 'self'`.

## Public apps (`web`, `shop`, `media`)
- Each app has its own manifest (name "Lalibela Wonders", "Lalibela Wonders Shop", "Lalibela Wonders Stories") and service worker scoped to its host.
- Installable but not pushed; no install prompt UI. The goal is speed and an offline fallback.
- Mobile first at 360 px; breakpoints `sm 640`, `md 768`, `lg 1024`, `xl 1280`.
- Sticky bottom bar on tour and product pages on mobile: Book / Add to cart + WhatsApp.
- 16 px base text, 44 px minimum touch targets, no horizontal scroll at 320 px.
- Images sized per breakpoint (`sizes`), AVIF/WebP, lazy below the fold.

## `apps/admin` (staff): an app on the phone and the computer
- **Manifest:** standalone, any orientation, `launch_handler` focusing the open window instead of a second one,
  shortcuts on the icon's long-press menu (shop orders, bookings, enquiries, notifications), and screenshots
  (`public/screenshots/phone.png` 780x1688, `desktop.png` 1280x800) for Android's and desktop Chrome's richer install
  sheet. Test's installed app is named "LW Admin TEST".
- **iPhone and iPad:** `appleWebApp` metadata (capable, title, status bar) and the Apple touch icon, so "Add to Home
  Screen" opens full screen with the right name and icon. Web Push works there only once installed (iOS 16.4+).
- **Install prompt** (`components/shell/install-app.tsx`), shown after sign-in: Chrome, Edge and Android get the
  browser's install dialog through `beforeinstallprompt`; iPhone and iPad get the Share, "Add to Home Screen" steps.
  Hidden once installed; "Not now" keeps it away for 30 days (`localStorage` `lw-install-dismissed`).
- **App badge:** the unread notification count shows on the installed icon (`navigator.setAppBadge`, set by the
  notification bell and by the service worker when a push arrives); cleared when everything is read.
- **Service worker** (`public/sw.js`, cache `lw-admin-vN`, bump on change): the shell's static files cache-first and
  trimmed to 300 entries; admin data and `/api/*` never cached; offline navigations get `offline.html`, which retries
  every 30 seconds.
- **Web Push**: staff opt in per device; the subscription is stored in Identity; the service
  worker shows notifications and opens the linked page on click; unsubscribed on logout.
  VAPID keys from the environment.
- Usable one-handed on a phone: enquiry inbox, quote, booking status, order status, photo upload
  from the camera roll.
- Session refresh in the background; no admin data cached by the service worker.
