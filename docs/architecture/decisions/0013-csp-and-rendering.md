# 0013 Public pages render once at run time and are cached; only the admin uses a per-request CSP nonce

**Status:** Accepted, 2026-11-29

## Context
BranaPay gives every page a per-request script nonce. Next.js can add a nonce only to pages it
renders per request, which turns off static generation and CDN caching
(`node_modules/next/dist/docs/01-app/02-guides/content-security-policy.md`). The public apps need
to be fast on Ethiopian mobile data ([ADR 0003](0003-frontend-apps.md)). Their content and public
URLs exist only in the running deployment: the API isn't reachable while an image builds, and one
image serves both test and production.

## Decision
- **Public apps (`web`, `shop`, `media`):** pages are statically generated **on their first
  request at run time** and then cached. Every `[locale]` segment exports an empty
  `generateStaticParams()` with `dynamicParams = true`, and the worker revalidates pages by cache
  tag when content changes. Nothing that varies per deployment is baked into a build.
- **Their CSP is static**, set in `next.config.ts` from `@lalibela/web-security`:
  `script-src 'self' 'unsafe-inline'` (Next.js inlines its bootstrap), no `unsafe-eval` in
  production builds, `frame-ancestors 'none'`, `object-src 'none'`, `form-action 'self'`, and only
  named extra origins (Turnstile, consented analytics, the media host). These apps hold no
  sessions, render only server-side content, and refuse cross-site POSTs in `proxy.ts`.
- **Admin app:** BranaPay's strict policy. `proxy.ts` sets a fresh nonce per request, the layout
  renders per request (`connection()`), and inline scripts run only with that nonce.
- `upgrade-insecure-requests` is left out of both: the production images also run on plain
  `http://localhost` in the local stack. HSTS and Cloudflare keep the servers on HTTPS.
- Request-time APIs (`cookies()`, `headers()`, `searchParams`) aren't used in public page
  rendering. Per-visitor behaviour (language choice, consent, cart) lives in `proxy.ts`, route
  handlers or client components.

## Consequences
- The first visitor to a page after a deploy or revalidation waits for one render; everyone after is served from cache.
- Rich text from the CMS must be sanitised on save ([Security](../../standards/security.md)), because the public CSP doesn't block inline script injection on its own.
- Revisit when Next.js's hash-based CSP (experimental SRI) is stable: it would let public pages drop `'unsafe-inline'` and stay static.
