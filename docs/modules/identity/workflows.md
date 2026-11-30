# Workflows

## Sign in
1. Staff enter email and password on the admin's sign-in page; the admin server calls `POST /sign-in`.
2. Unknown email, wrong password, deactivated or locked account: the same 401 "Email or password is incorrect." A wrong password increments the failed-attempt counter.
3. Correct password with 2FA on: `{ step: "two-factor", method, challenge }` (for the email method, the code is emailed now). Without 2FA: `{ step: "enroll", challenge }` when the policy is `required`; signed in at once (`step: "done"`) when it is `optional` or `off`. With `off`, nobody is asked for a second factor.
4. The user enters the authenticator or emailed code: `POST /sign-in/two-factor`. On success the counter resets, a refresh-token family starts for this device, and the admin server sets the cookies.
5. If the device (user agent and IP) hasn't been seen for this user in 30 days, `identity.new_device_login` is staged for the user.

## Enroll two-factor
1. With an enroll challenge (or signed in, from My account with `POST /me/two-factor`), the user chooses a method where email codes are allowed. Authenticator: a new secret and an `otpauth://` URI; the admin shows a QR code and the secret. Email: a code is emailed.
2. The user enters the first code: `POST /two-factor/enroll/confirm` (or `/me/two-factor/confirm`).
3. The secret is stored encrypted, 10 recovery codes are generated and shown once, tokens are issued, and `identity.2fa_changed` is staged.

## Refresh and sign out
1. The admin server refreshes shortly before the access token expires: `POST /refresh` with the refresh token.
2. Valid and unused: it is marked used and a new one in the same family is returned.
3. Already used within the last 30 seconds: 409 `already_refreshed`, nothing revoked (a parallel request from the same device won). Used longer ago: the family is revoked, `identity.session_revoked_reuse` is staged, and the response is 401. The admin sends the user to sign in.
4. Sign-out revokes the family. Signing a device out from "My sessions" does the same for another family.

## Invite a staff member
1. An admin with `identity.user.manage` submits email, name and roles: `POST /invitations`.
2. An inactive-until-accepted user and a 72-hour invitation token are created; `identity.invitation` is staged with the link `ADMIN_PUBLIC_URL/en/invitation?token=…`.
3. The invitee sets a password: `POST /invitations/accept` → enroll challenge → enrollment as above. The account becomes active.

## Reset a forgotten password
1. `POST /password-reset` with an email always answers 202.
2. For an active user, a 30-minute token is created (older unused ones are voided) and `identity.password_reset` is staged.
3. `POST /password-reset/complete` sets the new password, increments the security version, revokes every session and stages `identity.password_changed`. 2FA stays as it was.

## Turn two-factor off (policy `optional` or `off`)
1. On My account the user confirms with their password: `POST /me/two-factor/disable`. Recovery codes are deleted, `identity.2fa.disabled` is audited and `identity.2fa_changed` staged.

## Lost authenticator
1. The user signs in with a recovery code instead of a TOTP code; the code is used up and the user is prompted to regenerate codes.
2. If they have no codes left, an admin uses `POST /users/{id}/reset-two-factor`; the user enrolls again at the next sign-in. Both the admin and the user get `identity.2fa_changed`.

## Bootstrap the first admin
On start, if `identity.users` is empty and `Bootstrap:Admin:Email` and `Bootstrap:Admin:Password` are set, the API creates the admin and logs that it did, without the password. The first sign-in requires 2FA enrollment. Outside development the password must pass the startup-secrets check.

## Notifications raised

| Event code | Audience | Channels |
|---|---|---|
| `identity.invitation` | The invitee | Email |
| `identity.password_reset` | The user | Email |
| `identity.password_changed` | The user | Email, in-app |
| `identity.2fa_changed` | The user (and the admin who reset it) | Email, in-app |
| `identity.new_device_login` | The user | Email, in-app, push |
| `identity.account_locked` | The user | Email |
| `identity.session_revoked_reuse` | The user | Email, in-app, push |

Security events can't be turned off. Until the Notifications module lands, these requests wait in the outbox and are delivered when it does.

## Audit actions
`identity.user.invited`, `identity.invitation.resent`, `identity.invitation.accepted`, `identity.user.roles_changed`,
`identity.user.deactivated`, `identity.user.reactivated`, `identity.2fa.enrolled`, `identity.2fa.reset`,
`identity.recovery_codes.regenerated`, `identity.password.changed`, `identity.password.reset`,
`identity.sign_in.succeeded`, `identity.sign_in.failed`, `identity.account.locked`, `identity.session.revoked`,
`identity.session.reuse_detected`, `identity.user.bootstrapped`, `identity.password.reset_requested` (no actor: the
request is anonymous), `identity.push_device.added`, `identity.push_device.removed`. Details never contain passwords,
codes or tokens. Each is declared with its description and outcome in `IdentityAuditCatalog` (see
[Audit](../audit/domain-model.md#action-codes)). Not audited, by `[NotAudited]`: starting two-factor enrollment (nothing
is saved). Routine refresh-token rotation isn't audited either; its reuse detection is.

## Acceptance Criteria
- Unknown email, wrong password, locked and deactivated accounts get byte-identical 401 responses.
- No path issues tokens without a second factor, the bootstrap admin included.
- A rotated refresh token presented again revokes its whole family (integration test).
- The fifth failed attempt locks the account; a correct password during the lock is refused the same way.
- A TOTP code can't be used twice within its window.
- Password reset and deactivation sign every device out.
- The last active `Admin` can't be deactivated or demoted; nobody can deactivate themselves.
- Every handler's 403 path is tested; every command writes its audit row in the same save.
- Token, code and password values never appear in logs, audit details or error messages.
