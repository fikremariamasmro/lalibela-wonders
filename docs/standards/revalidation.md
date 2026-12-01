# Page Revalidation Standard

Public pages are generated on their first request and then cached ([ADR 0013](../architecture/decisions/0013-csp-and-rendering.md)).
When content they show changes, the worker tells each public app which **cache tags** changed, and
the pages using them are made again on their next visit. Nothing is rebuilt or redeployed.

## Flow
1. A module's command saves a change and, in the same transaction, stages an outbox message naming
   the tags that changed ([ADR 0008](../architecture/decisions/0008-worker-and-outbox.md)):
   Catalog stages `catalog.changed` (`{ entityType, entityId, tags }`), Media stages
   `media.asset.changed` (`{ assetId }`) when an image's texts change or its sizes are remade.
2. The worker carries the message out through that module's outbox handler, which calls Shared
   `IPageRevalidator.RevalidateAsync(tags)`.
3. The adapter (`LalibelaWonders.Senders.Revalidation`) sends `POST <app>/api/revalidate` with
   `Authorization: Bearer <REVALIDATE_SECRET>` and `{ "tags": [...] }` to every app in
   `Revalidation:Targets` (web, shop, media, on the internal Docker network), 10 seconds each.
4. Each app's route handler (`@lalibela/site-config/revalidate`) checks the secret in constant
   time, checks the tags, and calls `revalidateTag(tag, { expire: 0 })` for each.
5. The next visitor to a page that used a tag gets a freshly made page.

`{ expire: 0 }` rather than the stale-while-revalidate `"max"` profile: a price, an unpublished
tour or a cancelled departure must not be shown even once after the change. A page render is
cheap; the visitor who triggers it waits for one render.

## Tags

| Tag | Changes when |
|---|---|
| `tour:<id>`, `destination:<id>`, `festival:<id>` | That record, its texts, prices, departures or status (ids, not slugs: slugs change) |
| `tours`, `destinations`, `festivals` | Anything any list of that type shows |
| `departures` | A departure, or a festival's dates |
| `sitemap` | A record is published, unpublished, archived, restored or gets a new address |
| `images` | An image's alt text, caption or credit, or its sizes (every public page uses it) |
| `pages:<site>`, `page:<id>` | Content: a page of that site (`travel`, `shop`, `news`), its texts, FAQs, cover or status |
| `settings:<site>` | Content: that site's contact details, address, hours or social links |
| `redirects:<site>` | Content: a redirect of that site |

The public apps fetch with `publicFetch(path, tags)` (`@lalibela/site-config/public-api`):
`cache: "force-cache"` with the page's tags plus `images`. A page tags every record it shows, so a
tour page carries `tour:<id>` and the `destination:<id>` of each destination it links.

## Failures
- An app that is down or answers anything but 2xx fails the message; the outbox retries it with
  growing delays (up to 8 attempts, then failed, which the alerts watch). Sending the same tags
  again is harmless, so apps that already succeeded are simply called again.
- Without targets (a developer running only the API), the worker logs a warning and drops the
  request: there is nothing cached to refresh.
- Outside Development the worker refuses to start without `Revalidation:Secret` (at least 32
  characters, not a published value) and at least one target.
- An app without `REVALIDATE_SECRET` answers 503; a wrong secret 401; bad tags 400.

## Settings

| Where | Key | Value |
|---|---|---|
| Worker | `Revalidation__Secret` | `REVALIDATE_SECRET` |
| Worker | `Revalidation__Targets__0..2` | `http://web:3000`, `http://shop:3000`, `http://media:3000` |
| web, shop, media | `REVALIDATE_SECRET` | the same value |

`/api/revalidate` would be reachable from outside (the apps are public), which is why it needs the
secret. The worker calls the apps on the internal Docker network, so the servers' nginx
(`scripts/deploy/nginx-sites.sh`, when written) answers `/api/revalidate` with 404 on the public
hosts. Even a leaked secret only marks cached pages stale: extra renders, never wrong content.
