# Go-live runbook: from the v1 site on Vercel to our servers

How `lalibelawonderstours.com` moves from the v1 site (Vercel) to the platform (tours site, shop, media, admin, API)
without downtime. It applies [Docker and Deployment](../standards/docker-and-deployment.md) and
[Environments](../standards/environments.md); read those for the details of each step.

## Where things are today (checked 2026-12-05)

| | Now |
|---|---|
| Registrar | NameSilo (renews 2027-04-28) |
| DNS (nameservers) | Vercel: `ns1.vercel-dns.com`, `ns2.vercel-dns.com` |
| `lalibelawonderstours.com`, `www.` | A `216.198.79.1`, `64.29.17.65` (Vercel, the v1 site) |
| Email on the domain | None: no MX, SPF, DKIM or DMARC records |

DNS has to move to **Cloudflare** before anything else: R2 (image storage) can only serve
`img.lalibelawonderstours.com` from a zone that is on Cloudflare. Turnstile and the WAF rules live there too.

## Phase A: move DNS to Cloudflare (v1 keeps running, no downtime)

1. **Vercel** → the v1 project → Settings → Domains, and Vercel → Domains → `lalibelawonderstours.com` → DNS Records:
   write down every record. Today there are only Vercel's defaults for the apex and `www`.
2. **Cloudflare** → Add a domain → `lalibelawonderstours.com` → Free plan. Check the records it found against step 1. The apex and `www`
   must keep pointing to Vercel:
   - `A @ 216.198.79.1`, **DNS only** (grey cloud);
   - `CNAME www cname.vercel-dns.com`, **DNS only**.

   Vercel's records must not be proxied.
3. **NameSilo** → Domain Manager → the domain:
   - if DNSSEC is on, turn it off first;
   - Change Nameservers: replace the two Vercel ones with the two Cloudflare gives you.
4. Wait until Cloudflare shows the zone **Active**. That takes minutes to a few hours, at most 24. `dig +short NS lalibelawonderstours.com`
   now shows Cloudflare. The v1 site is still served by Vercel; nothing visible changed.
5. Cloudflare → SSL/TLS → mode **Full (strict)**. Then DNS → Settings → turn DNSSEC on again, and add the DS record it shows at NameSilo.

## Phase B: email, storage and keys (once, before any environment sends mail)

6. **Zoho Mail** on the domain: create `hello@`, `bookings@`, `shop@` and `no-reply@`. In Cloudflare, add Zoho's **MX**, **SPF** (`TXT @ v=spf1 include:zoho.com ~all`),
   **DKIM** (the TXT Zoho generates) and **DMARC** (`TXT _dmarc v=DMARC1; p=none; rua=mailto:hello@lalibelawonderstours.com`; tighten to
   `quarantine` after a month of clean reports). Without these, order and booking emails land in spam.
