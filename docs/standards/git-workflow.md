# Git Workflow

- **Branches:** `dev` (integration, default), `staging` (test server), `master` (production).
  Work on short-lived `feat/…`, `fix/…`, `chore/…`, `docs/…` branches from `dev`.
- **Pull requests** into `dev` only; one approval and all checks green; squash merge.
  `staging` and `master` move by fast-forward from `dev`.
- **Commits:** Conventional Commits (`feat(catalog): add price tiers`, `fix(web): await params`,
  `docs(adr): accept 0005`). Scope is the module code or app name.
- **Docs in the same pull request** as the code they describe ([docs rules](../README.md#documentation-rules)).
- **Never commit** `.env*` (except `*.example`), resource photos, customer data, or generated
  build output. `gitleaks` runs in CI.
- **Releases:** tag `vX.Y.Z` on `master` with `docs/releases/vX.Y.Z.md`.
- **The v1 `website` repo** receives no feature work; it is archived after cut-over.
