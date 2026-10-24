# DISCOUNT190 — current design specification

Date: 24 October 2026. Designer: independent senior UI/UX reviewer `/root/discount190_design`.

Status: **independent rendered design PASS**, after seven review rounds; see `docs/redesign/reviews/DISCOUNT190_DESIGN.md` for findings, final UI9 Chromium/WebKit evidence and scope limits. This document replaces the presentation and copy in `UX_DESIGN.md` where they conflict. The accepted business decisions remain in force. The old mockups are historical illustrations, not approval of the current implementation.

Baseline: current green/champagne design, simple staff panels, IMMERSIVE188 browse cards and IMMERSIVE189 artwork/alignment fixes. Preserve the current public artwork, bottom-left content, concise destination links, page rail, reduced-motion behavior and honest image fallback. A discount does not create another artwork layer, banner or marketing section.

## 1. Decisions that apply everywhere

- Prices and percentages come from the server. Show the actual reduction after floors, never the configured percentage when it differs. Keep each currency/amount together and use tabular numerals.
- One reduction wins. Coupons compete with automatic discounts; an unused code is not consumed. Do not describe exclusions, pause or end as a guarantee of full price: another rule may still apply.
- Staff rules include fixed packages, custom estimates/quotes, shop and PLAYORA-owned accounts. Seller consignment is excluded even from Everything. Seller consent and approval are the only route to reducing a consignment price.
- Keep the role limits: owner 1–90%, administrator 1–50%, seller 1–50% of the original agreed price.
- Keep supplier cost, bought-first purchase cost and the USD 1.00 customer-total floor. Floor reasons are staff-only.
- Customer contracts, issued quotes, receipts and history use their saved figures. Do not calculate them from a live rule or announce that an existing reservation changed.
- Use the existing recent-verification flow after the concrete action and exact figures are ready. Do not create a second custom security dialog or send new email.
- No customer label field: the visible reduction line is `Discount (N%)`.

## 2. Visual system and shared price components

Reuse `--surface`, `--raised`, `--line`, `--text`, `--muted`, `--accent`, the existing field system and existing button hierarchy. Staff and seller workspaces use one outer green panel per meaningful section; nested groups use spacing and a divider, not more bordered cards. Use 16–24px section padding and 16px vertical gaps. Champagne is reserved for the price/reduction, not every border or heading. Warning and destructive treatments remain distinct from the filled offer badge.

### Exact single price

`DiscountedPrice` stays the common price unit. Visual and screen-reader order is new amount, original amount, actual percentage:

`USD 36.00` **bold**, `USD 45.00` struck, `20% off` in a quiet filled champagne pill.

- Cards: 24px new price; 14px original; 12px badge. Preserve the inherited champagne price color over artwork. No additional price box.
- Details: 32–40px new price, 16px original, 13px badge. Wrap price groups naturally at 320px and enlarged text.
- Keep a currency and amount together when they fit. If enlarged text or a narrow container would clip the amount, allow the currency and complete numeric token to wrap onto separate lines. Keep the numeric amount unbroken and preserve the user's text enlargement. Checkout's normal-width line items still keep currency and amount together. Verify visible text bounds within every clipping ancestor, not only page overflow.
- Summaries/lists: 16–20px new price and 13px original. Include the old amount and actual percentage when the saved API representation contains them; extend the representation if necessary rather than recomputing history.
- Badge remains immediately associated with its price. Avoid an extra top-right offer sticker or duplicate badge elsewhere in the same card.
- Original price uses real `s` markup with hidden `Original price`; new price has hidden `Discounted price`. Never rely on a strike alone to express meaning.
- `You save USD …` is optional on details only. Do not repeat it when a visible price breakdown already explains the saving.
- Dates are visible only if opted in and present in the customer projection: `Discount ends 31 Oct, 23:59 UTC`. No dates or countdowns on browse cards.
- A zero saving has no badge or struck amount. While a quantity/estimate updates, retain the previous amount with `Updating price…`; do not make it appear accepted or actionable.
- A genuine positive saving whose server whole-percent value is zero uses `<1% off`, including selected-option text and saved summaries. Its breakdown label is `Discount (<1%)`. Keep the exact original/new amounts and saving. This formats the server's authoritative whole-percent result; it does not compute a new percentage in the browser. Never show `0% off` for a positive saving or treat it as no reduction.

### Ranges: preserve the owner's removal of “From”

The delivered shop and package cards show currency-specific ranges. Do not replace them with the stale `from` presentation or list every variant on a card.

