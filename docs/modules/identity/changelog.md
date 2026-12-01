# Changelog

## Unreleased
- 2026-12-01: Admin: My account redone: profile card (roles, two-factor, recovery codes, device count) beside sign-in security, password (with placeholders) and signed-in devices as rows; results confirm with a toast.
- 2026-11-30: Two-factor policy per environment (`Identity:TwoFactor`: `off` locally, `optional` on test, `required` in production) and a second method, a 6-digit code by email (`Identity:EmailCodes`, off in production). Users turn two-factor on or off on My account where the policy allows. New: `identity.sign_in_code` email, audit `identity.sign_in.code_sent` and `identity.2fa.disabled`, columns `two_factor_method`, `email_code_hash`, `email_code_expires_at_utc`.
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
