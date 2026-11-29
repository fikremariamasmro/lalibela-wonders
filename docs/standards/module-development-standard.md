# Module Development Standard

Adapted from BranaPay's standard; tenant and entitlement rules removed.

Every module must:

1. **Docs first.** Complete `docs/modules/<module-code>/` from `docs/modules/_module-template`
   (README, domain model, data model, API reference, permissions, workflows, changelog) and have it
   reviewed **before** the `LalibelaWonders.Modules.<Name>` project exists. A pull request that
   changes a module's code without a matching docs change fails CI.
2. Live in its own project `api/src/LalibelaWonders.Modules.<Name>`, referencing only
   `LalibelaWonders.Shared`, never another module.
3. Use CQRS-style `<Area>CommandHandlers` / `<Area>QueryHandlers` classes, one method per use
   case, injected into thin minimal-API endpoint lambdas:
   - writes in `Commands/`, reads in `Queries/`; a class never holds both;
   - a query handler changes nothing that is audited;
   - shared lookups and services live in `Infrastructure/`.
   `CqrsConventionTests` enforces this.
4. **Authorize in every handler, queries included.** Staff endpoints check the permission code
   (`caller.HasPermission(...)`); verify the 403 path with a test before calling a handler done.
   Public handlers state why they are public in `api-reference.md`.
5. **Audit** every state-changing action with `db.Audit(...)` in the same `SaveChangesAsync`. Action codes are constants in `<Module>AuditActions` and declared, with a description and an outcome, in the module's `IAuditActionCatalog`. A public command method that saves nothing worth auditing says why with `[NotAudited("…")]`. Architecture tests check all three ([Audit domain model](../modules/audit/domain-model.md#business-rules)).
6. **Own its data.** Entities, configurations and its `ModuleDbContext` subclass live in the module,
   registered with `services.AddModuleDbContext<T>()`, tables in the module's own schema. Schema
   changes are EF Core migrations in the API host's single history. Cross-module writes go through
   the other module's Shared interface and `IModuleUnitOfWork`.
7. **Side effects through the outbox:** notifications, revalidation and pings are staged in the same save.
8. **Content entities** carry `slug` (with history), `status`, `translations` (jsonb), SEO fields,
   `publishedAt`, `updatedAt`, and stage a revalidation message on publish or change.
9. **Admin surface:** a feature folder `apps/admin/src/features/<module-code>` using `packages/ui`
   and TanStack Query. No module ships an API without its admin screen in the same phase.
10. **Text in every launch locale** (interface text in `messages/*.json`, notification texts in the
    event catalogue), not as a later pass.
11. **Architecture tests** for its boundaries and handler conventions ship with the module.
12. **Comments** explain a current, non-obvious *why*. History and narrative go in the module's
    `changelog.md`, not in source.

## Per-module playbook
0. Docs from template → review.
1. Entities, configuration, migration.
2. Handlers (commands with audit and outbox, queries with permission checks).
3. Endpoints and OpenAPI; regenerate `packages/api-client`. Add the project to `HostModules` and to the restore layer of `Dockerfile.api` (and `Dockerfile.worker` if the worker runs it); `DockerfileTests` fails otherwise.
4. Unit tests (rules), integration tests (Testcontainers: constraints, migrations, 403s, idempotency), architecture tests.
5. Admin feature.
6. Public pages in the owning app (`web`, `shop` or `media`), if any, with the SEO checklist ([SEO and AI](seo-and-ai.md)).
7. Notification events and templates.
8. `changelog.md` and the module status in `docs/README.md`.

## Module folder shape

```text
LalibelaWonders.Modules.<Name>/
├─ <Name>Module.cs              # IModule: services, endpoints, permissions
├─ <Name>PermissionCodes.cs
├─ <Name>Notifications.cs       # event catalogue entries
├─ Commands/  Queries/  Contracts/  Infrastructure/
└─ Persistence/ <Name>DbContext.cs · Entities/ · Configurations/
```
