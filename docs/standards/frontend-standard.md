# Front-end Standard

Applies to `apps/web`, `apps/shop`, `apps/media`, `apps/admin` and `packages/*`. Read the Next.js guide in
`node_modules/next/dist/docs/` before using an API: this is Next.js 16, which differs from older
versions (notably `proxy.ts` replaces `middleware.ts`, and `params`, `searchParams`, `cookies()`
and `headers()` are async only).

## Structure

```text
apps/web/src/
├─ app/
│  ├─ [locale]/ layout.tsx · page.tsx · tours/ · destinations/ · festivals/ · plan-your-trip/ · guides/ · about/ · contact/ · (legal)/
│  ├─ api/ revalidate/ · enquiry/ · trip-request/   # route handlers that forward to the API
│  ├─ health/route.ts · llms.txt/route.ts · manifest.ts · sitemap.ts · robots.ts
├─ components/   # app-specific composition (header, footer, booking form, gallery)
├─ features/     # per domain: tours, destinations, festivals, booking (data loaders + components)
├─ lib/          # api-server.ts, seo.ts, site.ts, currency.ts
├─ i18n/         # routing.ts, request.ts, navigation.ts
└─ proxy.ts      # createLocaleProxy (packages/site-config): locale redirect, language cookie, cross-site POST refusal, correlation id; admin adds the CSP nonce
apps/web/messages/ en.json · de.json · fr.json   (am.json, it.json in Phase 3)
```

`apps/shop` and `apps/media` have the same shape with their own routes:
`shop`: `[locale]/` home · `c/<category>` · `p/<slug>` · `cart` · `checkout` · `orders/<ref>` · `(legal)/shipping-returns`;
`media`: `[locale]/` home · `stories/<slug>` · `videos/<slug>` · `galleries/<slug>` · `media-kit` · `partner`.
Shared chrome (header with the site's own navigation, footer, language switcher, consent banner) comes
from `packages/ui`. Tours, shop and stories are separate businesses: a site's header and footer link
only to itself; a link to another site appears only in content, built from `packages/site-config`.

`apps/admin` follows the BranaPay portal shape: `app/[locale]/(auth)`, `app/[locale]/(app)`,
`features/<module-code>/`, `components/app-shell.tsx`, `sidebar.tsx`, `top-bar.tsx`, `notification-bell.tsx`, `install-app.tsx`.

## Rendering ([ADR 0013](../architecture/decisions/0013-csp-and-rendering.md))
- Public `[locale]` segments export an empty `generateStaticParams()` with `dynamicParams = true`:
  each page renders on its first request in the running deployment, then stays cached until the
  worker revalidates its tag. Never prerender content at build time (the API isn't there, and one
  image serves test and production).
- Public pages never call `cookies()`, `headers()` or read `searchParams` while rendering. Per-visitor
  behaviour lives in `proxy.ts`, route handlers or client components.
- `robots.ts`, `sitemap.ts`, `manifest.ts`, `llms.txt` and `/health` are `force-dynamic`, so they read the deployment's settings.
- The admin renders per request (`connection()`), with the nonce from `proxy.ts`.
- Interface text comes through `next-intl` without its middleware: `src/i18n/request.ts` loads
  `messages/<locale>.json` and each layout and page calls `setRequestLocale(locale)`.
- **Admin session** (BranaPay portal pattern): the admin's server holds the tokens in httpOnly
  cookies and is the only API client. Pages read the signed-in user with `requireMe()`
  (`src/lib/session.ts`, cached per request); browser actions go to the admin's own route handlers
  (`src/app/api/*`), which accept only the fields they expect (`pick`) and forward with
  `apiFetch`; `proxy.ts` refreshes the session before rendering. Tokens never reach browser script.
- Packages are `@lalibela/ui`, `@lalibela/site-config`, `@lalibela/web-security` (more as they land);
  apps consume their TypeScript source through `transpilePackages`.

## Rules
- **Server components by default.** `"use client"` only on the smallest interactive leaf
  (filters, gallery, form, cart, language menu). Pages never become client components.
- **No hard-coded text.** Every visible string comes from `messages/*.json` (interface) or the API
  (content). ESLint `i18next/no-literal-string` is on; a missing key in any locale fails CI.
- **Data:** the public apps fetch on the server through `lib/api-server.ts`, built on `publicFetch(path, tags)` from `@lalibela/site-config/public-api` ([Revalidation](revalidation.md)); no
  client-side fetching of content. `apps/admin` uses TanStack Query hooks from `packages/api-client`.
- **Types:** TypeScript strict, no `any`; API types come from the generated client only.
- **Forms:** react-hook-form + zod; the same zod schema validates in the route handler; Turnstile
  token required on public forms; success and error states announced (`aria-live`).
- **Images:** `next/image` with the media module's variants, `width`/`height` or `fill` + `sizes`,
  blur placeholder, real alt text; only the LCP image gets `priority`.
- **Links:** `Link` from `i18n/navigation` within an app so the locale is kept; cross-app links are plain absolute `<a>` from `site-config` with the current locale; external links `rel="noopener"`.
- **Styling:** Tailwind with brand tokens only; no raw hex values in components
  ([UI design system](ui-design-system.md)).
- **Motion:** Framer Motion only on the public apps, behind `prefers-reduced-motion`; animate
  opacity/transform only; nothing animates the LCP element in.
- **Accessibility:** WCAG 2.2 AA — semantic headings in order, labels on every input, focus
  visible, 44 px targets, contrast checked, keyboard-usable menus and dialogs.
- **Mobile first:** design at 360 px first; sticky Book + WhatsApp bar on tour pages and Add to cart + WhatsApp on product pages.
- **Third-party scripts** (analytics, pixels) only after consent, via `next/script` with
  `strategy="afterInteractive"` (and the nonce on admin pages).
- **Packages:** `packages/ui` has no app imports; `packages/seo` is pure functions; `packages/web-security` is plain CommonJS so `next.config.ts` can load it.

## Prices and currencies
Prices are stored and charged in US dollars. The tours site shows them through `<Amount cents>` (components/currency.tsx),
which converts with the display rates from `GET /api/v1/public/payments/rates` (cache tag `rates`) into the visitor's
currency: euros by default in German and French, US dollars otherwise, or what the visitor picked in the header
(remembered on the device). Converted amounts are marked "≈", rounded, show the dollar price on hover, and pages
that show them carry `<CurrencyNote />` ("you are charged in US dollars"). Never format a price with `Intl.NumberFormat`
directly in a page.

## Maps
Tour pages show the route (start, each night's stop, end) and destination pages their place on `RouteMap`
(components/route-map.tsx): an inline SVG of Ethiopia drawn on the server from the places' map points, with Addis
Ababa for orientation. No map service, tiles, scripts or cookies; a screen reader gets the route as the SVG title
and as the numbered list beside it. Places without a map point are left out.
