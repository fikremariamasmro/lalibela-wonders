# Releases

One file per production release, `vX.Y.Z.md`, written before the tag is pushed:

- **Changes:** what users and staff will notice, by app.
- **Migrations:** names, whether they are expand or contract steps, tested on a copy of production.
- **Configuration:** environment keys added or changed (and set in the `ENV_FILE` secret).
- **Rollback:** the previous tag and anything a rollback can't undo.
- **Checks:** smoke results, ZAP baseline, restore test (quarterly).

The first release is `v1.0.0`, the Phase 1 launch.

Moving the domain from the v1 site to the platform, step by step: [Go-live runbook](go-live-runbook.md).
