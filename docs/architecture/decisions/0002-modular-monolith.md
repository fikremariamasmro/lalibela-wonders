# 0002 One .NET modular monolith; each module owns its entities, DbContext and schema

**Status:** Accepted, 2026-11-29

## Context
One small team, one database, moderate traffic. Microservices would multiply deployment and
consistency work; an unstructured monolith would tangle tours, payments and the shop.

## Decision
- One API host and one worker, built from one solution. Business code lives in
  `LalibelaWonders.Modules.<Name>` projects that reference only `LalibelaWonders.Shared`.
- Each module has its own `ModuleDbContext` subclass, entities and configurations, mapped to its
  own Postgres schema. Migrations live in the API host's single history:
  `dotnet ef migrations add <Name> --project src/LalibelaWonders.ApiHost --context AppDbContext`.
  Never ad hoc SQL in any environment.
- Modules talk through contracts in `Shared` (query interfaces and integration events), never
  through each other's DbContext. Cross-schema references are IDs plus snapshots.
- A use case that changes two modules' data saves through `IModuleUnitOfWork` so both commit in
  one transaction.
- Provider adapters (`Providers.*`) and senders (`Senders.*`) reference only Shared; modules never
  reference them.
- `tests/LalibelaWonders.ArchitectureTests` enforces all of the above.

## Consequences
- A module can later be split out if it outgrows the monolith, because its data and contracts
  are already separate.
- Reporting across modules goes through query interfaces or a read model, not cross-schema joins.