1. Use the same eligible option set as the current card. Retain unavailable/review states and minimum-quantity basis. Read effective values for each option from the server.
2. One effective price with one matching original/reference: use the single price component.
3. Uniform actual percentage with the same variants anchoring both original and discounted bounds: show the new range in bold, the corresponding original range struck below, and one `N% off` badge. This is a range over the same options, not a single offer.
4. Mixed percentages or reordered bounds: show two compact rows, `Lowest option` and `Highest option`. Each row carries that endpoint option's effective amount, **that same option's** original and actual badge. If an endpoint has no reduction it has no old amount/badge. This avoids pairing a new minimum with an unrelated old minimum. A second badge is acceptable here because it belongs to a distinct named amount.
5. Equal effective bounds with differing references: show the common effective amount and `Discount varies by option`; the selected-option view carries the exact reference and percentage. Do not fabricate a common original or percentage.
6. Separate currencies as today. Keep `For N items`, `For quantity N`, `By option` or `At each option’s minimum quantity` from the existing price basis. Never multiply a discounted unit value in the browser to produce a quantity total.

The mixed-bound fallback is intentionally limited to two rows. No duplicated “Up to” badge alongside an already exact single price. Use `Up to N% off` only for a true collection summary without an exact competing badge, with the selected option showing the actual reduction.

### Saved price breakdown

`PriceLines` shows accepted line amounts, one reduction line, then the saved original total struck and the bold saved final total with the actual percentage. The discount appears only once in arithmetic; the total badge identifies that reduction. Keep the original total out of the arithmetic lines unless it is the actual subtotal.

## 3. Public integration

| Surface | Required presentation |
|---|---|
| Fixed package browse | Restore the current `package-card immersive-card` structure and `PackageTilePrice` integration removed by the stale patch. Extend its effective prices/ranges. Keep artwork, concise `View package`, available-option count and estimated delivery. No per-variant prose list. |
| Shop browse | Keep `shop-card immersive-card`, current price ranges and quantity basis. No `From`. Keep region, delivery and availability. |
| Account browse/detail | Use the same exact total and champagne price group. Preserve `Includes 5% buyer commission`. Do not reveal whether PLAYORA or a seller funded the reduction. |
| Featured offers | One exact effective price group with opted-in end date on the detail-style feature only. Existing authored placement is unchanged. |
| Package/shop option selector | `Solo queue · USD 36.00 (20% off, was USD 45.00)`. Show the chosen option's full price unit below; never strike text in an option. |
| Custom service | With no amount, a single `15% off estimates` or `15% off quotes` badge beside existing service content. No invented was-price. |
| Custom estimate | Exact provisional amount and one discount line. Short note: `We confirm the final quote before you pay.` When applicable: `Submit your request while this discount runs. It applies to quotes issued within 30 days.` |
| Submitted custom request | `Discount kept for quotes issued by {date}.` Show the locked percentage from the saved request. A better current offer can replace it; do not promise a fixed final amount. |
| Quote editor/preview | Staff sees `Request discount: N% · valid for quotes issued by {date}` when applicable; customer preview uses saved proposed figures. |
| Shop quantity/quote | Server total, matching original, actual percentage and basis. Loading blocks continuation; failure says `Price unavailable.` with `Try again`. Keep the chosen quantity and other inputs. |
| Checkout | Inside existing `Review payment`, use saved original/final/percentage and one discount line. Preserve closed policy disclosures, window, consent, hosted destination and `Go to payment`. Do not reintroduce removed processing-fee/exchange-rate facts. Keep the preparation modal unchanged. |
| Agreements, receipts, accepted order summaries | Saved price unit and reduction, without live end dates. Context: `Accepted price · {date}` where helpful. No repeated long policy-like explanation on every summary. |

Coupon feedback is a polite status rather than an error: `Your discount gives a better price. {CODE} wasn’t used.` or `{CODE} gives a better price and has been applied.` The hint, when relevant, is `Discounts and codes do not combine. The better price applies.` Do not imply that a code checked during estimation has already been consumed.

Missing-art account media occupies its own reserved layout space before the copy, and the card may grow with long or enlarged text. The private account-preview card may also use its natural height to accommodate its extra preview content. Preserve the shared minimum height and full artwork; loaded public cards retain their preferred proportions. Account fact labels remain whole and may stack with their values when needed.

## 4. Staff discount manager

### List

Page title `Discounts`; one short description `Automatic offers and seller requests.` Primary action `New discount`.

Only two top-level views: `Discounts` and `Seller requests` with the pending count on the latter. The rule view has a Status select (Active, Scheduled, Paused, Ended, Drafts, Archived) and Category select (All categories, Boost services, Shop, Accounts). Status defaults to Active. Retain URL-backed selection, pagination and return context. Remove the six competing status tabs and separate Show archived link.

