# Module Name

## Purpose
The business capability in plain language: who uses it and what outcome it supports.

## Scope
In scope:
- Capability 1

Out of scope:
- Capability owned by another module (name it)

## Ownership
- Module code: `<module-code>`
- API project: `api/src/LalibelaWonders.Modules.<ModuleName>`
- Admin feature: `apps/admin/src/features/<module-code>`
- Public surface: `apps/<web|shop|media>/src/features/<module-code>` (or none)
- Postgres schema: `<module-code>`
- Owner: TBD
- Status: planned | in-progress | production

## Module Rules
- References only `LalibelaWonders.Shared`; talks to other modules through Shared contracts.
- Business logic lives in command/query handlers, not in endpoint lambdas or entities.
- Every handler checks its permission (queries too); every command writes an audit row in the same save.
- Side effects (notifications, revalidation) are staged in the outbox in the same save.
- All user-facing text exists in every launch locale (en, de, fr; am and it from Phase 3).

## Documents
- [Domain Model](domain-model.md)
- [Data Model](data-model.md)
- [API Reference](api-reference.md)
- [Permissions](permissions.md)
- [Workflows](workflows.md)
- [Changelog](changelog.md)
