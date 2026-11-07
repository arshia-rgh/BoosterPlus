# Payment, cases and booster pay (FLOW231, 7 November 2026)

Senior UI/UX designer decisions, round 0 (before implementation). The engineer implements these; the designer then reviews the rendered result in rounds until PASS.

## Owner's request

1. "When admin wants to assign a booster, if the fields are not ok, at the ui we dont see errors it is not handled."
2. "after cancelled boost and refund user, how to cancel the pay to booster or partial pay? i could not cancel or partial pay the booster". Owner decision: **staff decide alone**. After a cancellation or refund, staff set the booster's final pay, from 0 up to the accepted amount, with a reason. The booster is notified and sees the amount and why. No booster acceptance.
3. "the ui/ux of the payment and case section is bad, make the flow of buying boost, specially for the customer very good, low texts and not confusing".

## Rules that do not change

Remove words, not protections. Every consent stays (order terms at review, payment policy plus cash/credit split at payment). Exact totals come from the server. Wallet behaviour, funding tokens, case and refund rules, appeal windows, staff MFA and recent verification stay. Customers never see booster pay. Legal and policy text may move into closed disclosures but stays complete. Shared components stay: `FormDialog`, `ActionFields` with focus on the first wrong field, `OrderStatusBanner`, `LatestUpdate`.

Money format everywhere: `USD 25.00` (not `$25.00`, not `25.00 USD`). This includes the booster's pay event text written by the server (`minorUSD` in the draft `earnings_final.go` writes `$8.00`; change it to `USD 8.00`).

## How the before state was looked at

Screens are in `.cache/flow231/design-before/`, each at 390 and 1440 pixels.

- `wallet222/` came from the existing fixture spec (`WALLET222_CAPTURES=… npx playwright test tests/e2e/wallet222.spec.ts --project=desktop`): checkout funding, booster wallet and amendment, staff release, all shares for an order. One case (`staff earnings release … 1440`) failed to find its button in that run; its 390 capture exists.
- The rest came from a private harness, `.cache/flow231/harness/` (`node capture.mjs [filter]`), which mounts the real `CustomerWorkspace`, `SubmitOrder`, `Assignment`, `EarningsDetail`, `Checkout` and `Cases` with mocked API responses. It is not product code and is not committed.

Harness limits, so these are not mistaken for defects:

- "Quote history … unavailable" and "Your purchase review … unavailable" are unmocked reads.
- The banner reads "Paid. We're choosing your booster." in the case scenes because the mock has no work record.
- `admin-earnings-propose-error` shows "Sign-in context changed" because the mock POST had no admin session. The real server returns `fulfillment_invalid` with no issues, which shows "Review the highlighted fields and limits before continuing." while nothing is highlighted. The defect is the same: a generic message far from the button, naming no field.
- **The `admin-assign*` captures were taken while the engineer's uncommitted edits to `fulfillment/actions.tsx` were already on disk** (Save enabled, inline errors). The before behaviour described below is from `HEAD` code (`9772d23c`): Save is disabled until the pay checkbox is ticked.

Not rendered: the insufficient-funds payment state, the top-up return, the booster's view after final pay (it does not exist yet), the admin case dialog at 390, real-backend journeys and WebKit.

---

## 1. Assign booster

### What is wrong

Screens: `admin-assign-*.png`. Code: `fulfillment/actions.tsx` `Assignment` at `HEAD`.

- Save is `disabled` while the pay checkbox is unticked. Clicking it does nothing and nothing explains why. This is the owner's "no errors" report.
- Client checks run one at a time (`requireText` throws on the first), so the admin fixes one field, saves, and finds the next.
- The client accepts terms of 1 to 9 characters. The server needs 10 (`bindAssignmentPay`: `bounded(input.PayTerms, 10, 4000)`) and answers a bare `fulfillment_invalid`. The UI then says "Review the highlighted fields" with nothing highlighted.
- `booster_not_eligible` appears as a banner at the top of the section, not on the booster field, and the stale list is not reloaded.
- The error banner sits at the top of the section, far from Save. At 390 it is off screen when Save is pressed.
- Copy is internal: "Assigned staff", "Agreed net pay", "work-share terms", "Assignment reason" (with a customer-visible warning hidden in the helper), and a 3-line paragraph about acceptance, release and reassignment.
- The option label is `Mina · booster · 11111111`: role is redundant in a booster list.

### Layout, in order

1. Heading: **Assign a booster** (no work yet) or **Change booster** (work exists).
2. A done notice when it applies (see States), `role="status"`.
3. **Booster** select.
4. Only when changing to a different booster: a champagne-bordered warning box (see wording). Never shown for a first assignment.
5. Only when there is a new pay offer (`newAgreement`): **Booster's pay** money field, then **Work and pay terms** textarea.
6. **Message to the customer** text field.
7. Only with a new pay offer: confirm checkbox.
8. Error summary (only when the server refused without a field, or more than one field is wrong), directly above the button.
9. **Assign booster** / **Change booster** button. Disabled only while saving, while the list loads, or when there are no boosters. Never disabled for invalid input.
10. Quiet link at the bottom: **See booster pay for this order** (to `/admin/finance?view=booster-earnings&order_id=…`). If `work.earnings_id` exists, a second quiet link: **Current pay offer**.

### Wording

| Element | Text |
|---|---|
| Booster select label | Booster |
| Placeholder option | Choose a booster |
| Option | `{alias} · {first 8 of id}` (drop the role) |
| Pay label | Booster's pay (USD) |
| Pay helper | What the booster earns for this order. They accept it before starting. |
| Terms label | Work and pay terms |
| Terms helper | The booster sees this. At least 10 characters, for example "Epic III to Legend V, paid after approval." |
| Customer message label | Message to the customer |
| Customer message helper | The customer sees this on their order, for example "Mina will play your order." |
| Checkbox | I checked the booster and the pay of USD {amount}. (before an amount: "…and the pay amount.") |
| Change warning | Changing the booster pauses the order and deletes the saved game sign-in. Ask the customer to change their game password before sharing it again. |
| Button | Assign booster / Change booster / Saving… |

### Errors

All client checks run together, in form order, through `rejectInvalidFields`; `ActionFields` focuses the first wrong field. The server must return `catalog.Invalid` issues for the same fields (`assigned_id`, `pay_net_minor`, `pay_terms`, `reason`) instead of a bare `ErrInvalid`, so a server-only refusal also lands on a field.