Desktop columns: Discount, Applies to, Reduction, Schedule, Status, Open. Name is strongest; editor/date is secondary. Category/game/items are a two-line summary, not a stack of colored chips. Configured percentage is appropriate here because this is a rule listing; use `Up to N%` in the rule reduction cell when floor limitations are not known per item. Avoid invented live item counts not supplied by the API.

Below 720px, each rule is one unframed or lightly divided row inside the list surface: title + status, scope, reduction + schedule, named Open action. Do not reproduce all table labels as tall uppercase mobile headings. Use a named link such as `Open Weekend boost` for assistive technology.

Empty: `No active discounts` and `New discount`. Other tabs use their matching status. Failed: `Discounts didn’t load.` / `Try again`; filters stay intact. Seller queue empty: `No seller requests waiting`.

### New/edit form

Use the same single-column form flow on desktop and mobile. Width may span the staff content rail, with Name/Discount fields in two columns at desktop. Keep preview below the form so all staff see the sequence: definition → impact → action.

**Section 1 — Discount**

- Name (`Staff only.`), Discount with `%` suffix and `1–50%` or `1–90%` help.
- Applies to: compact accessible radio controls `Specific items`, `A category`, `Everything`. One quiet selected green treatment; remove large explanatory radio cards.
- Category: `Boost services`, `Shop`, `Accounts`. When relevant show `PLAYORA-owned accounts only. Sellers request their own discounts.` Boost help, if needed: `Fixed packages and custom estimates and quotes.`
- Specific items: clear item-type control, search, selectable rows with title/game and price or `Quote required`, selected count and removable selections. One item kind per rule is retained. Disabled consignment row: `Seller account — seller approval required`; no action offers staff a workaround.
- Category/everything: Game select, default `All games`. Exclusions in a disclosure `Exclude items (optional)`; show selected count while closed. Hint: `These items are excluded from this rule. Other offers may still apply.`

**Section 2 — Schedule**

Default summary `Starts now · No end date`, with `Change schedule` disclosure. Opening exposes Starts Now/Later and Ends No end date/On a date with existing timezone help. Existing scheduled or dated rules open this section. Show-end-date checkbox appears only with an end date; hint `Shown on product details.` No countdown or urgency copy. Do not silently clear dates when collapsing.

Inside the expanded staff schedule, after the Ends controls, add one quiet hint: `An end date within 30 days is recommended.` This is the accepted Q9 recommendation, not a validation limit: staff may retain No end date or select a longer period. Do not add a legal-compliance claim, warning or confirmation step. The seller's separate maximum 30-day end date remains mandatory.

**Section 3 — Price preview**

- Title `Price preview`; one hint `The best available price applies. Discounts do not combine.`
- Four quiet summary figures in a single divided band: `Lower price`, `Limited reduction`, `Better discount`, `Not included`. At 320px use a two-by-two layout. Do not use four decorative KPI cards.
- Table: Item, Regular price, Customer price, Result. Mobile rows keep the item's regular/new/result adjacent. Use row dividers, not a card inside the already bordered preview panel.
- Limited row: actual badge + `Limited by supplier cost`, `Limited by purchase cost` or `USD 1.00 minimum`. Zero saving says `No reduction`. If counts cannot prove at least one positive saving, do not claim the rule lowers prices.
- Better row: `Better offer: {name} · N% off`. Excluded row: plain reason. Custom unpriced service: `Quote required` and `N% off quotes`.
- Overlap is informational by default: `Also covered by N offers` with names in a disclosure. A genuine no-effect result gets a warning: `This discount does not lower any price right now.`
- Initial: `Choose the discount and its items to preview prices.` Loading: `Updating preview…` and visible stale treatment, with start/save disabled until a current response. Failure has `Try again` beside the message; preserve form inputs.

**Actions**

One primary action: `Start discount`, `Schedule discount` or `Save changes`. Secondary `Save draft` for new/draft; quiet Cancel. Normal document flow, optionally sticky only on wide screens when it cannot cover preview rows or keyboard focus. Mobile is never a three-button sticky footer. Wrap actions, with primary first in reading order.

For a dirty live rule, display immediately above the action: `New purchases use these prices. Existing orders keep their agreed price.` Save uses the newly settled preview and recent verification. On version conflict retain inputs and say `This discount changed while you were editing.` / `Load latest`. The established unsaved-change guard still applies.

### Rule record and embedded editor rows