7. **R2**: buckets `lw-test` and `lw-prod` with versioning, custom domains `img.staging.` and `img.`, a WAF rule allowing only `/v/`, one
   token per bucket ([R2 steps](../standards/docker-and-deployment.md#image-storage-on-cloudflare-r2-once-per-environment)).
8. **Turnstile**: one widget for all five hosts of each environment; the production site key and secret go in production's `ENV_FILE`
   (test uses Cloudflare's test keys).
9. **Web Push**: `node scripts/generate-vapid-keys.mjs`, one pair for test and one for production.

## Phase C: the test environment (`*.staging.lalibelawonderstours.com`)

10. **Server**: register the GitHub runner with label `test`, create `DEPLOY_DIR`, install nginx and certbot
    ([one-time setup](../standards/docker-and-deployment.md#one-time-setup-per-environment)). Test and production on **one**
    server need different port prefixes (`--ports 68` for one, e.g. `69` for the other) and different compose projects.
11. **Cloudflare DNS**: `A` records for `staging`, `shop.staging`, `media.staging`, `admin.staging` and `api.staging` → the server's IP,
    **DNS only** until the certificates are issued (then they may be proxied).
12. **Certificates and nginx**:
    ```sh
    sudo certbot certonly --nginx --cert-name lw-staging -d staging.lalibelawonderstours.com -d shop.staging.lalibelawonderstours.com \
      -d media.staging.lalibelawonderstours.com -d admin.staging.lalibelawonderstours.com -d api.staging.lalibelawonderstours.com
    sudo apt install apache2-utils && sudo htpasswd -c /etc/nginx/lalibela-test.htpasswd preview   # a password to share with Dave
    bash scripts/deploy/nginx-sites.sh --base staging.lalibelawonderstours.com --ports 68 --cert-name lw-staging \
      --basic-auth /etc/nginx/lalibela-test.htpasswd | sudo tee /etc/nginx/conf.d/lalibela-wonders-test.conf
    sudo install -m 644 scripts/deploy/lalibela-proxy.conf /etc/nginx/lalibela-proxy.conf
    sudo nginx -t && sudo systemctl reload nginx
    ```
13. **GitHub** → Settings → Environments → `test`: variable `DEPLOY_DIR`, secret `ENV_FILE` (the filled-in `.env.production.example`
    with `LW_ENVIRONMENT=test`). Then `git push origin dev:staging`. CI builds the images and the deploy job runs on the server.
14. **Content**: run `import-resources`, `import-catalog`, then `import-content` against `https://api.staging.lalibelawonderstours.com`
    (each script's README). In the admin, set the payment instructions for tours and for the shop, the shop's shipping rates and the products.
15. **Checks**: `scripts/smoke/run-all.sh`; `PREVIEW_AUTH=preview:<password>` in `backup.env` for `server-check.sh`; a booking and a shop order end to end (emails arrive at `EMAIL_DEV_RECIPIENT`); upload an image
    and open its WebP; the v1 addresses (`/tours/<slug>`, `/destinations/<slug>`, `/about`, `/contact`, `/book`) answer 301 to their
    new pages. **Dave signs off.**

## Phase D: production

16. **The new hosts first.** They don't exist on v1, so they can go live before the cut-over:
    - DNS `A` records for `shop.`, `media.`, `admin.` and `api.` → the server;
    - certbot for those four.
17. **The apex and `www`** still point to Vercel, so their certificate is issued by DNS challenge:
    ```sh
    sudo apt install python3-certbot-dns-cloudflare
    # /root/.secrets/cloudflare.ini: dns_cloudflare_api_token = <token with Zone:DNS:Edit on this zone>, mode 600
    sudo certbot certonly --dns-cloudflare --dns-cloudflare-credentials /root/.secrets/cloudflare.ini \
      --cert-name lw-prod -d lalibelawonderstours.com -d www.lalibelawonderstours.com -d shop.lalibelawonderstours.com \
      -d media.lalibelawonderstours.com -d admin.lalibelawonderstours.com -d api.lalibelawonderstours.com
    bash scripts/deploy/nginx-sites.sh --base lalibelawonderstours.com --ports 68 --www --cert-name lw-prod \
      | sudo tee /etc/nginx/conf.d/lalibela-wonders.conf
    sudo nginx -t && sudo systemctl reload nginx
    ```
18. **GitHub** environment `production` (required reviewer): `DEPLOY_DIR`, and `ENV_FILE` with `LW_ENVIRONMENT=production`, `SEED_MODE=System`,
    real Turnstile keys, the Zoho password and `INDEXNOW_KEY` (`openssl rand -hex 16`; test leaves it empty). Merge `staging` into `master` and approve the deploy.
19. **Production content**: the same imports as step 14, against `https://api.lalibelawonderstours.com`; payment instructions; products;
    shipping rates. Check the site before anyone sees it:
    `curl --resolve lalibelawonderstours.com:443:<server-ip> https://lalibelawonderstours.com/en`.
20. **The day before**: in Cloudflare, set the TTL of the apex and `www` records to 5 minutes.
21. **Cut-over** (a quiet hour, Ethiopian evening): in Cloudflare, change the apex `A` record to the server's IP and `www` to
    `CNAME lalibelawonderstours.com`. Within minutes:
    - the new site answers;
    - `www` redirects to the apex;
    - the v1 addresses answer 301 (step 15's list);
    - `server-check.sh` is green.
22. **After**:
    - Search Console (Domain property, DNS-verified): submit the sitemaps of the tours site and the shop;
    - IndexNow: check `https://lalibelawonderstours.com/indexnow-key.txt` shows the key, then
      `bash scripts/seo/indexnow-submit.sh` in the deploy directory (the worker sends changes from then on);
    - Bing Webmaster;
    - the cron jobs (offsite backup, server check);
    - release notes `docs/releases/v1.0.0.md`.
23. **Rollback** for the first week: point the apex `A` record back to `216.198.79.1` (Vercel still serves v1). After a quiet week,
    remove the domain from the Vercel project and archive the `website` repository.