| Case | Where | Text |
|---|---|---|
| No booster | Booster | Choose a booster. |
| Pay empty, 0 or not a number | Booster's pay | Enter an amount above USD 0.00. |
| Terms under 10 characters | Work and pay terms | Write at least 10 characters. |
| Terms over 4,000 | Work and pay terms | Keep this under 4,000 characters. |
| Message empty | Message to the customer | Write a short message for the customer. |
| Message over 2,000 | Message to the customer | Keep this under 2,000 characters. |
| Checkbox unticked | Checkbox | Tick this to confirm the booster and pay. |
| `booster_not_eligible` | Booster, and the list reloads | {alias} can't take orders right now. Choose another booster. |
| `fulfillment_conflict` (stale) | Above the button | This order changed. We've loaded the latest and kept your entries. Check them and save again. |
| `pay_offer_changed` | Above the button | The pay offer changed. Check the latest and try again. |
| `fulfillment_invalid` with no issues (fallback only) | Above the button | Something here wasn't accepted. Check the booster, pay and terms. |
| Network | Above the button | We couldn't reach PLAYORA. Your entries are still here. Try again. |

The summary above the button lists field errors as links when there are two or more ("Fix 2 fields: Booster's pay, Work and pay terms"); with one it is not shown, because the field error is enough.

### States

- Loading boosters: the select shows "Loading boosters…" and is disabled. The button is disabled.
- Empty: in place of the select, "No booster can take orders yet. A booster needs an active account with an authenticator set up." and a secondary **Check again** button.
- List failed: "We couldn't load boosters." and **Check again**.
- Saving: the fieldset is disabled and the button reads "Saving…".
- Done, first assignment: "{alias} is assigned. They'll see the pay offer now." The form resets to Change booster.
- Done, change: "{alias} is now the booster. The order is paused until they accept the pay."

---

## 2. Booster final pay after cancellation or refund

### What is wrong

Screens: `admin-earnings-cancelled-*.png`, `admin-earnings-propose*.png`, `wallet222/booster-staff-release-390.png`, `wallet222/booster-amendment-history-390.png`, `wallet222/order-booster-pay-1440.png`.

- A cancelled order shows four jargon actions: "Propose revised net and terms", "Review settlement and preserve net", "Verify completed share" and "Review wallet release". None of them says "pay the booster less" or "pay nothing".
- Paying less today means: propose a revision, wait for the booster to accept, verify the share, then release. That is four steps, and one depends on the person whose pay is being cut. The owner could not finish it.
- A proposal that replaces an accepted amount needs 10+ characters of internal evidence. The UI never says so (the evidence field is not marked required, and the client check covers only settlement and verify). The server then refuses with a generic message.
- The facts are a pile of one-liners: "USD 15.00 agreed net", "Settlement review · Revision 1", "Work approval / Earnings release", "Agreed pay becomes available…", "Open source work", "Beneficiary: …", "Accepted 11/6/2026…", "Before release: Staff need to approve the completed work. Staff need to review the agreed settlement."
- Errors and notices render above the legend, far from Confirm, and the Confirm button stays disabled until a checkbox is ticked.

### Decision: one new staff action, "Set final pay"

**When it is offered** (matches the draft `finalPayAllowed`): the share is not released and the order was cancelled, rejected or expired; or a refund was recorded (`settlement_required`); or this is a previous booster's share after reassignment. Otherwise the page keeps the normal path (section "Normal completion" below).

**When it is blocked**: an open service case on the order (`pay_case_open`). The panel stays visible with the button disabled and one line, "Close the open case on this order first.", plus a link **Open case** to `/admin/orders/{id}?section=payment`. Nothing else blocks setting the amount.

**Final pay also pays out in the same step: yes.**

- Staff decide alone, so no one else needs to act between "decide" and "pay". A second step only asks the same person the same question again, and that second step is exactly what lost the owner.
- The decision already is the review: it settles the refunds it saw and approves the share it pays (the draft writes `settlement_*` and `work_approved_*` in the same transaction).
- Payouts cannot be clawed back, so the protection is a confirmation dialog showing the exact amount, plus the existing recent verification on the staff action. That is stronger than today's checkbox.
- The one exception is a **customer refund still processing** (`financial_review_pending`). The amount is saved and the payout waits. The page says so, and a **Pay USD {amount}** button appears and becomes active once the refund finishes. The client always sends `release: true`. If the response has no `released`, the client shows the "saved, not paid" state; it never assumes success.
- With **None**, nothing is credited and the share closes (the draft records a zero release only when eligible). The booster is told.

### Layout of the earnings detail (admin), in order

1. Back link **← Booster pay** and a quiet text button **Refresh** (not a filled button).
2. Heading: `{game} · {service}`, with a sub-line `{booster alias} · Order {first 8}` linking to the order.
3. **Status chip** plus one line (table below).
4. The **Final pay** panel, when offered (below). In that state it replaces every other action button.
5. Facts grid, two columns (one at 600px and below): Agreed pay · Paid out · Order status · Accepted on.
6. Closed disclosure **Work and pay terms** (full accepted terms, unchanged).
7. Closed disclosure **History** (agreement revisions and events, with mapped action names: proposed → "Offer sent", accepted → "Accepted", declined → "Declined", final_set → "Final pay set", released → "Paid out", reassigned → "Booster changed"; never `replaceAll("_"," ")`). The reference ID moves in here.

Status chip and line:

| State | Chip | Line |
|---|---|---|
| Final pay needed | Your turn | This order was cancelled. Decide what {alias} gets for the work done. (refund: "The customer was refunded. Decide…"; reassignment: "{alias} was replaced. Decide…") |
| Case open | Waiting | An open case on this order must close first. |
| Saved, refund processing | Waiting | Final pay is set to USD {x}. It's paid once the customer's refund finishes. |
| Paid out | Done | {alias} was paid USD {x} on {date}. |
| Closed at zero | Done | Closed with no pay on {date}. |
| Normal, awaiting acceptance | Booster's turn | Waiting for {alias} to accept USD {x}. |
| Normal, ready to pay | Your turn | Work approved. Pay {alias} USD {x}. |
| Normal, work not approved | Waiting | Pay is released after the work is approved. |

