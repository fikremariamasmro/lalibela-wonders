# Changelog

## Unreleased
- 2026-11-29: module documentation drafted from the template and approved by the product owner.
- 2026-11-29: built.
  - API: sign-in with mandatory TOTP (RFC 6238, replay refused) or recovery code; enrollment with
    confirmation; identical answers for every sign-in failure; lockout after 5 failures; 15-minute
    JWTs and rotating refresh tokens with reuse detection; invitations, password reset, change
    password, device sessions, push subscriptions; team list, roles, invite and resend, set roles,
    deactivate and reactivate, reset 2FA; bootstrap admin; audit rows and notification requests.
  - Refresh-token reuse within 30 seconds of rotation answers 409 `already_refreshed` without
    revoking: the admin server can refresh from parallel requests (tabs, prefetches) of one browser.
  - Admin app: sign-in, two-factor setup with a QR code drawn on the admin server, recovery codes,
    invitation acceptance, forgot and reset password, dashboard, My account (devices, password),
    Team (list, invite, resend, reset 2FA, deactivate, reactivate). Tokens stay in httpOnly cookies.
  - Tests: unit (TOTP vectors, base32, policies, resolver), architecture (CQRS, docs folder,
    Dockerfile restore layers), 23 integration tests on Postgres; end-to-end smoke through the admin.
- 2026-11-29: with Notifications: implements `IStaffDirectory`; declares its seven events with texts; push
  subscriptions only for known push services; a device's push subscription is removed when it signs out, and
  all of a user's when their security changes.
- 2026-11-29: with Audit: declares its 20 action codes with descriptions and outcomes; implements `IStaffNames`;
  now audits password-reset requests and push devices added or removed; Team rows link to each member's history.
- Not yet: changing a user's roles from the admin screen (the API's `PUT /users/{id}/roles` is
  ready), regenerating recovery codes from My account.
