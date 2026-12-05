# 0006 Shop and media are separate apps on their own subdomains

**Status:** Accepted, 2026-11-29 (decided with the product owner)

## Context
The business plan names `shop.` and `media.` addresses. The SEO plan suggested folders instead,
because Google treats a subdomain more like a separate site. The product owner chose separate apps
on subdomains, like BranaPay's apps, for independent deployment and clearer division branding.

## Decision
- Hosts: apex `lalibelawonderstours.com` (tours, `apps/web`), `shop.` (`apps/shop`), `media.`
  (`apps/media`), `admin.` (`apps/admin`), `api.` (API). `www.` and `lalibelawonders.com` 301 to the apex.
- Test environment mirrors them with a `-test` suffix (`test.`, `shop-test.`, `media-test.`, `portal-test.`,
  `files-test.`). Amended 2026-12-05: the admin's host is `portal.`; pictures are served on `files.`; the API has no
  public host (the apps reach it inside Docker).
- Each public app has its own `sitemap.xml`, `robots.txt`, `llms.txt`, manifest and canonical URLs on its own host.

## Making subdomains work for search
- **One Search Console Domain property** (DNS-verified) covers all subdomains; each sitemap is also submitted.
- **One entity:** every app emits the same `Organization` JSON-LD with one `@id`
  (`https://lalibelawonderstours.com/#organization`); shop and media pages reference it as
  `publisher`/`seller`/`provider`.
- **Strong cross-links:** shared header and footer link all three divisions; every tour links
  related products and stories, every product links the place it comes from, every story links at
  least one tour and one product. These are normal crawlable links, not script navigation.
- **Consistent hreflang per host:** each app's locale versions point to each other on the same host.
- The apex `llms.txt` lists the key pages of all three apps.

## Consequences
- Some authority is split across hosts; cross-links, the shared entity and steady content in
  `media.` offset it. Revisit if `shop.` struggles to rank after six months.
- Cart and checkout live only on `shop.`; tours booking lives only on the apex.
- nginx and Cloudflare carry five hosts per environment; TLS certificates cover them all.