### Final pay panel

Heading **Set final pay**, then:

1. Line: "Agreed pay: USD 15.00". If the view can supply the refunded total for the order, add "Customer refunded: USD 25.00" (recommended small view addition; staff-only).
2. Radio group, legend **How much does {alias} get?**
   - **Full**, USD 15.00
   - **Part**: reveals **Amount (USD)**, with the helper "From USD 0.01 to USD 14.99."
   - **None**, USD 0.00
   No option is preselected.
3. **Why (the booster sees this)**, textarea, helper "At least 10 characters."
4. **Staff note (optional)**, textarea, helper "Only staff see this." It maps to `evidence` and is optional, as in the draft.
5. One summary line, which updates as staff choose:
   - "{alias} gets USD 8.00, paid to their wallet now."
   - "{alias} gets nothing. Their pay for this order closes."
   - If a refund is still processing: "{alias} gets USD 8.00 once the customer's refund finishes."
6. Error summary area (server errors without a field), then the button:
   - **Pay USD 8.00** / **Pay USD 15.00** / **Close with no pay**
   - The button is enabled whenever the panel is offered and not blocked. Pressing it validates every field at once, puts the errors inline and focuses the first.
7. Confirmation `FormDialog` (small, not sticky):
   - Title: **Pay Mina USD 8.00?**, or **Close Mina's pay with nothing?**
   - Facts: Order · Agreed USD 15.00 · Final USD 8.00 · Why: "{reason}".
   - Line: "This can't be undone. Mina is told the amount and why."
   - Buttons: **Pay now** / **Close with no pay** (primary) and **Back**.
   - Recent verification, if needed, runs through the existing action-verification modal after this confirm, and the request is resent once.

Errors:

| Case | Where | Text |
|---|---|---|
| No option chosen | Radio group | Choose Full, Part or None. |
| Part, empty or not money | Amount | Enter an amount, such as 8.50. |
| Part, 0 | Amount | For no pay, choose None. |
| Part, at or above agreed | Amount | Enter less than USD 15.00, or choose Full. |
| Server: above agreed | Amount | Enter at most USD 15.00, the agreed pay. |
| Reason under 10 | Why | Write at least 10 characters. |
| Note over 2,000 | Staff note | Keep this under 2,000 characters. |
| `pay_case_open` | Panel line | Close the open case on this order first. |
| `pay_offer_changed` | Above the button | This pay changed while you were here. We've loaded the latest; check it and try again. |
| `pay_final_not_allowed` | Above the button | Final pay is only for cancelled, refunded or reassigned work. |
| `pay_not_agreed` | Panel (replaces the form) | {alias} never accepted pay for this order, so there is nothing to pay. Withdraw the offer instead. (Show **Withdraw offer**, which is the existing cancel action.) |

Done states:

- Paid: the panel is replaced by "Paid USD 8.00 to {alias}. They've been told why." (`role="status"`, focus moves there).
- Saved, not paid: "Final pay set to USD 8.00. It will be paid once the customer's refund finishes." with a **Pay USD 8.00** button, disabled until `release_eligible` and then active. It opens the same confirm dialog.
- Zero: "Closed. {alias} gets nothing for this order and has been told why."

### What the booster sees (Pro, `/booster/earnings/{id}`)

No accept or decline buttons for a final pay. Top card:

- Chip **Final pay**. Big figure **USD 8.00**, sub-line "Agreed: USD 15.00".
- **Why:** {reason}, verbatim and fully visible, never inside a disclosure.
- One status line, either "Paid to your wallet on 7 Nov, 14:02." with a link **Open wallet**, or "Not paid yet: we'll pay it once the customer's refund finishes.", or "No pay for this order."
- The notice (bell and email, `order_staff`): "Your pay for {game} · {service} was set to USD 8.00. Reason: {reason}"
- History lists "Final pay set by PLAYORA support". The admin's name is not shown, matching the existing support label. The staff note is never shown.

The booster's earnings list shows status "Final pay · USD 8.00" in place of "Agreement closed" or "Credited to wallet".

### Normal completion (unchanged rules, plainer UI)

- Hide "Review settlement and preserve net" and "Verify completed share" from the UI. Final pay covers every case they served (settlement after refund = Final pay → Full; previous share = Final pay). The endpoints stay.
- "Propose revised net and terms" becomes **Change pay offer**, shown only while the order is active (queued, in progress or on hold) and not released. It keeps booster acceptance, because work is still running. Evidence becomes required when it replaces an accepted amount, labelled **Staff note**, with the helper "Required when changing accepted pay. At least 10 characters."
- "Review wallet release" becomes **Pay {alias} USD {x}**, shown only when `release_eligible`. It opens the same confirm dialog, with a **Staff note** field (min 10, server rule) in the dialog. The checkbox goes, because the dialog replaces it.
- When it is not eligible, there is no grey button; the status line says why (the `release_blocks` labels, plainly: "Waiting for the work to be approved.", "A case on this order is open.", "The customer's refund is still processing.").

### Admin order page link

On a cancelled or refunded boost with an unreleased share, the admin Work tab shows a callout above everything: "Set {alias}'s final pay." → **Set final pay**, linking to the earnings detail. If the admin order clarity can know this cheaply, the Cancelled banner's primary action becomes **Set booster's final pay** in place of "See activity". Otherwise the callout alone is enough for this round.

---

## 3. Customer purchase review and checkout

### What is wrong

Screens: `review-*.png`, `customer-overview-awaiting-*.png`, `customer-payment-awaiting-*.png`, `wallet222/checkout-funding-*.png`.

- After "Create package order" the customer lands on **Overview**, not on payment. Overview shows two pay buttons ("Pay now" in the banner, "Continue to payment" in the Accepted total card), plus "Payment has not been verified. Work cannot start yet."
- The order steps read "Request received · Review agreement · Paid · Completed". A fixed package has no agreement to review.
- On the Payment tab, the banner's "Pay now" still shows above the real pay form, so there are two primaries on one screen.
- The pay form: "Payment and receipts" (h2) is smaller than "How you will pay" (h3). "Order total" is repeated twice at 390 (the price lines plus the total). "Available cash" and "Eligible spending credit" are shown and then split again. The consent is a 2-line legal sentence. "No payment has been recorded for this order." and "Contact order support" sit under an unpaid order.
- The review dialog says "Create package order", which does not tell the customer they are about to pay. Two steps, two consents and two pages are never shown as one flow.

