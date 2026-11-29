# Identity

## Purpose
Lets staff sign in safely to the admin app and decides what each of them may do. Customers check
out and book as guests; optional customer accounts come later.

## Scope
In scope:
- Staff users, roles, permission codes, invitations, password reset
- JWT access + rotating refresh tokens in httpOnly cookies; TOTP 2FA (required for staff); lockout
- Device sessions, new-device login alerts, Web Push subscriptions per device
- Bootstrap admin from the environment on first start

Out of scope:
- Notification sending (Notifications), audit storage (Audit)

## Ownership
- Module code: `identity` · API: `api/src/LalibelaWonders.Modules.Identity` · Admin: `apps/admin/src/features/account`, `features/team` · Schema: `identity`
- Phase: 1.1 · Status: planned

## Key entities
User, Role, UserRole, Permission (codes declared by each module), RefreshToken, TwoFactorSecret,
DeviceSession, PushSubscription, Invitation.

## Roles
`Admin` (everything), `Editor` (catalog, content, media), `BookingsManager` (bookings, payments
records), `ShopManager` (shop, orders, shipments), `Guide` (read assigned bookings).

## Events raised
`identity.password_reset`, `identity.invitation`, `identity.new_device_login`, `identity.2fa_changed` (security, can't be turned off).
