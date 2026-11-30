# Identity

## Purpose
Lets staff sign in safely to the admin app and decides what each of them may do. Dave and his team
are the only users: customers book and buy as guests (optional customer accounts are a later,
separate decision).

## Scope
In scope:
- Staff users, invitations (no open sign-up), roles and the permission codes they grant
- Sign-in with password and a second factor (an authenticator app, or an emailed code where allowed): required in production, optional on test, off locally; recovery codes
- Short-lived access tokens and rotating refresh tokens, with reuse detection
- Lockout after repeated failures; password reset by emailed link; change own password
- Device sessions: list and sign out a device; new-device sign-in alert
- Web Push subscriptions per device (used by Notifications)
- Bootstrap of the first admin from the environment

Out of scope:
- Sending emails or push messages (Notifications: Identity stages the requests)
- Storing the audit history (Audit; Identity writes its rows through `ModuleDbContext.Audit`)
- Customer accounts, social sign-in, SSO

## Ownership
- Module code: `identity`
- API project: `api/src/LalibelaWonders.Modules.Identity`
- Admin features: `apps/admin/src/features/account` (own profile, sessions, 2FA), `apps/admin/src/features/team` (users, invitations, roles)
- Public surface: none
- Postgres schema: `identity`
- Owner: tech lead
- Status: built (Phase 1.1): API, admin sign-in, account and team screens

## Module Rules
- References only `LalibelaWonders.Shared`; other modules learn who the caller is from the
  `Caller` contract in Shared (user id, permission codes), never from Identity's tables.
- Business logic lives in `*CommandHandlers` / `*QueryHandlers`; endpoints stay thin.
- Every handler checks its permission (queries too); every command writes an audit row in the same save.
- Emails (invitation, password reset, security alerts) are staged as `notifications.requested` outbox messages in the same save.
- Secrets never leave the API in readable form: password and token hashes only, the TOTP secret encrypted with Data Protection.
- All staff-facing text exists in English (admin locale at launch); Amharic when the admin adds it.

## Documents
- [Domain Model](domain-model.md)
- [Data Model](data-model.md)
- [API Reference](api-reference.md)
- [Permissions](permissions.md)
- [Workflows](workflows.md)
- [Changelog](changelog.md)
