# Changelog

## Unreleased
- 2026-12-05: Search and AI indexing. IndexNow: the worker's `seo.indexnow` job sends new and changed sitemap addresses of the three public sites every 30 minutes, production only (`INDEXNOW_KEY`, served at `/indexnow-key.txt`); `scripts/seo/indexnow-submit.sh` sends everything once at launch. Every response of a test deployment and of the admin carries `X-Robots-Tag: noindex, nofollow`; test's public sites can sit behind a password (`nginx-sites.sh --basic-auth`, `PREVIEW_AUTH` for the checks). The tours site's `llms.txt` links the shop's.
- 2026-12-01: Legal and help pages seeded by `scripts/import-content` (legal.mjs): privacy, cookies, website terms and FAQ published in English; booking terms a draft. A page not yet written in a language answers at its English address in English, as the lists already link it. Markdown gains tables and `code`.
- 2026-12-01: Part 1 built.
  - API: pages per site (standard, faq, legal, guide on travel only) with texts per locale, review status, "last updated" for legal pages, slugs with history, keyed pages, publish checks; site settings (contacts, address, map point, hours, social links, tagline per locale); redirects per site (paths or our own public sites, no chains, never over a live address; `source: v1` for the import); public read endpoints; `content.changed` revalidation. Shared `ICatalogLookup` (Catalog implements it) and `MediaImage.Scope`.
  - Admin: each module (Tours & Travel, Shop, News & Stories) has **Pages** (the shared table; an editor with structure, one tab per language with counters and the search preview, and publishing) and **Site settings** (business details; redirects in the shared table with add, change and remove).
  - `scripts/import-content`: the About page, the travel site's settings and 21 v1 redirects; re-runnable.
  - Tests: 6 integration tests (roles, a page on its own site only and in reviewed languages, former slugs, keyed pages, guide rules and own-site cover, settings checks, redirects); import library tests.
  - Not yet: the public sites render pages, settings and redirects (Phase 1.3).
- 2026-12-01: Part 1 documented (pages, guides, site settings, redirects, v1 seeding), per site: travel, shop, news.
