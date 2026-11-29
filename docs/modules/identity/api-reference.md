# API Reference

All endpoints follow [API Standards](../../api/api-standards.md). The admin app calls them from
its server: it keeps the tokens in httpOnly, Secure, SameSite=Lax cookies on the `admin.` host
and sends `Authorization: Bearer <access token>` to the API. Browsers never hold the tokens in script.

## Admin app surface
The admin's server is the only API client for these routes. Its browser-facing route handlers
(`apps/admin/src/app/api/session/*`, `account/*`, `team/*`) forward to the endpoints below and
keep the tokens in the cookies `lw_admin_at` (access), `lw_admin_rt` (refresh) and `lw_admin_exp`
(access expiry): httpOnly, SameSite=Lax, Secure over HTTPS, host-only on `admin.`. Its `proxy.ts`
refreshes when the access token has under 2 minutes left.

## Route Groups
- Sign-in and account recovery (anonymous, rate limited `sign-in`): `/api/v1/identity`
- Own account (authenticated): `/api/v1/identity/me`
- Team management (permission-checked): `/api/v1/identity/users`, `/api/v1/identity/invitations`

## Endpoints

| Method | Route | Permission / Public | Purpose |
|---|---|---|---|
| POST | `/sign-in` | Public, `sign-in` limit | Email + password → `{ step: "two-factor" \| "enroll", challenge }` |
| POST | `/sign-in/two-factor` | Public, `sign-in` limit | `challenge` + `code` (or `recoveryCode`) → tokens |
| POST | `/two-factor/enroll` | Public, `sign-in` limit | `challenge` (enroll) → `{ secret, otpauthUri }` for the authenticator app |
| POST | `/two-factor/enroll/confirm` | Public, `sign-in` limit | `challenge` + first `code` → tokens + 10 recovery codes (shown once) |
| POST | `/refresh` | Public (the refresh token is the credential) | Rotate: old refresh token → new tokens; reuse within 30 s → 409 `already_refreshed`; later reuse revokes the session |
| POST | `/sign-out` | Public (refresh token) | Revoke this device session |
| POST | `/password-reset` | Public, `sign-in` limit | Email → always 202; emails a link if the account exists and is active |
| POST | `/password-reset/complete` | Public, `sign-in` limit | Token + new password; signs every device out |
| POST | `/invitations/accept` | Public, `sign-in` limit | Token + password → enroll challenge |
| GET | `/me` | Authenticated | Own profile, roles, permission codes |
| POST | `/me/password` | Authenticated | Current + new password; signs other devices out |
| POST | `/me/recovery-codes` | Authenticated + current TOTP code | Replace the recovery codes |
| GET | `/me/sessions` | Authenticated | Own device sessions (device, IP, last used) |
| DELETE | `/me/sessions/{familyId}` | Authenticated | Sign a device out |
| POST | `/me/push-subscriptions` | Authenticated | Register this device for Web Push |
| DELETE | `/me/push-subscriptions/{id}` | Authenticated | Remove a device's push subscription |
| GET | `/users` | `identity.user.view` | Staff list (cursor-paged) with roles, status, 2FA state, last sign-in |
| GET | `/users/{id}` | `identity.user.view` | One user |
| POST | `/invitations` | `identity.user.manage` | Invite: email, full name, roles → invitation email |
| POST | `/invitations/{userId}/resend` | `identity.user.manage` | New invitation link (old one stops working) |
| PUT | `/users/{id}/roles` | `identity.user.manage` | Replace roles |
| POST | `/users/{id}/deactivate` | `identity.user.manage` | Block sign-in and sign every device out |
| POST | `/users/{id}/reactivate` | `identity.user.manage` | Allow sign-in again |
| POST | `/users/{id}/reset-two-factor` | `identity.user.manage` | Clear 2FA (lost phone): the user enrolls again at next sign-in |

### Token response
```json
{ "accessToken": "…", "accessTokenExpiresAtUtc": "…", "refreshToken": "…", "refreshTokenExpiresAtUtc": "…" }
```

## Validation
- Email: required, ≤ 254 chars, valid address; compared case-insensitively.
- Password: 12–128 chars, rules in [Domain Model](domain-model.md#business-rules). Errors name the rule, never echo the password.
- TOTP code: 6 digits, ±1 time step (30 s) accepted, each step usable once per user (replay refused).
- Recovery code: 10 characters from an unambiguous alphabet, single use.
- Roles: non-empty, each a known role code.
- Bodies over 16 KB are refused.

## Public endpoints — why they are public
- Sign-in, second factor, enrollment and invitation acceptance: the user has no token yet. Each is rate limited per IP (`sign-in`), and attempts count towards the account lockout.
- Refresh and sign-out: the refresh token itself is the credential.
- Password reset: the user can't sign in. It always answers 202, so it never reveals whether an email has an account.
