# Domain Model

## Entities

| Entity | Purpose | Notes |
|---|---|---|
| `AuditLog` (Shared) | One audited change | Actor (staff user id, or empty for the system, the worker or an anonymous public request), action code, entity type and id, details (JSON, personal data masked), correlation id, client IP, time. Append-only. |
| `AuditActionDefinition` (Shared) | One action code a module writes | Code, plain-language description, outcome. Declared in code by the owning module (`IAuditActionCatalog`); not stored. |
| `AuditOutcome` (Shared) | What an action means for a reader | `Success` (done or granted), `Change` (an ordinary edit), `Warning` (stopped, undone or taken away), `Critical` (failed, or needs looking into). Colour, icon and word together in the admin. |

## Action codes
- Form: `<module>.<thing>.<what_happened>`, lower snake case, three parts: `identity.user.invited`, `catalog.tour.published`, `payments.payment.confirmed`.
- The first part is the code of the module that writes it. Codes are constants in the module's `<Module>AuditActions` class and every one is declared in its catalogue.
- A code never changes meaning once released. Renaming one means a new code; old rows keep the old one, and the catalogue keeps describing it.
- An action that isn't declared (an old code, a test) shows its raw code and the outcome `Change`.

## Business Rules
- **Same save.** The audit row is added to the module's own context and saves with the change, so there is never a change without its row or a row without its change.
- **Append-only.** A database trigger refuses `UPDATE` and `DELETE` on `audit.audit_log`, for the application too. A correction is a new row.
- **Every command audits.** Each public method of a `*CommandHandlers` class writes a row, directly or through a private helper of the same class, unless it is marked `[NotAudited("why")]`. Allowed reasons: nothing is saved (a challenge is issued), or the change is the caller's own reading state (marking notifications read). Routine token rotation is not audited, but its reuse detection is.
- **Masking at write time.** Details never carry passwords, tokens, codes, full card or bank numbers, or customer contact details. They carry ids, codes, statuses and amounts. Customer names and emails appear only as the record id.
- **Who is shown.** The actor's current name and email come from Identity when the log is read. A deleted account still shows its id.

## Invariants
- Every row has an action, an entity type and an entity id. Rows from a request carry its correlation id.
- Action codes in the catalogue are unique and have three parts.

## Cross-Module Relationships

| Module | Relationship | Integration Method |
|---|---|---|
| Every module | Writes rows; declares its action codes | `ModuleDbContext.Audit(...)`; `IAuditActionCatalog` (Shared) |
| Identity | Supplies actors' names and emails | `IStaffNames` (Shared), implemented by Identity |
| Identity (team screen), later Catalog, Bookings, Payments, Shop | Link to a record's history | Admin URL `/audit?entityType=…&entityId=…` |
