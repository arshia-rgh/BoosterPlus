# Managing PLAYORA discounts

DISCOUNT190 is deployed as release `1316a4b` (24 October 2026). No offer was automatically published; staff choose when to start each discount.

## Staff offers

Open **Admin → Discounts → New discount**. Choose specific items, a category (Boost services, Shop or Accounts), or Everything. Category and site-wide offers can be limited to selected games. Accounts here means PLAYORA-owned accounts; seller consignment uses the seller-request flow below.

Enter a staff-only name and percentage. Administrators can set up to 50%; owners up to 90%. Use **Change schedule** for a later start or an end date. An end within 30 days is recommended. Exclusions are optional.

Review **Price preview** before starting or saving the offer. It shows the actual customer price, any cost/minimum limit, and whether another offer already gives a better price. An existing price below its known cost requires a price review before a new purchase; the discount manager does not silently increase that saved price. Save a draft to finish later. Starting or changing a live offer uses the normal verification dialog and is recorded in its activity history.

You can pause, resume, end, archive or duplicate an offer from its record. Ending one offer may expose another eligible discount; it does not necessarily restore the original price. Existing orders and issued quotes keep their saved figures.

## Seller requests

A seller opens their published consignment account in their customer workspace, then **Price and discount → Request a discount**. They select up to 50% off the original agreed price, optionally set an end within 30 days, review the exact buyer total and seller payout, and consent before sending.

Staff review these in **Admin → Discounts → Seller requests**. A replacement request shows the current live figures separately from the original agreement and proposed figures. Approval changes future purchase prices; rejection requires a short reason the seller can read. No additional email type is introduced.

Requests expire after 72 hours of reviewable time. Time while the account is reserved is excluded, without restarting the clock. Approval is held while a buyer has a reservation. Sellers can withdraw a pending request or remove a live discount; an existing buyer reservation keeps its captured price.

## Pricing behavior

- Discounts never stack. The best eligible price wins after applicable floors. A competing coupon is claimed only when it wins and the purchase is accepted.
- Boost and account discounts retain the USD 1.00 minimum. Shop products have no USD 1.00 floor: prices may be below one dollar but must remain positive whole cents, respect the percentage limit and cover proven supplier cost. A 90% discount on 19 cents therefore stops at 2 cents (or the higher supplier-cost floor). Hosted checkout may impose its own payment limits. New bought-first account reservations cannot fall below the amount PLAYORA paid. Previously captured quotes and agreements retain their accepted figures. The shop exception was approved and deployed in FAZER209 on 30 October 2026.
- Coupons follow the same limits (card #145). Administrators can save an enabled coupon up to 50%, owners up to 90%. A fixed coupon counts as its share of the minimum subtotal, so a USD 5.00 coupon needs a minimum subtotal of at least USD 10.00 from an administrator. Anyone can save a coupon switched off. At redemption a coupon never takes more than 90% off and never goes below the USD 1.00 minimum, including coupons saved before these limits. A quote issued before the limits keeps its figures until it expires.
- Coupons saved before these limits are not changed automatically. The read-only `boosterplus coupons over-limit` command lists every stored coupon an administrator could not save enabled today, with `needs: owner` (above 50% up to 90%), `needs: not_allowed` (above 90%, or a fixed coupon without a minimum subtotal) or `needs: unreadable` (a stored definition that cannot be read), so the owner can lower or switch them off.
- Public prices show the actual saving: new price, crossed-out original and percentage. A positive saving below one whole percent reads **<1% off**. Ranges retain each option's own figures.
- A custom request can retain its discount for quotes issued within 30 days of the original request. Revisions do not restart that period.
- Seller discounts use the original agreement's commission and payout rate. Buyer settlement stays independent of a payout inconsistency: an inconsistent payout is held for review rather than preventing the buyer's paid order from progressing.

## Release and recovery

Migration 51 adds discount records and price snapshots. The command-line rollback guard refuses a downgrade once captured discount evidence, approved seller discounts or protected quote/request promises exist. The prior application is not qualified to run against schema 51. The owner approved this exact release after qualification and preflight. No off-host backup is currently qualified; future releases still require their own recovery decision.
