# Domain Model

## Entities

| Entity | Purpose | Notes |
|---|---|---|
| User | A staff member who signs in to the admin | Email (unique, case-insensitive), full name, roles, active flag, password hash, 2FA state, failed-attempt counter and lockout end, `SecurityVersion` |
| UserRole | One role held by a user | Role codes are fixed in code (see [Permissions](permissions.md)); a user holds one or more |
| RecoveryCode | A single-use code for signing in without the second factor | 10 per user, hashed, regenerated as a set |
| RefreshToken | One link in a device session's chain of refresh tokens | Opaque random value, stored hashed; `FamilyId` groups one device session; rotation marks the old one used |
| OneTimeToken | An invitation or password-reset link | Purpose, hashed value, expiry, used-at; single use |
| SignInChallenge | The short-lived step between password and second factor | Not stored: a Data Protection-protected payload (user id, purpose, expiry 5 minutes) |
| PushSubscription | A device that accepts Web Push for this user | Endpoint, keys, user agent, linked to the device session |

## Business Rules
- **Two-factor policy per environment** (`Identity:TwoFactor`, revision 2026-11-30):
  - `required` (production, and the default): a correct password never issues tokens by itself. It yields a challenge for the second factor, or for setup if the user has none yet.
  - `optional` (test): a user without two-factor signs in with the password alone; anyone can turn it on, or off with their password, on My account. A user who has it on is always asked for it.
  - `off` (local development only): the password alone signs in, and nobody is asked for a second factor.
  The API refuses to start with `off` outside Development, and with `optional` in production.
- **Two methods:** an authenticator app (TOTP), or a 6-digit code sent by email (`Identity:EmailCodes`, on locally and on test, off in production by default). An email code lasts 10 minutes, works once, is stored only as a hash, and a new one replaces it. In production the authenticator is the only method: whoever controls a mailbox can already reset its password, so an emailed code there would add no protection.
- **Same answer for unknown email and wrong password** (and for a locked or deactivated account): "Email or password is incorrect." Timing is equalised by hashing against a dummy hash for unknown emails.
- **Lockout:** 5 consecutive failed password or code attempts lock the account for 15 minutes; a successful sign-in resets the counter. Locking raises a security alert to the user.
- **Passwords:** at least 12 characters, not containing the email's local part, not in the common-password list; stored with ASP.NET Core's `PasswordHasher` (PBKDF2), rehashed on sign-in when the format is upgraded.
- **Tokens:** access token (JWT) lives 15 minutes and carries `sub`, `name`, `email`, `perm` (permission codes) and `sv` (security version). Refresh tokens live 12 hours of inactivity and at most 7 days per device session; each use rotates to a new one.
- **Reuse detection:** presenting a refresh token that was already rotated revokes the whole family (that device session) and raises a security alert: the token was stolen or replayed. Within **30 seconds** of its rotation it is instead answered 409 `already_refreshed` without revoking anything: two requests from the same device (tabs, prefetches) refreshed at once, and the first one's tokens stand.
- **Security version:** password reset, password change, 2FA reset, deactivation and role change increment `SecurityVersion` and revoke every refresh token of the user, so all devices must sign in again; outstanding access tokens expire within 15 minutes.
- **No self-lockout:** a user can't deactivate themselves, remove their own `Admin` role, or reset their own 2FA through the team endpoints; the last active `Admin` can't be deactivated or demoted.
- **Invitations** expire after 72 hours; **password-reset links** after 30 minutes. Both are single use; a new one supersedes older unused ones of the same purpose.
- **Bootstrap:** when no user exists and `Bootstrap:Admin:Email` is set, the API creates that user with role `Admin` and the configured password, required to enroll 2FA at first sign-in. It never changes an existing user.

## Invariants
- Email is unique ignoring case (stored normalised, upper-invariant).
- A user always has at least one role.
- At least one active user holds `Admin`.
- A refresh token belongs to exactly one family; a family is revoked as a whole.

## Cross-Module Relationships

| Module | Relationship | Integration Method |
|---|---|---|
| All modules | Need the caller's identity and permissions | `Caller` (Shared) built from the access token's claims by the API host |
| All modules | Declare their permission codes and which roles hold them | `IPermissionCatalog` registrations (Shared) collected by Identity for token issue and the team screen |
| Audit | Shows staff names beside audit rows; Identity declares its action codes | Shared `IStaffNames` implemented by Identity; `IAuditActionCatalog` |
| Notifications | Sends invitation, reset and security emails; resolves staff audiences; sends Web Push | Outbox `notifications.requested`; Shared `IStaffDirectory` (users by permission, push subscriptions) implemented by Identity |
| Audit | Stores Identity's audit rows | `ModuleDbContext.Audit(...)` in the same save |
