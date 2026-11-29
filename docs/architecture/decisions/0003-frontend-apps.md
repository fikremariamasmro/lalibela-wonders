# 0003 One Next.js app per subdomain, on one design system

**Status:** Accepted, 2026-11-29

## Context
The platform has three public divisions (tours, shop, media) and a staff admin. BranaPay runs one
Next.js app per product surface (portal, link, scanner, website) on shared packages, each
deployed on its own host. The public sites must be fast on Ethiopian mobile data, fully readable
by crawlers and carry a strict CSP; the admin is an authenticated tool Dave mostly uses from his phone.

## Decision
Four apps in `apps/`, each its own image and host ([ADR 0006](0006-subdomain-apps.md)):

| App | Host | What it serves |
|---|---|---|
| `apps/web` | `lalibelawonderstours.com` | Tours, destinations, festivals, custom trip builder, about, contact, FAQ, guide pages, legal |
| `apps/shop` | `shop.lalibelawonderstours.com` | Shop home, categories, products, cart, checkout, order tracking, shipping and returns |
| `apps/media` | `media.lalibelawonderstours.com` | Stories, video library, galleries, media kit, partnerships |
| `apps/admin` | `admin.lalibelawonderstours.com` | Staff PWA for every module; always `noindex` |

- Public apps: server components by default; client components only for interaction (filters,
  gallery, booking form, cart). Static generation with cache tags and on-demand revalidation from
  the worker. Page-level `"use client"` wrappers, as in v1, are not allowed.
- Shared chrome in `packages/ui`: one header and footer with cross-app navigation (Tours · Shop ·
  Stories · WhatsApp), the language switcher, cookie consent, brand tokens — so the three public
  apps feel like one site.
- `packages/site-config` holds every app's public URL per environment, so cross-app links are
  absolute and correct in local, test and production.
- `apps/admin`: TanStack Query, installable PWA, Web Push; never linked from public pages.
- All four are built from one `Dockerfile.web` with `APP=web|shop|media|admin`.

## Consequences
- Four deployables; the shared Dockerfile, the CI image matrix and BranaPay's deploy script keep the cost low.
- Each app ships only its own code: the tours site never loads cart or admin code.
- Cookies that must be shared (language choice, consent) are set on `.lalibelawonderstours.com`;
  session cookies stay host-only on `admin.`.
