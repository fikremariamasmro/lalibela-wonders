# Workflows

## A module notifies
1. In the same save as its change, the module calls `NotificationRequests.Stage(db, protection, event, recipient, fields, locale)`; the request goes into the outbox with its fields encrypted.
2. The worker's outbox dispatcher hands `notifications.requested` to the Notifications request handler.
3. The handler looks the event up in the catalogue (unknown → retried later), decrypts the fields, resolves the recipient (`IStaffDirectory` for a staff user's name, email and push subscriptions), and decides the channels (see [Domain Model](domain-model.md#business-rules)).
4. For each channel it renders the texts in the recipient's language and writes, in one save: an inbox item (in-app), and pending deliveries (email, one per push subscription). Running it twice for the same request writes nothing new.

## Sending
1. Every few seconds the worker's dispatcher takes up to 50 pending deliveries that are due, oldest first.
2. Each is claimed (its next attempt time moves 2 minutes ahead under a concurrency check) so another worker skips it.
3. Email: the gate checks the per-minute and per-day limits (wait without an attempt when full) and any pause after a "too many" answer; in the test environment the address becomes `Email:DevelopmentRecipient`. Push: the payload is encrypted for the subscription and signed with the VAPID key.
4. Sent: status `sent`, the provider's answer in `last_result`; a sensitive email's body is cleared. Retryable failure: next attempt after the backoff, up to 6. Permanent failure: `failed`. Push 404/410: the subscription is removed and the delivery `skipped`.

## Staff read their notifications
1. The admin header shows the bell with the unread count (`GET /inbox/unread-count`).
2. The notifications page lists the inbox; opening an item marks it read and follows its link; "mark all read" clears the count.

## Staff turn on push on a device
1. In notification settings, "Notify me on this device" asks the browser for permission, subscribes with the key from `GET /push-key`, and registers the subscription with Identity.
2. The admin's service worker shows each push and opens its link when tapped.
3. Signing out of the device removes its subscription.

## Staff choose channels
`GET /preferences` lists the staff events and channels; switches for mandatory events and in-app are shown on and disabled. Saving changes is audited.

## Notifications raised
None of its own.

## Audit actions
`notifications.preferences.changed`, `notifications.delivery.retried`, `notifications.test_email.sent`.

## Acceptance Criteria
- A staged request produces exactly one delivery per channel and address, however many times the handler runs.
- A request for an unknown event stays in the outbox and is retried.
- Mandatory events reach email even when the user turned email off; in-app can't be turned off.
- Field values are HTML-encoded in emails; a text naming an undeclared field fails catalogue validation at startup.
- Two dispatchers never send the same delivery; a retryable failure backs off; a permanent one stops.
- The email limits hold back sending without using up attempts.
- In the test environment, every email goes to the development recipient.
- A push payload decrypts with the subscription's keys (RFC 8291) and carries a valid VAPID signature.
- A sent email that carried a credential link no longer has its body stored.
- Every inbox and preference endpoint acts only on the caller's own rows; the log answers 403 without the permission.
