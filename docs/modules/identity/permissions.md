# Permissions

Permission codes are declared by the module that owns them; roles are fixed in code. Identity
collects every module's declarations (`IPermissionCatalog`) and puts the caller's codes in the
access token. A role change takes effect at the user's next sign-in, because it signs every device out.

## Permission Codes

| Code | Purpose | Sensitive |
|---|---|---|
| `identity.user.view` | See the staff list and each user's roles and status | No |
| `identity.user.manage` | Invite, change roles, deactivate, reactivate, reset 2FA | Yes |

Own-account actions (profile, password, sessions, push, recovery codes) need only a signed-in user.

## Roles

| Role | Who | Gets (as modules land) |
|---|---|---|
| `Admin` | Dave, tech lead | Every permission code |
| `Editor` | Content writer | Catalog, Content, Media editing |
| `BookingsManager` | Booking staff | Bookings, Payments recording (not second confirmation), customer messages |
| `ShopManager` | Shop staff | Shop, orders, shipments, Payments recording for orders |
| `Guide` | Guides | Read their assigned bookings |

## Role Mapping (Identity's codes)

| Role | Permissions |
|---|---|
| Admin | `identity.user.view`, `identity.user.manage` |
| Editor, BookingsManager, ShopManager, Guide | none of Identity's |

## UI Rules
- The team screen hides actions the user lacks; the API enforces them regardless.
- The admin never offers "deactivate" or "remove Admin" on the signed-in user's own row.
