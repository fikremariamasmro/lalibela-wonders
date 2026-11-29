# Current Site Audit (v1)

Reviewed 29 Nov 2026 at commit `276280d` of the v1 `website` repository (`../website`); file paths below are in that repo. The v1 site is a Next.js 16 brochure with JSON content
in `src/content/{en,de,fr}`, a client-side language switch, and one email API route. It looks good
and its content is worth keeping, but it cannot grow into the platform. It is **not patched**:
it stays live unchanged until the rebuilt platform replaces it at the end of Phase 1
([ADR 0001](../architecture/decisions/0001-follow-branapay-conventions.md)). Each finding below is a
requirement the rebuild must meet.

## Defects (confirmed in code)

| # | Finding | Impact | Where | Rebuild requirement |
|---|---|---|---|---|
| 1 | `metadataBase`, canonical, sitemap, robots and JSON-LD all use `lalibelawonders.com`, not the live `lalibelawonderstours.com` | Google is told the real pages are on another domain | `src/app/layout.tsx:18`, `src/app/sitemap.ts:6`, `src/app/robots.ts:10` | One canonical host from `site-config`; old domain 301s (ADR 0006) |
| 2 | `[slug]` pages read `params.slug` synchronously; Next 16 removed synchronous access (`params` is a Promise) | Detail pages can't resolve their tour/destination; metadata falls back to "Not Found" | `src/app/tours/[slug]/page.tsx`, `src/app/destinations/[slug]/page.tsx` | Async `params` everywhere (Next 16); `next typegen` types |
| 3 | Language is React state (`LanguageContext`), not URLs; hreflang points to `/?lang=de` which doesn't exist; every page is a `"use client"` wrapper | German and French content is invisible to search engines; all text ships as client JS | `src/components/shared/LanguageContext.tsx`, `src/app/layout.tsx` | `/[locale]/` URLs, server components (ADR 0005, frontend standard) |
| 4 | Contact API has no validation, size limit, rate limit or captcha; form values are interpolated into the email HTML unescaped | Spam and HTML injection into the inbox | `src/app/api/contact/route.ts`, `src/components/emails/ContactFormEmail.ts` | Validation, Turnstile, rate limits, encoded email templates (security standard) |
| 5 | Email sent via Gmail with an app password; `resend` installed but unused | Deliverability and a personal credential in the app | `src/app/api/contact/route.ts`, `package.json` | Zoho SMTP through the Notifications module (ADR 0010) |
| 6 | Booking form drops phone and number of travellers; its text is hard-coded English | Missing lead data; untranslated page | `src/app/book/BookClient.tsx` | Bookings module captures all fields; all text from messages |
| 7 | Tours use `Service` schema with "custom pricing"; no `TouristTrip`, `Offer`, `FAQPage`, `BreadcrumbList` | No rich results; weak AI understanding | `src/app/tours/[slug]/page.tsx` | JSON-LD builders per page type (SEO standard) |
| 8 | Open Graph image is the logo; Google verification is a placeholder string | Poor link previews; Search Console not verified | `src/app/layout.tsx` | Per-page OG photo; Search Console Domain property |
| 9 | No security headers or CSP, no `poweredByHeader: false`, no health endpoint | Weak baseline; nothing for uptime checks | `next.config.ts` | `web-security` headers and CSP; `/health` on every app |
| 10 | No Docker, CI, tests, PWA manifest, legal pages, cookie consent | No safe way to change or deploy | — | Full CI/CD, Docker, tests, PWA, legal pages, consent |
| 11 | Images are unoptimised JPEGs in `public/resource` (8.3 MB), referenced by path in JSON | Slow on Ethiopian mobile data; editing needs a deploy | `public/resource/**` | Media module variants, managed in admin (ADR 0004) |
| 12 | Loose typing (`any` translations), duplicated Navbar/Footer per page | Hard to maintain | `src/components/shared/*` | Generated API types; shared chrome in `packages/ui` |

## Business inconsistencies (Phase 0, no code)
- Phone differs: site shows +251 92 196 3678, Google and Facebook show 091 047 4695. Pick one business number, one WhatsApp number and a domain email (e.g. `hello@lalibelawonderstours.com`).
- Google Business Profile address reads "Lalibela, Addis Ababa 1000"; it must be Lalibela, Amhara.
- Footer links a YouTube channel that isn't active.
- No prices, privacy policy, terms or cancellation policy.

## What we keep
- Brand: colours, Playfair Display + Open Sans, warm earth palette ([brand guideline](../standards/brand-guideline.md)).
- Copy and itineraries in `src/content/{en,de,fr}/*.json` — imported as seed data for Catalog and Content.
- Card, hero, testimonial and CTA designs (as visual reference; rebuilt in `packages/ui`); the animation personality (staggered, smooth reveals).
- Images in `public/resource/**` — imported through the media pipeline with real alt text.

## Migration
Every v1 URL (`/tours/<slug>`, `/destinations/<slug>`, `/about`, `/contact`, `/book`) gets a 301
to its `/en/...` equivalent via the Content module's redirect table, so existing links and any
indexed pages keep working.
