# 0004 Content and media live in the database and object storage, not in the repo

**Status:** Accepted, 2026-11-29

## Context
In v1 every tour, price, photo and sentence is a JSON or image file in git, so every edit needs a
developer and a deploy. The resource library is 513 MB of mostly HEIC photos and will keep
growing. The owner must be able to change prices, add departures, publish stories and upload
photos himself.

## Decision
- Tours, destinations, festivals, FAQs, products, stories, pages, site settings (phone, WhatsApp,
  email, social links), redirects and SEO fields are rows in Postgres, edited in the admin.
- Every content entity has: `slug` (unique per type, history kept for 301s), `status`
  (draft/published/archived), `translations` (jsonb by locale), SEO fields (title, description,
  social image), `publishedAt`, `updatedAt`.
- Media originals and generated variants live in Cloudflare R2, referenced by asset id. The repo
  holds only brand assets (logo, icons, OG fallback) and interface text.
- Interface text (buttons, labels, errors, empty states) lives in `apps/*/messages/<locale>.json`
  and is checked for completeness in CI.
- The resource folder and v1 JSON are imported once by `scripts/import-resources` and seed
  scripts; after that, the admin is the source of truth.

## Consequences
- Pages stay static and fast through cache tags and on-demand revalidation (no per-request DB hit).
- Seed data for local development and tests is generated, not hand-copied, and contains no real
  customer data.
- Backups now include content: Postgres dumps and R2 versioning are mandatory
  ([Deployment](../../standards/docker-and-deployment.md)).
