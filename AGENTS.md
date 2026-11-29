# Working in this repository

## Docs are part of the work
- Read `docs/README.md` and the relevant ADRs, standards and module docs before changing code.
- **Docs before code:** a module's `docs/modules/<code>/` folder is completed from
  `docs/modules/_module-template` and reviewed before `api/src/LalibelaWonders.Modules.<Name>` exists.
- **Docs with code:** every change to a module's behaviour, endpoints, tables, permissions or
  notifications updates that module's docs and `changelog.md` in the same change.
- A system-wide decision made during implementation gets a new ADR or a dated revision in
  `docs/architecture/decisions/` (never a silent edit of an accepted one).
- Tick items in `docs/implementation-plan.md` as they land; update module status in `docs/README.md`.

## References
- `../website` is the v1 site: a read-only reference for content, copy and design. Don't edit it, and don't copy its code.
- `../resource` holds the photo library and business plan: read-only, imported through `scripts/import-resources`, never committed.
- BranaPay (`/home/fkl21/work/brana/branapay/branapay`) is the reference for layout, CI/CD, Docker,
  security, notifications and PWA. Drop anything tenant-related (ADR 0001).

## Next.js
This is Next.js 16, not the version you know: APIs, conventions and file structure differ
(`proxy.ts`, async `params`/`searchParams`/`cookies()`/`headers()`). Read the relevant guide in
`node_modules/next/dist/docs/` before writing code, and heed deprecation notices.