Record header: name, state, configured percentage, concise scope, schedule. The editor is the body. Secondary lifecycle actions sit in a compact toolbar; activity is a collapsed `Activity` disclosure below the editor. Do not show duplicated full summaries above each section.

Keep existing state-specific actions and Duplicate. End confirmation: `End {name}? New purchases will use the next eligible price. Existing orders keep their agreed price.` Success: `Discount ended.` or `Discount paused.` Never `Prices returned to normal.`

Product-editor summary is one subtle row: actual badge, winning rule name, final/regular amount, `Manage discount`. No-discount state: `No automatic discount` / `Add discount`. Floor cause is available in this staff context. Consignment editors show a seller-request link, not Add discount.

## 5. Staff seller-request queue and review

Queue is the second manager view. Keep oldest reviewable requests first. Columns: Listing, Requested, Buyer price, Seller payout, Review deadline, Review. Use `Current → Proposed` exact amounts with explicit accessible labels. Reserved rows say `On hold · buyer reservation`; hide a wall-clock expiry that would misrepresent the paused review period.

Review header: listing title, game, `Waiting for review` / `On hold`, sent date, deadline when reviewable, link `Open listing`. Do not spend a large panel on the obvious “Seller consignment” badge.

Use two plain sections: **Price change** and **Decision**. On desktop, a small `Buyer preview` aside may sit beside Price change; mobile puts it after figures. Buyer preview reuses the real total price block and is explicitly a private preview, not a new public page.

Price change comparison contains original agreed figures, proposed figures, and current live figures when replacing an existing discount. Rows: Buyer total, Listing price, Seller commission, Seller payout (USD), Payout amount with full asset/network. PLAYORA commission may be a staff-only additional row. Do not silently call original figures “Now” if a live discount exists.

One consent statement: `Seller agreed to these figures on {date}. The original agreement remains on record.` Show exact stored consent in a disclosure if not already fully visible; no client-reconstructed consent.

Decision copy: `Approval updates the listing price. If it sells at this price, the seller’s payout uses the approved figures.` Primary Approve discount; secondary Reject opens a required Reason for the seller, 10–300 characters. Destructive Reject request only after the reason field. Success: `Discount approved. The listing price is updated.` No claim that a payout record changed immediately.

Reserved: `A buyer has reserved this account. Approval is available when the reservation ends; its review time is paused.` Disable Approve; Reject remains possible. Closed/sold/changed: show the actual server state and no mutation controls. Repeated or stale decisions reload the current request with an honest conflict message.

## 6. Seller workspace

Placement: existing sale Overview, one section **Price and discount**, following the listing/progress information. Only the seller's published consignment listing has the action. Mirror relevant saved figures in the agreement view; keep account list status concise.

At the top, two facts: **Buyer price** and **Your payout**, with exact payout asset/network underneath the latter. These are current values. One secondary **Request a discount** action opens an inline form. Do not call it Set a discount: it requires approval.

### Request form

- Heading `Request a discount`. Intro `Your price changes after PLAYORA approves it.`
- One percentage field with `%`, optional small 5/10/15/20 presets beside/below it. Label stays `Discount`; remove the duplicate “Or enter” prompt. Help `1–50% off your original agreed price of USD …`.
- Ends `Until it sells` or `On a date`. Date/time/timezone must make the exact cutoff understandable, enforce the server's one-hour/30-day limits, and preserve the selected date after validation. Hint `You can remove the discount later.`
- **If approved** comparison shows buyer total, listing price, seller commission, seller payout, exact crypto/network at the original agreement rate. Clearly label original versus proposed; show current values as an additional context if replacing a live offer.
- Exact server-authored consent remains always visible, never in a disclosure or prechecked. Any financial/date input change clears consent. Stale/failed previews cannot be submitted. The retry must be visible and preserve inputs.
- Primary `Send for approval`, secondary Cancel. Loading `Sending…`. Recent verification follows the exact ready preview. Focus moves to the form heading on open and returns to opener on Cancel; success announces `Request sent for review.`

### Separate current discount and request

The data permits one live discount and one pending request. Render **Current discount** and **Request awaiting review** independently; never choose only `live ?? pending`. Permit Request a new discount while live and without a pending request when the server says eligible. The new request is again a percentage of the original agreement, never compounded.

