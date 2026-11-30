# Data Model

Tables live in the Postgres schema `identity`, with snake_case names.

## Tables

| Table | Purpose | Key Constraints |
|---|---|---|
| `users` | Staff users | PK `id`; unique `normalized_email`; `password_hash` not null; `two_factor_method` (`authenticator`, `email`) nullable; `two_factor_secret` (Data Protection-protected, authenticator only) nullable; `two_factor_enabled_at_utc` nullable; `email_code_hash` (sha256 of the current emailed code) and `email_code_expires_at_utc` nullable; `failed_attempts` int; `locked_until_utc` nullable; `is_active`; `security_version` int; `last_sign_in_at_utc`; `row_version` concurrency token |
| `user_roles` | Roles held | PK (`user_id`, `role_code`); FK `user_id` → `users` cascade; `role_code` in the code-defined set |
| `recovery_codes` | Second-factor fallback | PK `id`; FK `user_id`; `code_hash`; `used_at_utc` nullable |
| `refresh_tokens` | Session chains | PK `id`; unique `token_hash`; FK `user_id`; `family_id`; `created_at_utc`; `expires_at_utc`; `family_expires_at_utc`; `used_at_utc`; `revoked_at_utc`; `revoke_reason`; `user_agent`; `ip_address` |
| `one_time_tokens` | Invitations and password resets | PK `id`; unique `token_hash`; FK `user_id`; `purpose` (`invitation` / `password_reset`); `expires_at_utc`; `used_at_utc` |
| `push_subscriptions` | Web Push endpoints | PK `id`; FK `user_id`; unique `endpoint`; `p256dh`; `auth`; `family_id` (device session); `created_at_utc` |

## Standard Columns
- `id` uuid v7, `created_at_utc`, `updated_at_utc` where rows change.
- Token values are never stored: only `SHA-256` hashes of 32 random bytes (base64url in transit).

## Indexing
- `users(normalized_email)` unique.
- `refresh_tokens(token_hash)` unique; `refresh_tokens(user_id, revoked_at_utc)`; `refresh_tokens(family_id)`.
- `one_time_tokens(token_hash)` unique; `one_time_tokens(user_id, purpose)`.
- `push_subscriptions(user_id)`.

## Retention
- Used or expired refresh tokens and one-time tokens are deleted by the worker after 30 days.
