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
