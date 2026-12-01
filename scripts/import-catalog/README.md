# import-catalog

One-time seeding of the Catalog from v1's tours and destinations through the API
([workflow](../../docs/modules/catalog/workflows.md#seeding-from-v1)). Run it after `import-resources` (it finds v1's
photos in that script's manifest for the same API) and before `import-content` (whose v1 redirects then lead to the
published tours and destinations). Safe to run again: records whose English address exists are left alone.

```sh
read -rs LW_IMPORT_PASSWORD && export LW_IMPORT_PASSWORD
pnpm --filter @lalibela/import-catalog run import --api https://api.staging.lalibelawonderstours.com \
  --email dave@lalibelawonderstours.com --v1 ../website/src/content
```
The account needs catalog edit, publish and prices permissions, and media management: an Admin.