### Decided flow: two steps, shown as one

Both consents stay, because the funding split exists only once the order and its contract exist.

**Step 1, the review dialog** (`PurchaseReviewDialog`, unchanged shell and section order).

- A small stepper in the header under the item line: **1 Review · 2 Pay** (the current step bold). The same stepper appears on the payment card.
- *What you're buying*: the facts grid. Replace "Availability and coupon eligibility are checked when you submit." with "We check availability when you continue." For custom requests: "No price yet. We'll send one for you to accept before you pay."
- *What happens next*, for a package:
  1. Confirm your order.
  2. Pay from your PLAYORA wallet. Nothing is charged until you pay.
  3. We assign a booster, then you add your game IDs.
- For a custom request:
  1. Send your request. Nothing is charged.
  2. We send you a price, or ask a question.
  3. Accept the price, pay from your wallet, and we assign a booster.
- *Terms*: unchanged closed disclosure **Order terms**.
- Footer: Total; checkbox **I accept the order terms and this price.** (custom: **I accept the order terms and ask for a price.**); errors; button **Continue to payment** (custom: **Send request**). Busy: "Creating your order…" / "Sending…".
- Signed out: "Sign in to continue." as the link, then "Your choices stay in this tab for 15 minutes. Private details are not saved."
- Conflict: "The price or availability changed." plus a secondary button **Check again** (replaces "Refresh package price and availability").

**After step 1:** navigate to `/orders/{id}?section=payment` and move focus to the payment heading. Accepting a custom quote on Overview does the same.

**Step 2, the Payment tab while awaiting payment.**

The banner keeps its turn chip, headline and reason. Its primary button is hidden while the Payment tab is open, because the pay button below is the one action. On other tabs it stays **Pay now** and links to the Payment tab.

Pay card, in order:

1. Stepper **1 Review · 2 Pay**.
2. h2 **Pay for your order**.
3. Total row: "Total" with **USD 25.00** large, or with a struck price and badge when discounted. One total only: the price lines move into a closed disclosure **Price details** when there is more than one line, and are hidden when there is one line equal to the total.
4. h3 **From your wallet** (same size as other h3s, smaller than the h2), then a 2-row grid:
   - Spending credit: USD 5.00 (row hidden when 0)
   - Cash: USD 20.00
   - Then one quiet line: "You have USD 80.00 cash and USD 5.00 credit."
5. Closed disclosure **Payment terms** (the full policy and remedies, unchanged). Add one line at its top: "Credit is used first. A refund goes back to the same cash and credit."
6. Checkbox: **I agree to the payment terms and to pay USD 25.00 this way.**
7. Error area.
8. Button **Pay USD 25.00** (busy: "Paying…").

Remove from the unpaid state: "Payment and receipts" eyebrow and heading, "Receipts / No payment has been recorded", and the "Contact order support" link. Help is its own tab, and Messages is in the banner on other states.

### Payment states (awaiting)

| State | Shown instead of or beside the button | Text |
|---|---|---|
| Loading | Skeleton rows, button disabled | Checking your wallet… |
| Not enough funds | Replaces grid and checkbox | **You need USD 12.00 more.** Top-ups have a minimum amount. → **Add funds** (primary) |
| Wallet on hold | Replaces form | Your wallet is on hold. Message support before paying. → **Message support** |
| Price check expired | Above the checkbox; tick cleared | This check expired. → **Check again** |
| Wallet or funding read failed | Replaces form | We couldn't check your wallet. → **Try again** |
| Checkout off | Replaces form | Payments are paused right now. Your order is saved; come back later. |
| Pay refused, fresh consent needed | Above the button; tick cleared | That didn't go through. Check the amounts and try again. (mapped codes keep their own message) |
| Paid | Card replaced by the paid state below; focus to the banner | Banner: "Paid. We're choosing your booster." |

**Top-up return:** `/account/wallet?action=topup&order={id}` must show **Back to your order** (to `/orders/{id}?section=payment`) beside the top-up result once the top-up is confirmed. If the wallet page does not yet use the `order` parameter, add it; the parameter is already preserved by `identity/portal.ts`.

### Order steps

Replace the single label list:

- Package: **Ordered · Paid · In progress · Done**
- Custom: **Requested · Price accepted · Paid · Done**

Overview's Accepted total card: drop the "Continue to payment" button (the banner has it). Status line: unpaid "Not paid yet."; paid "Paid."; retired "This price was replaced."

---

## 4. Customer Payment section (after payment)

### What is wrong

Screen: `customer-payment-paid-*.png`. The wallet payment shows twice: as an attempt card ("Paid from PLAYORA wallet · settled") and as a receipt ("PLAYORA wallet · allocated"). Raw states appear (`settled`, `allocated`). The receipt ID is a bare UUID in a disclosure. Refunds are not on this tab at all; they are under Help.

### Layout, in order

1. h2 **Payment**.
2. Paid card:
   - Line 1: **Paid USD 25.00** with the date, "6 Nov, 13:31".
   - Line 2: "From your wallet: USD 20.00 cash and USD 5.00 credit." (credit part omitted when 0.)
   - Link **See it in your wallet**.
3. **Refunds**, shown only when any exist. One row per refund:
   - "USD 25.00 to your wallet", with a status chip: Waiting for approval / Sent to your wallet / Cancelled.
   - When sent: "USD 20.00 cash and USD 5.00 credit back." and **See it in your wallet**.
   - The refund terms go in a closed disclosure per row.
4. Closed disclosure **Payment terms** (the accepted policy, unchanged).
5. Closed disclosure **Receipt details**: receipt ID, payment ID and exact time.

For legacy crypto attempts, keep the existing card. Map the state words (`settled` → Paid, `awaiting_payment` → Waiting for payment, `expired` → Expired, anything else → "Being checked"), and keep the sentence "Please do not send another payment for this order."

State map for receipts: allocated, settled or confirmed → Paid; anything else → Being checked. Never print a raw state.

---

## 5. Customer Help and case section

### What is wrong

Screens: `customer-help-none-*`, `customer-help-request*`, `customer-help-case-waiting-*`, `customer-help-case-decided-*`, `customer-help-case-dialog-*`.

