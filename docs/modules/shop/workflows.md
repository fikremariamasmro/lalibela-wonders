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
2. Checkout: contact, shipping address (every country, listed in their language; a gift can go to someone else), method with its price and delivery days
   for that country and parcel weight, optional gift message, consent, Turnstile.
3. `POST /public/shop/orders`: the server checks stock, prices the lines and shipping, reserves the stock, creates the
   order (`placed`), a Payments request for the total, and emails the confirmation with payment instructions and the
   tracking link. The customer sees the thank-you page with the reference.

## Pay and ship (staff)
1. The money arrives: Shop › Orders › the order › Payments: record it (Payments). When the total is covered the order
   becomes `paid` (event `payments.payment_recorded.{owner}`), reserved stock becomes sold, the customer gets a receipt.
2. Export checklist: tick each item → `cleared`.
3. Pack → `packed`; ship with carrier and tracking number → `shipped` (email with tracking); `delivered` when it arrives.
4. Cancel (with reason) at any step before `shipped`; stock goes back; refunds are recorded in Payments.

## Reservations (worker, hourly)
- Orders `placed` more than 72 h ago are cancelled (reason "Not paid in time"); stock is released; the customer is
  told, with a link to order again. A reminder goes 24 h before the end.

## Notifications raised
| Code | To | When |
|---|---|---|
| `shop.order_placed` | Customer | Order placed: lines, totals, payment instructions, tracking link |
| `shop.payment_reminder` | Customer | 24 h before the reservation ends |
| `shop.order_paid` | Customer | Paid in full: receipt |
| `shop.order_shipped` | Customer | Shipped: carrier, tracking number |
| `shop.order_cancelled` | Customer | Cancelled (by staff or not paid in time) |
| `shop.order_new` | Staff (`shop.orders.manage`) | A new order |
| `shop.order_ready` | Staff (`shop.orders.manage`) | Paid: to clear and pack |

## Acceptance Criteria
- A customer in Germany orders two pieces in German, sees euros as a guide, gets the confirmation email with bank details;
  staff record the payment, clear, pack and ship; the customer follows it on the tracking page.
- Stock never goes below zero; two customers can't buy the last piece.
- An order unpaid for 72 h is cancelled and its stock is back on sale.
