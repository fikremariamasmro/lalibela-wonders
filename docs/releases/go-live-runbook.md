# Go-live runbook: from the v1 site on Vercel to our servers

How `lalibelawonderstours.com` moves from the v1 site (Vercel) to the platform (tours site, shop, media, portal) on our
own servers. It applies [Docker and Deployment](../standards/docker-and-deployment.md),
[Environments](../standards/environments.md) and [CI/CD](../standards/ci-cd.md); read those for the details of each step.

## Where things are (checked 2026-12-05)

| | |
|---|---|
| Registrar | NameSilo (renews 2027-04-28) |
| DNS (nameservers) | `ns4.zergaw.com`, `ns5.zergaw.com` (moved from Vercel's on 2026-12-05) |
| Test server | `196.188.249.105`: `test`, `portal-test`, `shop-test`, `media-test`, `files-test` |
| Production server | `196.189.119.52`: the apex, `www`, `portal`, `shop`, `media`, `files` |
| API | No public host, by design: the apps reach it inside Docker; imports use an SSH tunnel |
| Pictures | On each server's disk, served on `files` / `files-test` ([ADR 0014](../architecture/decisions/0014-images-and-object-storage.md)) |
| Email on the domain | None yet: no MX, SPF, DKIM or DMARC records |

**Check before anything else.** On 2026-12-05 the Zergaw nameservers didn't answer queries from outside Ethiopia
(timeouts), and public resolvers still served Vercel's old answers from cache. When those expire (up to 48 hours),
the domain resolves only where Zergaw's nameservers can be reached. From a machine outside Ethiopia:
`dig +short lalibelawonderstours.com @ns4.zergaw.com` must return `196.189.119.52`. If it times out, ask Zergaw to
open their nameservers to the internet (UDP and TCP port 53), or host the zone elsewhere (NameSilo's own DNS is free).
Also, the apex and `www` now point at the production server, which serves nothing yet: until step 17, set them back to
Vercel (`A @ 216.198.79.1`, `CNAME www cname.vercel-dns.com`) so v1 keeps answering.

## Phase A: email and keys (once, before any environment sends mail)

1. **Zoho Mail** on the domain: create `hello@`, `bookings@`, `shop@` and `no-reply@`. In the Zergaw DNS panel add
   Zoho's **MX** records, **SPF** (`TXT @ v=spf1 include:zoho.com ~all`), **DKIM** (the TXT Zoho generates) and **DMARC**
   (`TXT _dmarc v=DMARC1; p=none; rua=mailto:hello@lalibelawonderstours.com`; tighten to `quarantine` after a month of
   clean reports). Without these, order and booking emails land in spam.
2. **Optional, recommended:** a `CAA` record `0 issue "letsencrypt.org"`, so only Let's Encrypt may issue certificates.
3. **Turnstile** (Cloudflare account only; the DNS doesn't need to be there): one widget per environment listing its
   hosts; production's site key and secret go in production's `ENV_FILE` (test uses Cloudflare's test keys).
4. **Web Push**: `node scripts/generate-vapid-keys.mjs`, one pair for test and one for production.
5. **GitHub**: the repository's Actions minutes are limited; CI builds each commit once and master reuses staging's
   images ([CI/CD](../standards/ci-cd.md#keeping-within-the-actions-minutes)).

## Phase B: the test environment (196.188.249.105)

6. **Server**: register the GitHub runner with the label `test`, create `DEPLOY_DIR`, install nginx and certbot
   ([one-time setup](../standards/docker-and-deployment.md#one-time-setup-per-environment)). Host ports 68xx must be free
   (`deploy.yml` checks).
7. **Certificates and nginx** (HTTP challenge: the records already point here):
   ```sh
   sudo mkdir -p /var/www/certbot
   sudo certbot certonly --webroot -w /var/www/certbot --cert-name lw-test -d test.lalibelawonderstours.com \
     -d portal-test.lalibelawonderstours.com -d shop-test.lalibelawonderstours.com \
     -d media-test.lalibelawonderstours.com -d files-test.lalibelawonderstours.com
   sudo apt install apache2-utils && sudo htpasswd -c /etc/nginx/lalibela-test.htpasswd preview   # a password to share with Dave
   bash scripts/deploy/nginx-sites.sh --domain lalibelawonderstours.com --suffix -test --ports 68 --cert-name lw-test \
     --basic-auth /etc/nginx/lalibela-test.htpasswd | sudo tee /etc/nginx/conf.d/lalibela-wonders-test.conf
   sudo install -m 644 scripts/deploy/lalibela-proxy.conf /etc/nginx/lalibela-proxy.conf
   sudo nginx -t && sudo systemctl reload nginx
   ```
   (Before the first certificate, nginx needs a plain port-80 site serving `/var/www/certbot`, or use
   `certbot certonly --standalone` with nginx stopped for a minute.)
8. **GitHub** → Settings → Environments → `test`: variable `DEPLOY_DIR`, secret `ENV_FILE` (the filled-in
   `.env.production.example`: `LW_ENVIRONMENT=test`, the `-test` addresses, `COOKIE_DOMAIN` empty, `INDEXNOW_KEY` empty).
   Then `git push origin dev:staging`: CI checks and builds, and the deploy runs on the server.
9. **Content**, through a tunnel (`ssh -N -L 16802:127.0.0.1:6802 <user>@196.188.249.105`): run `import-resources`,
   `import-catalog`, then `import-content` with `--api http://localhost:16802` (each script's README). In the portal,
   set the payment instructions for tours and the shop, the shop's shipping rates and the products.
10. **Checks**: `scripts/smoke/run-all.sh`; `PREVIEW_AUTH=preview:<password>` in `backup.env` for `server-check.sh`;
    a booking and a shop order end to end (emails arrive at `EMAIL_DEV_RECIPIENT`); upload a picture and open its WebP on
    `files-test`; the v1 addresses (`/tours/<slug>`, `/destinations/<slug>`, `/about`, `/contact`, `/book`) answer 301 to
    their new pages; install the portal on a phone. **Dave signs off.**

## Phase C: production (196.189.119.52)

11. **Server**: as step 6, runner label `production`.
12. **The new hosts first.** `portal`, `shop`, `media` and `files` don't exist on v1, so they can go live before the
    cut-over: certificate for them alone (`--cert-name lw-prod-apps`), then nginx (step 15's command).
13. **GitHub** environment `production` (required reviewer): `DEPLOY_DIR`, and `ENV_FILE` with
    `LW_ENVIRONMENT=production`, `SEED_MODE=System`, the production addresses, `COOKIE_DOMAIN=.lalibelawonderstours.com`,
    real Turnstile keys, the Zoho password and `INDEXNOW_KEY` (`openssl rand -hex 16`).
14. `git push origin staging:master` (a fast-forward: CI only tags staging's images) and approve the deploy.
15. **Production content**: the same imports as step 9 through a tunnel to port `26802`; payment instructions; products;
    shipping rates. Check the tours site before anyone sees it:
    `curl --resolve lalibelawonderstours.com:443:196.189.119.52 -k https://lalibelawonderstours.com/en`.
16. **The day before**: lower the TTL of the apex and `www` records to 5 minutes.
17. **Cut-over** (a quiet hour, Ethiopian evening): point the apex and `www` at `196.189.119.52`, then issue the
    certificate with all hosts and regenerate the sites:
    ```sh
    sudo certbot certonly --webroot -w /var/www/certbot --cert-name lw-prod -d lalibelawonderstours.com \
      -d www.lalibelawonderstours.com -d portal.lalibelawonderstours.com -d shop.lalibelawonderstours.com \
      -d media.lalibelawonderstours.com -d files.lalibelawonderstours.com
    bash scripts/deploy/nginx-sites.sh --domain lalibelawonderstours.com --ports 68 --www --cert-name lw-prod \
      | sudo tee /etc/nginx/conf.d/lalibela-wonders.conf
    sudo nginx -t && sudo systemctl reload nginx
    ```
    Within minutes: the new site answers; `www` redirects to the apex; the v1 addresses answer 301; `server-check.sh`
    is green.
18. **After**:
    - Search Console (Domain property, DNS-verified with a TXT record): submit the sitemaps of the tours site, the shop
      and media;
    - IndexNow: check `https://lalibelawonderstours.com/indexnow-key.txt` shows the key, then
      `bash scripts/seo/indexnow-submit.sh` in the deploy directory (the worker sends changes from then on);
    - Bing Webmaster (import from Search Console);
    - the cron jobs (offsite backup, server check);
    - release notes `docs/releases/v1.0.0.md`.
19. **Rollback** for the first week: point the apex back to `216.198.79.1` and `www` to `cname.vercel-dns.com` (Vercel
    still serves v1). After a quiet week, remove the domain from the Vercel project and archive the `website` repository.