- The first thing on the tab is a filled button, "Refresh cases and order".
- "Request a service review" is formal language for "something's wrong". The minimum of 10 characters is only learned from the error. The dialog repeats the error twice (summary box plus inline), and the order UUID wraps over two lines.
- "Refunds aren't automatic." appears on the card and in the dialog. It is true but reads as a refusal.
- A decided case shows "Proposed outcome: cancel." (a raw key) and "Appeals used: 0." with a seconds-precise timestamp.
- The refund amount is hidden behind "1 refund record needs review. Open refund history…" and a closed disclosure.
- In the case dialog, **support's decision text is inside the closed "Case updates · 2 shown" disclosure**, so the customer is asked to accept a decision they cannot see. Accept and Appeal sit below the reply box, off screen at 390. "Refunds have their own approval … below" points at something not in the dialog. The case UUID is shown.

### Layout of the Help tab, in order

1. h2 **Help**.
2. **Active case card**, when a case is open:
   - Kind as h3 (customer labels below) and a status chip.
   - One "what's needed" line (table below).
   - **Support's latest message**, quoted in full with a left rule and "PLAYORA support · {date}".
   - The decided state only: **Decision:** {outcome label}, then the refund line when a refund exists for this case ("Refund: USD 25.00 to your wallet"), then "You can appeal until {Mon 9 Nov, 12:44}." The appeals count shows only when it is above 0: "You've appealed once."
   - One primary button (table below).
3. **Refunds**, when any exist: the same rows as on the Payment tab. Open, not in a disclosure.
4. **Something wrong?** block, shown only when no case is open. Two rows:
   - **Ask a question**, "Chat with us about this order." → **Open messages** (secondary).
   - **Report a problem**, "We pause the work and look into it." → **Report a problem** (secondary; opens the dialog).
5. Closed disclosure **Past cases · {n}**, unchanged behaviour, with customer labels.
6. Quiet text button at the very bottom: **Refresh**.

Customer labels:

| Kind | Label | Outcome | Label |
|---|---|---|---|
| dispute | The work isn't right | retain | Keep the order as it is |
| cancellation | Cancel my order | continue | Continue the work |
| no_show | The booster missed a session | rework | Redo the work |
| missed_target | The target wasn't reached | cancel | Cancel the order |
| payment | Payment problem | | |

Case states, chips and the one action:

| State | Chip | What's needed line | Button |
|---|---|---|---|
| open / awaiting_staff | We're looking | We're looking into it. Work is paused meanwhile. | **Open case** (secondary) |
| awaiting_customer | Your turn | We need a reply from you. | **Reply** (primary) |
| decided | Your turn | Read our decision, then accept it or appeal. | **See decision** (primary) |
| appealed | We're looking | We're reviewing your appeal. | **Open case** (secondary) |
| closed | Closed | (in Past cases) | **View** |

### Report a problem dialog

- Title **Report a problem**. Description: "Order {first 8}" (not the full UUID).
- **What's wrong?** select with the kind labels above, no default ("Choose one").
- **Tell us what happened**, textarea, helper "At least 10 characters. Add photos in Messages."
- One line: "Work pauses while we look into it. If a refund is due, we'll show it here before we send it." This replaces "Refunds aren't automatic", and stays true because refunds are proposed and approved, never automatic.
- Button **Send**; busy "Sending…".
- Errors only inline at the field, with focus on it. Drop the duplicate summary box when every error has a field.
- Done: the dialog closes, the case card appears with the status "Case opened. We'll reply here and by email if you've turned that on." Only say email if notify_updates is true; otherwise "We'll reply here."

Errors: kind missing → "Choose what's wrong."; text under 10 → "Write at least 10 characters."; already open (conflict) → "You already have an open case. Reply there." with **Open case**.

### Case dialog (customer)

Title: `{kind label}` with the chip. Body, in order:

1. Decided only: **Our decision** block, open:
   - outcome label;
   - support's decision note, in full;
   - the refund line for this case;
   - the deadline line.
2. Footer actions (sticky `FormDialog` footer):
   - Decided: **Accept** (primary), **Appeal** (secondary; only before the deadline).
   - Other open states: **Send reply**.
3. Reply box **Your reply**, helper "At least 10 characters. Add photos in Messages." In the decided state it is labelled **Why you're appealing**, with the helper "Needed only to appeal. At least 10 characters."
   - The server currently requires a 10+ character note on every case change, including accept (`payments/cases_change.go:15`). Decision: **Accept needs no typed note.** The server stores the fixed note "The customer accepted the decision." when accept is sent with an empty note. Reply and appeal keep the 10-character minimum. Accept stays an explicit button press on a visible decision, so no protection is lost.
4. **Updates**, open, newest first: role ("You" / "PLAYORA support"), mapped action ("Opened", "Replied", "Asked for details", "Decision", "Accepted", "Appealed", "Closed"), date, then the note.
5. Closed disclosure **Your order's terms** (the agreed remedies and the account terms, unchanged and complete).
6. Remove the case UUID from view; keep it in the terms disclosure as "Case reference".

Confirm before accept: no extra dialog. The decision is visible and the button is explicit. After accept: "Done. The case is closed." Appeal: "Appeal sent. We'll review it."

---

## 6. Admin payment and case section

### What is wrong

Screen: `admin-payment-cases-*.png`.

- The section mixes payment evidence, cases and refunds with filled "Refresh" buttons looking like the main actions.
- Raw kind and outcome keys appear (`record.kind.replaceAll`, "Proposed outcome: cancel.").
- After a cancellation, nothing tells staff what is left to do (customer refund, then booster final pay).

### Layout of "Payment & cases", in order

1. h2 **Payment & cases**.
2. **After cancellation** checklist, shown when the order is cancelled, or a case outcome is cancel, or any refund exists. Each row: status, then a link or button.
   - "Case decision": Done / **Open case**
   - "Customer refund": Not proposed → **Propose refund**; USD 25.00 waiting for approval → **Review refund**; USD 25.00 sent → Done
   - "Booster pay": Not set → **Set final pay**; Set to USD 8.00, waiting for refund → link; Paid USD 8.00 → Done; No booster → hidden
