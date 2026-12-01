# import-content

One-time seeding of Content from v1 through the API ([workflow](../../docs/modules/content/workflows.md#seeding-from-v1)):
the tours site's About page, its settings, and v1's addresses as redirects. It reads v1's content folder and never
writes into it, and it is safe to run again.

## Run
```sh
read -rs LW_IMPORT_PASSWORD && export LW_IMPORT_PASSWORD   # not in shell history
pnpm --filter @lalibela/import-content run import \
  --api https://api.staging.lalibelawonderstours.com \
  --email dave@lalibelawonderstours.com \
  --v1 ../website/src/content --public-email <the business email>
```
- The account needs `content.edit`, `content.publish`, `content.settings.manage` and `content.redirects.manage`: an Admin.
- `--dry-run` shows the About page's addresses, the settings and the redirects without signing in.
- Run it again after the catalog has the v1 tours and destinations: their v1 addresses then lead to their pages instead of the lists.
