# Workflows

## Set up the shop (staff)
1. Shipping: zones (e.g. Europe, North America, Ethiopia, Rest of world) with countries; per zone and method, rates
   by weight band ("up to 1,000 g: US$ 45, 7–12 days").
   An active rest-of-the-world zone (`*`) with at least one rate must always exist, so customers anywhere can order;
   saving shipping without one is refused. A starting one is added by migration (`AddRestOfWorldShipping`).
2. Categories and artisans; then products with variants (price, weight, stock), texts in English (German and French
   when ready), photos from the shop's photo library. Publish when the check passes.
3. Site settings › Payment instructions for the shop site (bank details, text per language).

## Buy (customer)
1. Browse the shop in en/de/fr; prices in their currency as a guide. Add variants to the cart (kept in the browser).
2. Checkout: contact, shipping address (every country, listed in their language; a gift can go to someone else), method with its
   **estimated** price and delivery days for that country and parcel weight (from the rate table), optional gift message, consent, Turnstile.
3. `POST /public/shop/orders`: the server checks stock, prices the lines and the estimated shipping, reserves the stock, creates the
   order (`placed`, shipping not yet confirmed) and a Payments request for the estimated total, and emails the confirmation with the
   estimate and the tracking link, **without** payment instructions ("please don't pay before we confirm"). The customer sees the
   thank-you page with the reference; the order page says the shipping cost is being confirmed.

## Confirm the shipping cost (staff)
Postal rates from Ethiopia change from day to day, so the checkout price is only an estimate.
1. Staff get `shop.order_new` ("confirm the shipping"). The order is first in the list, marked "Confirm shipping", and counted on the Shop overview.
2. They weigh the packed parcel, check the day's postal rate per kg, and on the order press **Confirm shipping cost**: the real cost in US$ and an
   optional note to the customer (`POST /orders/{id}/shipping`).
3. Shipping and total are updated, the Payments request is replaced with the new total, the reservation clock restarts (72 h from now), and the
   customer gets `shop.shipping_confirmed`: final total, amount due, the note, payment instructions, and until when the pieces are held.
4. While the order is unpaid the cost can be corrected the same way (a new email goes). If the customer had already paid enough, the order turns
   `paid` straight away; if they paid more, staff record the refund in Payments.

## Pay and ship (staff)
1. The money arrives: Shop › Orders › the order › Payments: record it (Payments). When the total is covered the order
   becomes `paid` (event `payments.payment_recorded.{owner}`), reserved stock becomes sold, the customer gets a receipt.
   An order whose shipping is not yet confirmed stays `placed` whatever is paid; confirming it settles it.
2. Export checklist: tick each item → `cleared`.
3. Pack → `packed`; ship with carrier and tracking number → `shipped` (email with tracking); `delivered` when it arrives.
4. Cancel (with reason) at any step before `shipped`; stock goes back; refunds are recorded in Payments.
5. Documents (Export and shipping tab): **Print receipt** (itemised, with the "new handmade, not an antique" declaration, for the parcel and
   customs; pro-forma while unpaid) and **Print packing slip** (address, pieces with tick boxes, weights, gift message, closing checklist).
   Printed from the browser or saved as PDF.

## Reservations (worker, hourly)
- Orders `placed` whose shipping is confirmed and whose reservation (72 h from confirmation) has ended are cancelled (reason
  "Not paid in time"); stock is released; the customer is told, with a link to order again. A reminder goes 24 h before the end.
- Orders still waiting for the shipping confirmation never expire: the customer hasn't been asked to pay. Staff confirm or cancel them.

## Notifications raised
| Code | To | When |
|---|---|---|
| `shop.order_placed` | Customer | Order placed: lines, estimated shipping and total, "we confirm before you pay", tracking link |
| `shop.shipping_confirmed` | Customer | Shipping confirmed: final total, amount due, staff note, payment instructions, held until |
| `shop.payment_reminder` | Customer | 24 h before the reservation ends |
| `shop.order_paid` | Customer | Paid in full: receipt |
| `shop.order_shipped` | Customer | Shipped: carrier, tracking number |
| `shop.order_cancelled` | Customer | Cancelled (by staff or not paid in time) |
| `shop.order_new` | Staff (`shop.orders.manage`) | A new order: confirm the shipping cost |
| `shop.order_delivered` | Customer | Delivered: thanks, how to reach us |
| `shop.order_ready` | Staff (`shop.orders.manage`) | Paid: to clear and pack |

## Acceptance Criteria
- A customer in Germany orders two pieces in German, sees euros as a guide, gets the confirmation with the estimated
  shipping; staff confirm the day's shipping cost and the customer gets the final total with bank details; staff record the payment, clear, pack and ship; the customer follows it on the tracking page.
- Stock never goes below zero; two customers can't buy the last piece.
- An order unpaid 72 h after its shipping was confirmed is cancelled and its stock is back on sale; one still waiting for confirmation is not.