3. **Payment** summary: the same one-line paid card as the customer's, plus a receipt disclosure with IDs, and a link to the customer's wallet entry.
4. **Case** card (the selected case):
   - the kind label (same labels as the customer's) and the staff chip;
   - the next-step line ("Reply needed from you", "Waiting for the customer", "Decision sent; waiting for the customer or the appeal window to end on {date}");
   - **Review case** (primary when it's staff's turn, otherwise secondary).
   - The case select options use labels: "Cancel my order · Waiting for customer · 6 Nov".
5. **Refunds** (unchanged controls, plain status words).
6. Quiet text button **Refresh** at the bottom, replacing both filled refresh buttons.

### Case review controls (admin)

| Element | Text |
|---|---|
| Message label | Message to the customer |
| Message helper | At least 10 characters. |
| Internal label | Staff note (only staff see this) |
| Internal helper | At least 10 characters when you decide. Never paste passwords or codes. |
| Decision select label | Decision |
| Options | Keep the order as it is / Continue the work / Redo the work / Cancel the order |
| Helper when Cancel is chosen | The customer must accept. Propose their refund separately in Refunds, then set the booster's final pay. |
| Buttons | **Send reply** · **Send decision** · **Close case** (finalize; disabled with the line "You can close it after {date}, when the appeal window ends.") |
| Footer line | A case can't close while a refund is still open. |

Errors are inline at the fields (the existing `useEditorValidation`), with no duplicate summary when every error has a field.

---

## Review gate

The designer reviews the implemented screens at 390 and 1440 against this document, using the harness and the existing fixture specs. The items checked are:

- every state in the tables;
- the error placement next to the field or the button;
- the absence of raw keys, `net`, `agreement revision`, `settlement`;
- one primary action per state;
- the customer never seeing booster pay.

Findings go back to the engineer until PASS.

---

## Review round 1 (7 November 2026)

**Verdict: FAIL.** One blocker and three major findings. Areas 1, 4 and 6 pass with minor findings only.

### What was reviewed

- The engineers' renders in `.cache/flow231/after/`.
- My own renders in `.cache/flow231/review1/`, at 390 and 1440 (`node .cache/flow231/harness/review1.mjs [filter]`). These cover the assign form (empty submit, server field issue, `booster_not_eligible`, stale order, no boosters), every earnings state (final pay needed, field errors, Part, confirm, server refusal, refund processing, case open, saved, paid, zero, normal ready, normal active), the booster's final-pay card (paid and saved) and the admin decision form (open case, field errors).
- The code in the working tree.

Harness note: the admin session mock now matches `tests/fixtures/wallet222/data.ts` (CSRF token of 48 characters, owner capabilities). With the earlier mock, every POST failed on the session read. That caused the "Sign-in context changed" and "The service is unavailable" messages in round 0; they were not product defects.

### 1. Assign booster: PASS

Every field is checked at once, each error sits on its own field, and the summary lists all five. Server issues land on their field (`pay_terms`). `booster_not_eligible` reads "Mina can't take orders right now. Choose another booster." on the Booster field. A stale order shows the changed-order message above the button.

| Severity | Element | What's wrong | Fix |
|---|---|---|---|
| minor | No-booster state (`review1/assign-nostaff-*`) | The pay, terms, message and checkbox fields still show under "No booster can take orders yet", so the admin can fill a form that cannot be sent. | While the list is empty or failed, show only the notice and **Check again**; hide the other fields and the button. |

### 2. Booster final pay: FAIL

The panel, the confirm dialog, the admin outcome and the booster's card follow the decisions. Normal completion shows one **Pay Mina USD 15.00** action. An active order shows only **Change pay offer**.

Deviation accepted: a booster accepting pay still ticks "I accept USD x for this work." This is the booster's own consent, and pressing without the tick names the field, so it is not the owner's "nothing happens" problem.

| Severity | Element | What's wrong | Fix |
|---|---|---|---|
| **blocker** | `FinalPayPanel` (`earnings/final-pay.tsx`), after **Pay now** | A refusal without a field shows nothing at all: the dialog closes and the panel looks unchanged (`review1/earn-final-server-error-*`, with `pay_final_not_allowed`). The panel renders no `ErrorNotice`, so `pay_final_not_allowed`, `pay_case_open`, `pay_offer_changed`, a recent-verification failure and network errors all vanish. This is the owner's complaint #1 again, on the new screen. | Render `<ErrorNotice error={error} hideIssues />` directly above the panel's button, inside `ActionFields`, so it is found and focused. Field issues stay inline. Add a component test for one of these codes. |
| **major** | Button, summary and confirm dialog when the customer's refund is still processing (`review1/earn-final-refund-pending-*`) | The summary correctly says "Mina gets USD 8.00 once the customer's refund finishes." But the button says **Pay USD 8.00**, and the dialog says "Pay Mina USD 8.00?", **Pay now** and "This can't be undone". Nothing is paid in this state, so staff are told they paid when they only saved an amount. | When `financial_review_pending` is present: button **Set final pay to USD 8.00**; dialog title "Set Mina's final pay to USD 8.00?"; line "It's paid once the customer's refund finishes. Mina is told the amount and why."; dialog button **Save**. For zero, keep the current wording: zero closes the pay without a payout. |
| minor | Saved state (`review1/earn-saved-*`) | The same sentence appears twice: in the status line ("Final pay is set to USD 8.00. It's paid once…") and in the outcome line ("Final pay set to USD 8.00. It will be paid once…"). | Drop the outcome paragraph when the status line already says it; keep it only as the post-save `role="status"` announcement. |
| minor | Part amount field | Two helpers stack: the `MoneyInput` default "Enter an amount such as 12.50." and the range "From USD 0.01 to USD 14.99." | Pass the range as the field's own help, replacing the default. |

### 3. Customer purchase review and checkout: FAIL

The stepper, the copy, landing on Payment, a single total, the hidden banner button on the Payment tab, the plainer wallet split, and the not-enough-funds and wallet-on-hold states all match the decisions.

| Severity | Element | What's wrong | Fix |
|---|---|---|---|
| **major** | **Continue to payment** (`orders/submit.tsx`, `disabled={!accepted \|\| pending}`) and **Pay USD 25.00** (`payments/checkout.tsx`, `blocked` includes `!accepted`) | Both buttons stay disabled until the checkbox is ticked, and pressing them gives no reason. This is the failure the owner reported on Assign, and Assign and booster accept no longer behave this way. | Keep the buttons enabled when consent is the only thing missing. On press, show the error on the checkbox and focus it: "Tick this to accept the order terms and price." / "Tick this to agree before paying." Every other blocked reason (loading, expired, short, frozen) keeps its own visible state, as now. Consent rules and the funding-token binding do not change. |

### 4. Customer Payment section: PASS

The paid card replaces the duplicate attempt and receipt. Raw states are gone. Refund rows show the amount and status openly. Terms and receipt details are closed disclosures.

| Severity | Element | What's wrong | Fix |
|---|---|---|---|
| minor | "See it in your wallet" in a sent refund row (`after/customer-payment-refund-390`) | It renders as plain text, unlike the same link in the paid card, so it does not read as a link. | Use the same link style as the paid card's link. |

### 5. Customer Help and case section: FAIL

The decision, refund and deadline are now visible on the card. The dialog leads with **Our decision**. Accept and Appeal sit in the sticky footer. The note is needed only to appeal. The "Report a problem" dialog shows inline errors and a short order reference, and the plain kind and outcome labels are in place.

| Severity | Element | What's wrong | Fix |
|---|---|---|---|
| **major** | Status banner versus the Help case card (`after/customer-help-case-decided-*`) | The case card says **Your turn**, "Read our decision, then accept it or appeal." But `order-clarity-customer.ts` maps any open case (`next.case_open`) to **PLAYORA's turn**, "Work is paused while a help request is open." When the case is `decided` or `awaiting_customer`, the page's main status points the wrong way. Without a work record (no booster yet), the banner ignores the case entirely and says "Paid. We're choosing your booster." | Feed the active case state into customer clarity. For `decided`: **[Your turn]** "Read our decision on your help request." → **See decision** (Help). For `awaiting_customer`: **[Your turn]** "We need a reply about your help request." → **Reply** (Help). For open or appealed: keep **[PLAYORA's turn]** "Work is paused while we look into your help request." → **Open Help**. This must hold with and without a work record. The customer's Cases list is already loaded on the page and can supply it. |
| minor | Support message byline "PLAYORA support · 6 Nov, 16:30" in the case card | It renders inside a dark filled box with large padding, so it looks like a separate broken element rather than the quote's attribution. | Find the inherited rule giving `.case-support-byline` its background and padding (a generic `p` or `footer` rule in the order section) and reset it, so the byline reads as quiet text under the quote. |

### 6. Admin payment and case section: PASS

The after-cancellation checklist (case, customer refund, booster pay) is clear, and each row has one action. Payment is one line. The case card has a chip and a next-step line. Decision labels are plain, and the helper under "Cancel the order" names the next steps. Field errors are inline, and the disabled **Close case** explains itself. The admin order callout "This order ended. Decide the booster's final pay. → Set final pay" is in `admin-workspace.tsx`. I did not render it in the full order page; I checked it in code only.

No findings that block. The refund row's "This item is unavailable…" and "Refund history · 0 records" next to a pending refund come from the harness mocks, not from the product.

### Round 2 needs

- Fix the blocker and the three majors above.
- Re-render, at 390 and 1440:
  - `earn-final-server-error` and `earn-final-refund-pending`, plus the confirm dialog in that state;
  - review and pay pressed without the tick;
  - the customer Help tab and banner with a decided case, with and without a work record.

---

## Review round 2 (7 November 2026)

**Verdict: PASS.** All six areas pass. Every round-1 finding is fixed, and no regressions were found.

### What was reviewed

Renders at 390 and 1440:

- `.cache/flow231/review2/`, from `harness/review2.mjs`, my round-1 script with one added scene: the confirm dialog while a refund is processing.
- `.cache/flow231/review2/cases/`, from `harness-cases/review2.mjs`, the engineers' case script with two added scenes: Overview with a decided case and with a case waiting on the customer.
- The engineers' `after/*untick-press-*`.

The engineers' `admin-payment-cases-open` scene times out because it picks Decision on a case waiting for the customer, where no Decision control is offered. That is the scene, not the product: `review2/admin-case-open-errors` renders the decision form with both field errors on an open case.

### Verdicts

| Area | Verdict | Round-1 finding | What the render shows now |
|---|---|---|---|
| 1. Assign booster | PASS | No-booster state showed the form | Only the notice and **Check again** show (`assign-nostaff`). The other assign states are unchanged and correct. |
| 2. Booster final pay | PASS | Blocker: refusals without a field were invisible | "Final pay can only be set after a cancellation, refund or reassignment." sits directly above **Pay USD 8.00** as an alert (`earn-final-server-error`). |
| | | Refund-processing wording | Button **Set final pay to USD 8.00**. The dialog reads "Set Mina's final pay to USD 8.00?", "It's paid once the customer's refund finishes. Mina is told the amount and why." and **Save** (`earn-pending-confirm`). The normal state still reads **Pay USD 8.00** / **Pay now**. |
| | | Duplicated sentence; double helper | The saved state says it once. Part shows only "From USD 0.01 to USD 14.99." |
| 3. Purchase review and checkout | PASS | Disabled until ticked | Both buttons stay enabled. Pressing unticked shows "Tick this to accept the order terms and price." / "Tick this to agree before paying." on the checkbox. Consent and the funding token are unchanged. |
| 4. Payment section | PASS | Unstyled refund link | The link is styled (`.case-refund-row > a`). |
| 5. Help and case section | PASS | Banner contradicted Help | Decided case: the banner reads **[Your turn]** "Read our decision on your help request." with **See decision**, on Overview, with no booster assigned. The Help tab matches the case card and hides the banner's button. `order-clarity-customer.ts` checks the case state before the work state, with or without a booster, and falls back to the open-case row from `next.case_open` if the case read fails. |
| | | Byline in a dark box | The byline is now quiet text under the quote. |
| 6. Admin payment and cases | PASS | None | No change, no regressions. |

### Not covered

- Banner wording for a case waiting on a booster is checked in code only.
- No WebKit run, no real-backend journey and no person running the acceptance script.
- The shared `ErrorNotice` renders as plain alert text. This was not changed here and was not judged in this review.

---

## Delivery record (7 November 2026), FLOW231

The owner asked for four things:

- show errors when a booster assignment has bad fields;
- a way to cancel or part-pay a booster after a cancelled and refunded boost;
- a better payment and case section;
- a simpler customer buying flow.

The senior designer was to decide, then review in round trips.

The owner chose **"Staff decides alone"** for booster pay. After a cancellation, refund or reassignment, staff set the final pay from USD 0.00 up to the agreed amount, with a reason. The booster is told the amount and why, and does not need to accept.

### What changed

- **Assign booster.**
  - Every bad field gets its own error at once, and focus moves to the first one.
  - The server names fields too: `assigned_id`, `reason`, `pay_net_minor`, `pay_terms`.
  - An ineligible booster is reported on the Booster field.
  - Save is never disabled for bad input.
- **Final pay.**
  - New endpoint: `POST /api/v1/admin/finance/booster-earnings/{id}/final`.
  - It is allowed only when one of these holds:
    - the order was cancelled, rejected or expired;
    - the share is a former booster's;
    - the order completed and then had a refund.
  - A running order's pay changes only through an offer the booster accepts.
  - The amount is capped at the pay the booster agreed to, never at an earlier final amount.
  - It is refused while a case is open, and when the refunds changed since staff looked.
  - It pays out in the same step. While a refund is still processing, it saves the amount and pays when the same decision is retried after the refund finishes, never twice.
  - New codes: `pay_final_not_allowed`, `pay_not_agreed`, `pay_case_open`.
  - New booster notice: `pay_final_set`.
- **Pay pages.** Plain status lines and a "Set final pay" panel (Full, Part or None) with a confirmation. The booster sees a final-pay card with the agreed amount and the reason.
- **Customer buying.**
  - Purchase review shows steps.
  - "Continue to payment" opens the order's Payment section.
  - Consent buttons stay enabled; pressing one unticked shows the error on the checkbox.
- **Payment and Help.**
  - Payment and Help were rewritten with less text.
  - The customer sees the decision before accepting it.
  - The order banner follows the case state.
  - Accepting with no note stores "The customer accepted the decision."

Schema stays 60, with no migration.

### Checks

- **Designer:** round 1 FAIL, round 2 PASS on all six areas. The independent engineer review passed after fixes.
- **Server integration (isolated TiDB):** 25 of 29 passed first. Three final-pay tests then failed on a real defect: the refunds digest was 69 characters in a 64-character column. One test was stale and expected `ErrInvalid` where the assignment now names its fields.
  - The fix keeps the "seen" domain inside the hash, so the value is 64 characters.
  - The rerun passed all nine affected tests with `-race`: the four `TestBoosterFinalPay*` tests, `TestAssignmentRefusalsNameTheField`, and the four `TestBoosterEarnings*` tests.
  - `refunds_http_test.go` fails because its route was removed on 3 November. That failure is not related to this work.
- **Browser specs on the server, unpatched, desktop and mobile:**
  - orders, payments, support, catalog-admin, fulfillment and shop-purchase;
  - payment-hosted (20/20), checkout-preparation (4/4), discount-customer (25/25), game-configuration (6/6), wallet222 (28/28) and readability (10/10);
  - selling-flow;
  - wallet221: 16 plus one timeout where a fixture page took over 5 s to load on desktop. Its repeats passed.
- **Local:**
  - 306 component files, 1,945 tests;
  - tsc, eslint, prettier;
  - Go build and vet, race tests, golangci-lint 0 issues;
  - the contract copies match.

### Limits

- No WebKit run or real device.
- No person has run the acceptance script.
- No live payment, mail or provider test.
- A former booster gets no bell notice for final pay; they see it on their pay page.
- During the server run the production worker restarted once at 10:49 UTC, for an unknown reason (not out of memory). Its logs were not read.

### Required release remediation

Image build `42380390835` for `60a8f2f6` failed at the scanner image. Alpine's package index no longer has `zlib=1.3.2-r1`; it now offers `1.4-r0`.

Local Trivy 0.74.0 scans of the patched images found three more fixable HIGH findings:

- CVE-2026-107891 in musl, in the scanner and the gateway;
- CVE-2026-78661 in `golang.org/x/net` v0.60.0, in the gateway's Caddy build.

The fixes:

- **Scanner:** `zlib=1.4-r0 musl=1.2.6-r3 musl-utils=1.2.6-r3`.
- **Gateway:** `zlib=1.4-r0 musl=1.2.5-r24 musl-utils=1.2.5-r24`, with Caddy built using `x/net` v0.62.0 and its declared minimums, `x/crypto` v0.58.0 and `x/text` v0.43.0.

These fixes were applied, not accepted. Both images then scanned clean locally:

- Caddy reports v2.11.4;
- ClamAV 1.5.3 runs, with musl 1.2.6-r3 and zlib 1.4-r0.

The backend, storefront and admin images had already scanned clean in the failed run. Application code is unchanged. The release build, scans, signatures and signed scanner controls run again on the new commit.

### Deployment (7 November 2026)

Signed `7b13ebb53d6d8ac77234a258f0f994985ec8b055` is live at schema 60, with no migration. It is `60a8f2f6` plus the image fix above.

The owner approved with "Yes, deploy it", answering "Deploy the payment, case and booster pay update to the live site?".

**Checks that passed**

- Exact CI `42382170372`.
- Image build and scans `42383683278` for all five images, then the signatures and the signed scanner controls.
- Server preflight, with an empty migration plan.
- Activation and final verification, with eight healthy services.
- 16 of 16 anonymous read-only live checks at 390 and 1440 pixels.
- The served assets contain the new code. The storefront has `purchase-steps` and "Report a problem". The admin portal has "Close with no pay" and `final-pay`.

**Failures, kept as evidence**

- Build `42380390835`: the zlib pin had been withdrawn upstream.
- Candidate scanner controls, attempt 1, failed on a stale package expectation. The run resumed at that step only, after review.
- The first live-check attempt found no browser on the host.

**Not covered**

- No signed-in live journey.
- No live payment, refund or payout.
- No person has run the acceptance script.

**Rollback and backups**

- The previous signed `3197bf9` is retained. Rollback is unqualified. Never migrate down.
- No pre-release backup was taken, under the standing pause. The latest scheduled backup finished at 16:32 Tehran before activation; its restore is untested.
- The 08:53 Tehran retention job failed today, and the cause is not established.
