# API Standards

- **Routes:** every route is `/api/v1/<module-code>/…`. No unversioned routes. Public read routes
  sit under `/api/v1/public/<module-code>/…` so caching and rate-limit rules can target them.
- **Envelope:** every response is `ApiEnvelope` / `ApiEnvelope<T>` (`LalibelaWonders.Shared.Contracts`):
  `{ success, data?, message?, errors?, correlationId }`. Validation errors carry a field map.
  Unhandled errors go through `ApiExceptionHandler` and never leak stack traces.
- **Auth:** every state-changing endpoint requires an authenticated staff user with the
  module's permission, unless it is listed as public in the module's `api-reference.md`. Intended
  public writes: enquiry, custom trip request, newsletter sign-up, cart and checkout (order
  placement). Provider webhooks join this list when the payment gateway is integrated.
- **Public writes** require Turnstile verification (except future webhooks), are rate limited per IP,
  and take an `Idempotency-Key` header; a repeated key returns the first result.
- **Webhooks** (once a gateway exists) verify the provider's signature inside its adapter before any database write;
  the raw event is stored once by provider event id.
- **CORS:** only the four app origins of the environment, from configuration.
- **Money** is `{ amountMinor: long, currency: "USD" }`. Never floats. Amounts are computed by the
  server, never accepted from the client.
- **Pagination:** cursor-based (`?cursor=&limit=`, max 100) for lists that grow; small fixed lists
  may return all.
- **Localization:** public reads take `?locale=`; responses contain the requested locale with
  English fallback and say which locale each field came from.
- **Caching:** public reads send `Cache-Control` and `ETag`; the public apps tag their fetches
  (`tour:<id>`, `tours`, `images`, …) and are revalidated by the worker on change ([Revalidation](../standards/revalidation.md)).
- **Validation:** every command is validated (FluentValidation or explicit checks) with limits on
  string lengths and collection sizes; request bodies over 256 KB are refused except uploads.
- **OpenAPI:** the API publishes its OpenAPI document; `packages/api-client` is regenerated from it
  (`pnpm codegen:api`) and CI fails if the committed client is stale.
- **Time:** all timestamps UTC ISO 8601 (`…AtUtc`); dates without time (departure dates) are `DateOnly`.
