# Lalibela Wonders

The platform for Lalibela Wonders: tours and travel (`lalibelawonderstours.com`), the online
shop (`shop.`), stories and media (`media.`), and the staff admin (`admin.`), on a .NET 10 API,
a worker and PostgreSQL. Built on BranaPay's conventions, without multi-tenancy.

Start with [docs/README.md](docs/README.md) and the [implementation plan](docs/implementation-plan.md).

## Run it locally

```bash
cp .env.example .env
docker compose up --build
```

| Service | Address |
|---|---|
| Tours site | http://localhost:7203 |
| Shop | http://localhost:7204 |
| Stories and media | http://localhost:7205 |
| Admin | http://localhost:7206 |
| API (Scalar reference at `/scalar`) | http://localhost:7202 |
| Local mailbox (Mailpit) | http://localhost:7225 |

Hot reload, tests and the three environments (development, test, production):
[docs/standards/environments.md](docs/standards/environments.md).

```bash
cd api && dotnet build LalibelaWonders.slnx && dotnet test LalibelaWonders.slnx   # API (integration tests need Docker)
pnpm install && pnpm check:messages && pnpm lint && pnpm typecheck && pnpm test    # web workspace
```

## Layout

`api/` (.NET solution: Shared kernel, API host, worker, tests) · `apps/` (web, shop, media, admin) ·
`packages/` (ui, site-config, web-security) · `scripts/` (deploy, smoke, checks) · `docs/`.

References (read-only): the v1 site in `../website`, the photo library in `../resource`, and the BranaPay repository.