| State | Copy and action |
|---|---|
| Pending | `Waiting for review` with proposed buyer price/payout and `Review by {date}`. `Withdraw request`. Add `Review time pauses while a buyer has reserved the account.` once, not in every row. |
| Pending on hold | `On hold` and `A buyer has reserved the account. Review resumes if the reservation ends.` Keep Withdraw request. No misleading running countdown. |
| Live | Actual percentage badge, `Live`, end date or `Until sold`, current buyer price and payout. `Remove discount`; optionally Request a new discount when eligible. |
| Live and reserved | `A buyer reserved this account at {captured price}.` Removal stays available; the confirmation explicitly preserves the reservation. |
| Rejected | `Not approved`, exact staff reason, Request a new discount when eligible. Do not use red for the whole monetary section. |
| Expired | `Review expired. This request was not approved within 72 hours of review time.` Request again when eligible. |
| Withdrawn/removed/ended | Quiet finished state and date. Current values stay in the top facts. Do not restate a possibly outdated “price stays” from old request figures. |
| Closed | `This request is closed because the account sold or its listing changed.` Prefer the server's exact reason. No invented sold price/payout from the unapproved request. |

Remove confirmation: `Remove this discount? Future buyers return to the original agreed price: {buyer total}. Your payout for those sales is {net / exact asset}.` If reserved: `The current reservation keeps its agreed price and payout.` Actions Remove discount / Keep discount. The seller needs recent verification, no staff approval. Removing one live rule must not silently withdraw a separate pending replacement request.

No arbitrary “buyers see a discount for 30 days and then keep the lower price” copy. The accepted optional 30-day seller end-date limit is not an automatic display-label expiry. Show the actual server lifecycle only.

## 7. Confirmed stale issues to replace

| ID | Source | Required outcome |
|---|---|---|
| D190-01 | `catalog/public.tsx` stale diff removes delivered immersive package markup/`PackageTilePrice`. | Preserve current full-image layout; integrate price summaries into it. |
| D190-02 | `shop/public.tsx` ProductPrice renders `from` and loses delivered range/quantity basis. | Use every eligible option's effective range as specified; never reintroduce “From”. |
| D190-03 | `discounts/preview.tsx` says exclusions keep items at full price. `record.tsx` says ending/pausing returns normal prices. | Honest overlapping-rule wording. |
| D190-04 | `discounts/seller-requests.tsx` approval success says seller payout is updated; review promises a 30-day label cap. | Public price now; captured sale/payout later. Remove unsupported label lifecycle. |
| D190-05 | `submissions/seller-discount.tsx` hides pending when live, blocks removal while reserved, and calls approval-required request “Set”. | Separate live/pending; safe removal; Request language. |
| D190-06 | Seller current/pending/closed summaries can describe original historical figures as current. | Explicit original/current/proposed labels; current top facts authoritative. |
| D190-07 | Checkout and accepted list paths omit the old amount or percentage from saved discounted price. | Saved old/new/actual percentage wherever the contracted amount is shown. |
| D190-08 | Six manager status tabs, always-visible long schedule/exclusions, four boxed preview tiles, nested mobile table cards. | Two views, compact filters and disclosures, simple panels. |
| D190-09 | Price layout/styles predate current immersive cards and can inherit the wrong font/color or create invalid nested paragraph markup. | Shared price block in valid flow content, legible on actual artwork, no clipping. |

## 8. Required rendered review evidence

Implementation agent fixes; this independent designer reviews. No design PASS before current-source rendered evidence. Record rounds under `docs/redesign/reviews/` and link the tracking document.

- Widths 320, 390, 820 and 1440, representative Chromium/WebKit fixtures. Include real current shared styles loaded in production order.
- Manager active/empty/error, status/category return context, seller queue and held request.
- New/edit item/category/everything, game restriction, collapsed/open schedule/exclusions, long item names, owner/admin limit, preview loading/error/floor/no-effect/overlap, live edit/conflict, action and activity state.
- Seller form, exact consent, preview refresh/failure, pending, on hold, live plus pending together, removal while reserved, rejected/expired/closed.
- Public current immersive package/shop/account cards, variable range and reordered bound cases, min quantities, missing art, long title, selected-option detail, custom estimate, coupon winner/loser, contract checkout/history.
- Keyboard focus and order, field error association, verification return, 200% text, no horizontal page scroll or clipped amounts, reduced motion. No automatic tests locally; server-only scoped fixtures. No production writes, publications, messages, invoices or funds tests.
- Focused accessibility proof: 200% text on the 390px seller consent/removal and 820px staff replacement/editor; keyboard open/cancel request focus, preview retry/validation, confirmation Escape/return focus, removal followed by shared verification without stacked dialogs, and the held approval's linked reason. Inspect one changed immersive price-card state under reduced motion; reuse unchanged shared-motion evidence where applicable instead of broadening to a full-site retest.

Scope of approval is the changed discount presentation and affected shared price behavior, not a new full-site audit or a full qualification gate.
