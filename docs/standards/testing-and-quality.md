# Testing and Quality Gates

## Test layers

| Layer | Tool | Covers |
|---|---|---|
| Unit (.NET) | xUnit | Domain rules: price tier selection, deposit calculation, booking status transitions, stock reservation, shipping rate by weight and zone, slug rules, template field validation |
| Architecture | `LalibelaWonders.ArchitectureTests` | Module boundaries, CQRS conventions, data ownership, provider/sender boundaries, every command audits |
| Integration | Testcontainers PostgreSQL | Every endpoint: happy path, validation errors, 403s, idempotency, payment recording rules (permission, second confirmation, overpayment), audit immutability, migrations from empty, rate limiting, security headers |
| Package unit | Vitest | `packages/seo` JSON-LD builders, `web-security` CSP, `ethiopian-calendar`, currency formatting |
| End-to-end | Playwright | Enquiry → quote → recorded deposit → confirmed, custom trip request, contact, language switch keeps the page, cross-app links, admin publish → page updates; from Phase 2: place order → recorded payment → shipped |
| Accessibility | `@axe-core/playwright` | Every page type, no serious or critical violations |
| Performance and SEO | Lighthouse CI | Thresholds in [CI/CD](ci-cd.md) |
| Smoke | `scripts/smoke/*.sh` | After every deploy against the deployed environment |
| Security | ZAP baseline, Trivy, audits | See [Security](security.md) |

Coverage target: ≥ 70% on module `Commands`, `Queries` and domain code.

## Definition of done
A change is done only when it is merged, deployed to staging, checked by a person, and:
- **Code:** reviewed by one other developer; `dotnet format` and ESLint clean; no new warnings.
- **Tests:** the layers above that apply are added or updated and pass.
- **Security:** scans pass; no high or critical vulnerabilities; no secrets.
- **SEO:** new page types meet the [SEO checklist](seo-and-ai.md#page-checklist-every-public-page-type).
- **Accessibility:** keyboard, contrast, labels and alt text checked.
- **i18n:** all text present in every launch locale; Amharic (Phase 3) checked by a native speaker.
- **Content:** prices and dates confirmed by Dave.
- **Docs:** module docs and `changelog.md` updated; ADR added or revised if a system-wide decision changed.
- **Release:** release notes written; migration tested on a copy of production data; rollback stated.

## Browser tests
`e2e/` holds Playwright tests that drive a running stack the way people do. `tests/booking-flow.spec.ts` sends an
enquiry from a German tour page (with a validation round and the searchable country list), then signs in to the admin,
makes sure payment instructions exist, sends a quote, records the deposit, waits for the worker to move the booking to
"Deposit paid" and confirms it. `tests/shop-flow.spec.ts` sets up a new published piece with stock and a zone that ships
to Germany through the staff API, then a German customer buys two on the shop (cart, a validation round, checkout),
and staff record the payment, wait for the worker to mark the order paid, tick the export checklist, pack, ship and
deliver it; the customer's order page then shows it delivered with the tracking number. It needs a ready shop photo
with a description in the media library, else it is skipped. The tests run one at a time: they share the stack's data.

```bash
docker compose up -d --build          # the stack under test
E2E_ADMIN_EMAIL=… E2E_ADMIN_PASSWORD=… pnpm e2e
```

`E2E_WEB_URL`, `E2E_SHOP_URL`, `E2E_ADMIN_URL` and `E2E_API_URL` point it at another environment (the test server before a release); without an
admin account the test is skipped. Playwright is pinned to the version whose browsers the machines already have.
A report lands in `e2e/report/` (not committed). CI runs it once the test environment has an e2e account; until
then it is run before each release.
