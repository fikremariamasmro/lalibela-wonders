# Content

## Purpose
Everything editorial that isn't a tour or product: static pages, answer-first guide pages,
stories (Phase 3), the media kit, site settings and redirects. Powers `apps/media` and the
content pages of `apps/web`.

## Scope
In scope:
- Pages (about, FAQ, legal), guide pages, stories (articles, video stories with transcripts), media kit with audience figures
- Site settings: business name, phone, WhatsApp, email (one source for every page and JSON-LD), social links, opening hours, address and geo
- Redirects (v1 URLs, slug changes, cross-app moves), `llms.txt` data
- Newsletter subscribers and sequences (Phase 3)

Out of scope:
- Tours and destinations (Catalog), products (Shop), images (Media)

## Ownership
- Module code: `content` · API: `api/src/LalibelaWonders.Modules.Content` · Admin: `apps/admin/src/features/content` · Public: `apps/web` (pages, guides), `apps/media` (stories, media kit) · Schema: `content`
- Phase: 1.2 (pages, settings, redirects, guides), 3 (stories, media kit, newsletter) · Status: planned

## Key entities
Page, GuidePage, Story, StoryVideo, MediaKit, SiteSettings, SocialProfile, Redirect, Subscriber.
