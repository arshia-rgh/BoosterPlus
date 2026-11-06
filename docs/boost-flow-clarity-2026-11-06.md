# Boost flow clarity (6 November 2026)

## Owner's request

The owner ran one complete boosting purchase through to completed work as customer, admin and booster, then reported:

1. At buy time, after "Continue with this package", "Review fixed package" must not appear further down the page. It should be a modal, with better and more layered details. Shop and account purchases with the same pattern must be fixed too.
2. Overview → "Information shared with assigned staff" is very poor: names are not public names (`option_X`), and the text is flat and ugly.
3. The extra MLBB ID and Zone ID collected at fulfillment are useless. Sharing data belongs in chat with private fields. "Remove that totally."
4. When an admin tries to send a form in a chat, the form suddenly disappears, so the admin has to hurry. This must be fixed.
5. The fulfillment status update is very poor. Updates by an admin or booster appear as very small text. They must be fully visible and easy to notice, and show the status change from X to Y.
6. "Are you sure the messages have the right place in the chats (right/left)?"

Final test of the complete flow, in the owner's words: "We all are very confused, the steps are not clear, we always dont know what is the reason and what should do next, there are many unhandled error that we dont know what happened exactly, the ui/ux of forms, texts and not layered structures are very bad." Confusion is the biggest problem, and poor UI/UX is the other.

Owner corrections after the first report:

- Item 3 is withdrawn: "Keep the mlbb id and zone id, i think they are good to be kept, to later can validate the exact account (still we will deliver the account sign-in credentials from chat form)". The fields, their form and their requirement before work starts all stay. They must be presented clearly, and sign-in credentials still go only through the protected chat form.
- New item 7: "please make the chats better, make it smoother, make it like a little zoom-out". The chat should feel smoother and be slightly smaller and denser, so more of the conversation fits on screen.

Process the owner asked for: review these completely first; a senior UI/UX designer, senior product manager and senior software engineer talk together and decide the fixes; implement; then all three review, with as many round trips as needed, until all pass.

## Review of the code (root causes)

### 1. Review appears inline below the form

`frontend/app/catalog/dynamic-form.tsx` renders `SubmitOrder` (`frontend/app/orders/submit.tsx`) as a page section and scrolls to its heading. The section is flat: price, three loose paragraphs, a terms link, a checkbox and a button. It shows nothing about what was bought. The shop (`shop/public.tsx` "Review your purchase", `shop/supplier-purchase.tsx` "Review your order") and account (`resale/market.tsx`) flows use their own inline review blocks. A shared native modal already exists: `FormDialog` in `support/forms/dialog.tsx`, with a sticky header/body/footer layout.

### 2. Raw keys in shared information

`frontend/app/fulfillment/work-summary.tsx` prints `answerText(field.value)`, which prints stored values as they are. Select and rank answers are stored as option keys, so a package's `from_rank` shows `option_18`. The backend `SharedField` (`backend/internal/fulfillment/store.go`, `model.go`) sends only key, label and raw value. The booster's API deliberately has no catalog snapshot, so the browser cannot translate. Booleans, units, references and cosmetics have the same problem. The list is one flat `dl` inside a closed disclosure, with every field the same weight.

### 3. MLBB User ID and Zone ID at fulfillment (kept by owner decision)

The catalog's `rank_boost` service defines `player_id` and `zone_id` (both required) plus `coordination` with stage `fulfillment`. `frontend/app/fulfillment/handoff.tsx` collects them from the customer. `backend/internal/fulfillment/transitions.go` `handoffValidation` blocks Start and Resume with the `details` requirement until they are filled. The owner withdrew the removal: nothing here is removed and no catalog edit is needed. The remaining work is clarity: the customer must be told plainly to add these two values and why, and staff must see them under the player details.

### 4. The form disappears (confirmed cause)

`AdminOrderSession` in `frontend/app/orders/admin-workspace.tsx` reloads the order every 30 seconds. While that request runs, `loading` is true, and the Messages section passes `visible={visible && !suspended && !loading}`. In `frontend/app/support/thread.tsx`, `CreateChatForm` renders only under `admin && visible && !chat.error && !chat.loading`, so each reload unmounts the open dialog and its whole draft. `chat.error` from one failed background poll does the same. The admin therefore has at most 30 seconds. `FormEditor` also replaces its form with "Checking available forms…" whenever its options resource reloads, for example after an action verification.

### 5. Status updates are small and carry no change

`WorkSummary` shows the latest note as a plain paragraph, under a one-line "Status: on hold · Progress 0%". `Transition` writes an `order_events` row with `action` and `message`, but no previous or next state, so no screen can say "from X to Y". `History` in `frontend/app/orders/parts.tsx` shows raw actions such as "hold · booster" and lives in a closed disclosure for customers.

### 6. Chat sides are wrong in three-party chats

`thread.tsx` decides the side by role, not by person: `admin || booster ? sender_role !== "customer" : sender_role === "customer"`. In the shared coordination chat, an admin sees the booster's messages on their own side, and a booster sees the admin's on their own side. Only customer messages land on the left for staff. `messageView` in `backend/internal/conversations/messages.go` exposes `sender_id` to admins only and rewrites non-customer roles to `staff` for everyone else, so booster and support are also not told apart.

### Whole-flow confusion

- Who acts next is never stated. Start and Resume can be blocked by pay acceptance, a service case, details, game access or a session. The booster sees the first blocker; the admin sees none; the customer is only told to contact support.
- Readiness is booster-only, though `GET /admin/fulfillment/{id}/readiness` exists.
- The access steps are hidden. In account mode the admin must first enable shared coordination, then send a protected "Boosting account access" form, and tick "Also allow the currently assigned booster to view answers" (off by default). Otherwise the answered form does not count. The booster's message wrongly tells them to ask the customer to update it through their order.
- The server answers every blocked action with `fulfillment_conflict`, shown as "This work changed or is not ready. Refresh the order and check its assignment, payment and handoff status."
- Any error code missing from the map in `frontend/app/identity/api.ts` becomes "The service is unavailable. Please try again."
- Going on hold checks nothing, so the Start checks are first met at Resume.
- Customer next-step text in `orders/presentation.ts`, `experience/order-progress.tsx` and `fulfillment/work-presentation.ts` is generic and mentions handoff and fulfillment.

## Panel decisions (final, after two rounds)

The designer, product manager and engineer each gave an independent position, then ruled on one reconciled draft. No migration and no catalog edit are needed: schema stays at 60. Nothing here weakens financial, identity, credential or accepted-agreement rules.

### 1. Form and draft survival

Background reloads never unmount a dialog or disable a fieldset. Only lost access (`denied`) wipes data.

- `orders/admin-workspace.tsx`: remove `!loading` from the Messages `visible` prop; fieldsets at about line 160 disable only on manual refresh. `fulfillment/booster-workspace.tsx` fieldsets likewise.
- `support/use-chat.ts`: set `loading` only while no thread exists.
- `support/thread.tsx`: render the form toolbar under `admin && chat.thread`, using `hidden` or a disabled trigger rather than unmounting. Keep the message list mounted on non-denied errors, with a quiet retry notice. This reverses "Messages are hidden while access is checked", which all three accept.
- `support/forms/card.tsx`: snapshot the row while its answer dialog is open, closing on `denied`.
- `support/forms/create.tsx`: show "Checking available forms…" only on first load; keep the last good options.
- `support/order-messages.tsx`: coordination `checking` becomes `(loading && !data) || error`.
- `fulfillment/panel.tsx`: a failed refresh keeps Assignment and ExecutionActions mounted. Check `cases.tsx` around line 447 for the same dialog loss.

### 2. Chat sides and senders

- `messageView(row, admin, viewerID)` adds `mine` (`row.SenderID == viewerID`) and `sender_kind` (customer, booster, support for administrator and owner). `sender_id` stays admin-only.
- Right means I sent it, left means everyone else, with no role logic and no exceptions. Group on sender identity rather than label.
- Own messages read "You". Remove the "Staff" tag. Labels: customer sees "{alias} · Booster" and "PLAYORA support"; booster sees "Customer" and "PLAYORA support"; admin sees "{name} · Customer", "{alias} · Booster" and "{name} · Support". Chip text is 0.75rem.
- The chat header shows participants, for example "You, Alex (booster), PLAYORA support".

### 3. Chat smoothness and density

Density by CSS tokens in `support/chat.css`, never `zoom`. Chat is the one exception to the 1rem body rule.

| Token | Now | New |
|---|---|---|
| Message text | 1rem / 1.65 | 0.9375rem / 1.45 |
| Bubble padding | 0.8rem 1rem | 0.55rem 0.8rem |
| Message gap | 1rem | 0.625rem |
| Grouped margin-top | -0.55rem | -0.4rem |
| Body margin-top | 0.4rem | 0.2rem |
| Sender name | 0.875rem | 0.8125rem |
| Title | 1.125rem | 1rem |
| Header padding | 0.8rem | 0.5rem |
| Desktop composer | 1rem, min-height 3.5rem | 0.9375rem, min-height 2.75rem |

Timestamps stay at 0.75rem. Phone composer text stays at 16px so iOS does not zoom, and phone targets stay 44px; 32px controls only under `@media (pointer: fine)`.

Smoothness:
- Enlarge the embedded chat history toward the viewport (`chat.css:648` allows only 12–24rem). This gains more than shrinking.
- Hide `.chat-connection` when healthy. Show an overlay pill only after about 8 seconds of trouble, and move Refresh into Details.
- Hide the repeated header on grouped messages.
- Merge a sent message at once (`composer.tsx:205` discards it and waits for two GETs).
- Throttle `captureReading` with `requestAnimationFrame`.
- Skip state updates when `detail.version` is unchanged.
- Send `retry: 1000` on the stream.
- Make `.chat-new-messages` absolute, not in flow.
- Reserve height for "Loading form…" and attachment images.
- Add a `ResizeObserver` that keeps pinned users at the bottom. Use one bottom threshold for pinned and read.
- Smooth-scroll arrivals only, respecting reduced motion.

### 4. Sending a form

- Two steps, "Write" and "Check and send", in the sticky dialog layout. Lead with "What do you need?": Game sign-in (private), Ask a question, Send details. Expiry moves into "More options".
- `game_access` is offered only on shared fulfillment threads. `formRecipient` forces the customer as recipient and binds the assigned booster, so the share box goes away for it. Information forms keep it, default off.
- Default expiry is the lesser of 72 hours and the purpose's maximum.
- The form tells the customer the assigned booster will see the answers.
- Existing unbound forms never count (`booster_id` is immutable), so the admin must resend; readiness copy says so.
- A one-click prefilled "Request account access" appears after pay acceptance, deep-linking into the shared chat with the dialog preset. Fresh verification still applies. The form stays admin-requested, per CHAT154.
- On connection loss: "Connection lost. Your draft is safe." On success: close, plus "Form sent to customer".
- `Assign` creates the shared chat inside its own transaction with a create-if-missing helper, skipping its notices, never unpausing a paused thread, and mapping a constraint error to conflict. `OpenCoordination` stays. No backfill: threadless active orders keep the enable button, relabelled "Open the shared chat".

### 5. Purchase review modal

One `PurchaseReviewDialog` on `FormDialog` sticky mode, used by `orders/submit.tsx`, `shop/public.tsx`, `shop/supplier-purchase.tsx` and `resale/market.tsx`. Each flow passes only content and keeps its own logic. Full height at 600px and below.

- Header: "Review your order" and one line naming the item.
- Body, in order: *What you're buying*; *Your details* (public labels, masked recipient values); *What happens next* (three numbered steps); *Terms* (closed disclosures).
- Footer: total, checkbox, one primary button, errors directly above the button. Signed-out buyers get the sign-in link here, and the conflict refresh sits here.
- Custom quotes: same shell, no price, button "Send request".
- Remove scroll-to-review, "Back to account listing" and "Payment follows a saved agreement…". Replace the last with wording true to the wallet flow: the customer is not charged until they pay on the next page.
- `?step=review` reopens the modal after sign-in. Fix `submit.tsx:93`, which clears the tick on every window focus; clear only on `reviewKey` change.

What the engineer found will break:
- Recovery: `request-recovery.tsx:175` hides the form area, but a portaled modal stays on top and makes the recovery section inert. Suspend the modal while `checkingRecovery`.
- Blockers: the shop `useBlocker` prompts (`public.tsx:740`, `supplier-purchase.tsx:376`) sit behind the top layer. Close or suspend the modal when blocked.
- SSR: `ssr: true` plus `market.tsx:246` (`?step=review`) means `createPortal(document.body)` crashes on the server. Gate it on mount.
- Focus: child effects run before `showModal`, so add an initial-focus step to `FormDialog`.
- Guard: `useFormGuard` must sit inside the dialog, and `pending` drives `busy`. `forms.css` is imported by `create.tsx`, not `dialog.tsx`.
- Issues: `dynamic-form.tsx:1110` closes only on estimate or coupon issues. Any field issue must close the modal.
- Keep heading names where e2e selectors depend on them. Tests needing `showModal` stubs: `submit.test.tsx:68`, `purchase.test.tsx:148,337,360`.

### 6. Order details card

`OrderDetailsCard` replaces the disclosure in `fulfillment/work-summary.tsx`, open, headed "Order details".

- Groups: *The goal* ("Epic III → Legend V" at 1.125rem/700), *Player* (MLBB User ID and Zone ID first), *Options and add-ons*, *Customer's notes* (keeps line breaks).
- Two-column grid, one at 600px and below. Labels 0.875rem `#bdcec3`, values 1rem/500. Empty optional rows hidden.
- Values come from the server: new `backend/internal/catalog/display.go`, called from `fulfillment/store.go:90`, keeping the `release` currently discarded at `store.go:42`. `SharedField` gains `display`, `type` and `group`.

| Type | Display |
|---|---|
| select, radio, rank | Option label, using `Reference` when set |
| multiselect | Joined labels |
| boolean | Yes/No |
| integer, decimal | Value plus unit |
| win_rate | Port `formatWinRate` |
| cosmetics | Category label: count, names |
| text | Verbatim |

An unresolvable value shows "Not available", never a key.

- Customer: on Overview, caption "Your booster sees these details." Booster: under the status banner, no caption. Admin: on Overview, caption "{alias} can see these details."
- Remove the "Play on…· alias" and "Status: …" lines and `replaceAll("_", " ")`.

### 7. Who acts next

One `orderClarity(role, order, work, readiness)` function feeds `OrderStatusBanner`, above the section tabs in all three workspaces.

- Layout: turn chip ("Your turn" filled champagne, others outlined), h2 headline at 1.25rem, one reason line at 1rem, one primary button, `LatestUpdate`, then `.order-steps` at 0.875rem.
- Surface: flat `#1c3527`. Blocked states get a champagne left border.
- It replaces `OrderProgress` guidance, `work-next-step`, the `assignment-readiness` panel, booster "Your next step" and admin "Review this order".
- Customer text never mentions booster pay. No pay code or field reaches a customer response.

### 8. Latest update and timeline

- `LatestUpdate`: eyebrow "Latest update", a "New" tag until viewed, two chips at 1rem/700 (`In queue → On hold`), the note at 1rem with a left rule, then "By Alex (booster) · 6 Nov, 14:32 · 3 min ago". Chips carry text as well as colour. Customers and boosters see admins as "PLAYORA support". Show the current percentage; progress has no From value.
- `OrderTimeline` replaces `History` (`orders/parts.tsx`), open by default, newest first, five items then "Show earlier". Status entries are 1rem bold ("Status changed: In queue → On hold"), then note, then who and when. Minor events are 0.875rem one-liners. Every action maps to a sentence, with fallback "Order updated".
- The action review shows the same From → To before confirming.
- From → To is derived, not stored. Add `from_state` and `to_state` to `Event` (`orders/store.go:443`) through a small shared helper, limited to package and custom orders, because shop rows also use `approve_completion`. start: queued→in progress. resume: on hold→in progress. approve_completion: in progress→completed. hold: replay prior events. Where replay cannot settle it, show only the sentence, never a guess. Boosters have no events route, so add `last_change` to the fulfillment `View`.
- Reassignment pauses silently at `store.go:202`: write a new `reassigned` action and extend the check at `store.go:134`.

### 9. Blocked actions and errors

- `Blocked{Requirement}` unwraps to `ErrConflict`, returned from `Transition`. `handleError` returns 409 with `work_needs_pay_agreement`, `work_service_hold`, `work_needs_details`, `work_needs_game_access` or `work_needs_confirmed_session`. `fulfillment_conflict` then means stale data only.
- All checks run in one `startChecks`. `startPrerequisites` keeps returning the first failure. `Readiness` adds `blockers: []` for the admin checklist "Before work can start". Admin reuses `readiness.tsx` with an audience path.
- Customer view adds `next?: { code, form_id? }`, omitted for staff, with codes `add_details`, `complete_access_form`, `await_access_form`, `propose_session`, `session_proposed`, `team_working`, `none`. Customer tasks rank ahead of pay; unaccepted pay maps to `team_working`.
- Start and Resume stay visible with `aria-disabled`; directly beneath is one line and one fix link, never a bare grey button.
- Add missing codes to `identity/api.ts`: `media_busy`, `media_capacity`, `protected_transfer_unavailable`. `vault.ErrUnavailable` must no longer be masked as `fulfillment_conflict`. Add a test that every flow code is mapped.
- Booking errors: "This time was just taken", "The booster's availability is off", "Five proposals are already open". Open case on a form: "Paused by an open service case." Booster no longer eligible: "That booster is no longer eligible; choose another." Pay state changed: "This offer changed; review the latest terms." Access missing from the purpose list: say why (no booster assigned, play-together order, open case).

### 10. Hold rules

A booster cannot put a `queued` order on hold before accepting pay: hide the button, and the server returns `work_needs_pay_agreement`. Once work has started the booster can always pause, even during a pay amendment. Admin hold is unchanged. The action review names what Resume will need.

### 11. MLBB User ID and Zone ID stay

The fields, form and Start requirement stay, for both custom and fixed orders.

- After payment, customer sees: "Once a booster is assigned, we'll ask for your MLBB User ID and Zone ID."
- On assignment: "Your turn" banner with the form one click away.
- Form heading "Your game ID", with: "Staff use these to confirm the exact account. Never enter a password here; if login access is needed, we'll ask through a protected form in chat."
- After saving: "Saved", plus the next step.
- Editable while queued or on hold, and locked while in progress, with the line "Locked now that work has started. Ask support to pause the order if you need to change them." The audit event records changed field labels only, never values, because `order_events` has no erasure path.
- Guard counts only fulfillment-stage issues, so an old answer can never block permanently, with a historical-row test.
- Stable form key so a refresh after a 409 keeps the draft (`panel.tsx:99`). Real inline errors (`handoff.tsx` passes `error={undefined}`).
- Digits-only validation waits; it needs a code change and a catalog edit.

### 12. Notifications

`notifications.kind` is `VARCHAR(32)`, so new kinds need no migration. Update `path` and `portalKinds` (`notifications/store.go:68,105`), `email.go:16,88` and `emailtemplate.Event`. Booster notices reuse `order_staff`; admin gets a new in-app `order_admin` kind. Add fixed notice labels.

- Admin: pay accepted or declined (with reason), completion submitted, booster put on hold, access form answered.
- Booster: pay offer or amendment, admin hold, return or approve, pay released.
- Customer: unchanged, plus fixed email copy "Add your game IDs so work can start", only when they are missing.
- Later: start, resume and progress cross-notices, and IDs saved to admin.
- Store the decline reason in `booster_pay_events.detail` (`AcceptPay` validates then discards it at `earnings_actions.go:147,220`). Never in the order event message, which is customer-visible. A declined offer shows "Declined: {reason}. Propose again or reassign." rather than "must accept". `payEvent` returns its ID for notification dedupe.

### 13. Plain words and shared rules

- Visible text for all three roles never says fulfillment, handoff, coordination or readiness. A test enforces this on order pages. Internal names stay in code. "Fulfillment" tab and section → "Work" (admin), "Progress" (others). "Update fulfillment" → "Update status". "Paid · fulfillment" → "Paid · in progress". Remove the visible "Fulfillment controls" legend and the top "Refresh fulfillment" button.
- One label map. Raw states and keys never render.
- Four text levels: section 1.25rem/700; group 1rem/700; body 1rem/1.6; labels 0.875rem. 0.75rem only for chips and timestamps.
- Section order: heading, one purpose line, content, at most one primary action.
- Facts go in a grid, never `·`-joined paragraphs.
- Disclosures only for optional content; anything needed for the next step stays open.
- Errors sit beside the action and name the fix.
- Touch first: booster order page, customer order page (Overview, Progress), admin order page (Overview, Work), purchase dialog, chat and form dialog. Everything else waits.

### Wording

Format: **[turn chip]** Headline. Reason. → Button. `{note}` is the latest update text.

#### Normal states

| State | Customer | Booster | Admin |
|---|---|---|---|
| Submitted | **[PLAYORA's turn]** We're reviewing your request. We'll send a price or ask a question. → Open messages | Not shown | **[Your turn]** New request to price. The customer is waiting. → Prepare quote |
| Needs information | **[Your turn]** We need more from you. {reason} → Update your request | Not shown | **[Customer's turn]** Waiting for the customer to update their request. → Message customer |
| Quoted | **[Your turn]** Your price is ready. Accept it before {date}. → Review price | Not shown | **[Customer's turn]** Price sent. It expires {date}. → Message customer |
| Awaiting payment | **[Your turn]** Pay to start your order. Work begins after payment. → Pay now | Not shown | **[Customer's turn]** Waiting for payment. You can choose a booster once it's paid. → Check payment |
| Paid, no booster | **[PLAYORA's turn]** Paid. We're choosing your booster. Once a booster is assigned, we'll ask for your MLBB User ID and Zone ID. → Open messages | Not shown | **[Your turn]** Paid. Choose a booster. Nobody is working on this yet. → Choose booster |
| Ready to start | **[PLAYORA's turn]** We're getting your booster ready. Nothing needed from you. → Message booster | **[Your turn]** Ready to start. Everything you need is in place. → Start work | **[Booster's turn]** Ready. Waiting for {alias} to start. → Message booster |
| In progress | **[Booster's turn]** {alias} is working on your order: {n}%. Updates appear here. → Open messages | **[Your turn]** You're working on this: {n}%. Keep the customer updated. → Update progress | **[Booster's turn]** {alias} is working: {n}%. Nothing needed now. → See activity |
| Finished, awaiting approval | **[PLAYORA's turn]** {alias} says it's finished. We're checking the work. → See proof | **[PLAYORA's turn]** Sent for approval. We'll tell you if anything else is needed. → See proof | **[Your turn]** Check the finished work, then approve or send it back. → Review work |
| Sent back | **[Booster's turn]** We asked {alias} to finish more work. {note} → Open messages | **[Your turn]** More work is needed. {note} → Update progress | **[Booster's turn]** Sent back to {alias}. {note} → Message booster |
| Paused, nothing stopping resume | **[Paused]** Your order is paused. Reason: {note} If this asks you for something, reply in Messages. → Message us | **[Your turn]** On hold. Reason: {note} When you're ready, resume. → Resume work | **[Paused]** On hold by {who}. Reason: {note} → Resume work |
| Booster changed | **[Your turn]** Your booster changed. Change your game password now. We'll send a private form for the new sign-in; don't send it in chat. No button until the form exists. | Not shown | **[Your turn]** Booster changed. New sign-in is needed from the customer. → Send sign-in form |
| Completed | **[Finished]** Your order is finished. See the proof and leave a review. → Leave a review | **[Finished]** Approved. Your pay is released separately. → See earnings. Once released: Approved. Your pay has been released. | **[Finished]** Approved. The booster's pay still needs releasing. → Review pay. Once released: Approved. The booster's pay has been released. |
| Cancelled | **[Closed]** This order was cancelled. Reason: {note} Refund news is under Help. → Open Help | **[Closed]** This job was cancelled. No more work is needed. | **[Closed]** Cancelled by {who}. Reason: {note} → See activity |
| Rejected | **[Closed]** We can't take this request. Reason: {note} → Start a new request | Not shown | **[Closed]** Declined by {who}. Reason: {note} |
| Expired | **[Closed]** This price expired. → Start a new request | Not shown | **[Closed]** The customer didn't accept in time. |
| Account purchase, in delivery | **[PLAYORA's turn]** We're transferring your account. Sign-in details arrive privately in Messages. → Open messages | Not shown | **[Your turn]** Transfer this account to the buyer. → Open delivery |
| Shop purchase, in delivery | **[PLAYORA's turn]** We're delivering your item. → See delivery | Not shown | **[Your turn]** Deliver this item. → Open delivery |
| Shop delivery failed | **[Closed]** We couldn't deliver this item. The reason and your refund are below. → See details | Not shown | **[Closed]** Delivery failed. Check the customer's refund. → Open case |

#### Blockers on Start and Resume

Line under the disabled button: "Can't start yet" or "Can't resume yet", followed by the booster sentence.

| Blocker | Customer | Booster | Admin |
|---|---|---|---|
| Pay not accepted | **[PLAYORA's turn]** We're getting your booster ready. Nothing needed from you. | **[Your turn]** Accept your pay first. → Review pay | **[Booster's turn]** {alias} hasn't accepted the pay yet. → Message booster |
| Pay declined | Same as pay not accepted | **[PLAYORA's turn]** You declined this pay. We'll follow up. | **[Your turn]** Declined: {reason}. Propose again or reassign. → Review pay |
| Open case | **[PLAYORA's turn]** Work is paused while a help request is open. → Open Help | **[PLAYORA's turn]** We're looking into a problem with this order. We'll update you here. | **[Your turn]** An open case is stopping work. Close it so work can continue. → Open case |
| Player details missing, after a booster is assigned | **[Your turn]** Add your {fields}. Your booster can't {start/continue} without them. → Add details | **[Customer's turn]** Can't {start/resume} yet: waiting for the customer to add their {fields}. We've asked them on their order page. → Message customer | **[Customer's turn]** Waiting for the customer to add their {fields}. They've been asked on their order page. → Message customer |
| Sign-in, no form sent | **[PLAYORA's turn]** We'll ask for your game sign-in soon. | **[PLAYORA's turn]** No game sign-in yet. We'll get it from the customer. Please don't ask in chat. | **[Your turn]** The booster needs game sign-in. → Send sign-in form |
| Sign-in, form sent | **[Your turn]** Share your game sign-in using the private form. Never send it as a normal message. → Open form | **[Customer's turn]** Waiting for the customer to share sign-in. | **[Customer's turn]** Form sent. Waiting for the customer. → Message customer |
| Sign-in expired | **[PLAYORA's turn]** Your shared sign-in expired. We'll ask again soon. | **[PLAYORA's turn]** The game sign-in expired. Support needs to request it again. | **[Your turn]** The sign-in expired. → Send sign-in form |
| No session, none proposed | **[Your turn]** Suggest a time to play. Work starts once a time is confirmed. → Suggest a time | **[Customer's turn]** No play time suggested yet. Keep your availability up to date. → Set availability | **[Customer's turn]** No play time suggested yet. → Message customer |
| Session proposed, unconfirmed | **[Booster's turn]** {alias} is confirming your suggested time. | **[Your turn]** Confirm the suggested time. → Open sessions | **[Booster's turn]** Waiting for {alias} to confirm the suggested time. You can also confirm it. → Open sessions |
| Job closed | Use Closed rows | **[Closed]** This job is closed. No action is needed. | Use Closed rows |

Only staff can confirm a proposed session (`booking_store.go:162`) and only the customer can propose (`booking_store.go:51`). The booster is the expected confirmer; an admin can also confirm.

#### Errors

| Case | Text (all roles) |
|---|---|
| Order changed meanwhile | This order changed while you were viewing it. We've loaded the latest. Check it and try again. |
| Connection failure | We couldn't reach PLAYORA. Check your connection and try again. Your text is still here. |
| Unknown error | That didn't go through. Try again. If it happens again, send support this code: {code}. |

### Decisions from review round 1

- A customer's ready and pay-pending states read the same, because two different rows would reveal pay state by inference.
- A hold with no blocker gets a neutral "Paused" chip, because free text cannot support a claim about whose turn it is.
- Admin sees "Send this after the booster accepts pay" in place of the sign-in action while a pay blocker exists.
- Reads on fulfillment routes get their own higher rate scope, so polling can never lock staff out of Start, Assign or Approve.

### Owner decisions still open

- Whether a 24-hour limit on shared sign-in suits multi-day boosts. An expired answer blocks Resume. Not changed here.
- Whether digits-only ID validation is wanted. It needs a code change and a catalog edit.

### Acceptance script

Run account mode and play-together mode, with no talking between testers. At every step each person must say, unprompted, the current status, what changed, who acts next and why.

1. **Paid.** Customer: "Waiting for a booster; then I add my IDs." Admin: "I must assign."
2. **Assigned.** Customer: "Add my game IDs now." Booster: "Accept $X; customer's IDs pending." Admin: "Waiting on both."
3. **Decline, then accept.** Admin: "Declined because Y; I re-offer or reassign."
4. **IDs saved.** Booster and admin read them without asking.
5. **Access or session.** Admin: "One click to request access." Customer: "Protected form in chat, no password elsewhere." Play together, customer: "Pick a time." Admin: "Confirm it."
6. **Start.** Booster: "All ready." Customer: "In queue → In progress."
7. **Hold.** All see From → To and the reason. Booster names what Resume needs.
8. **Complete.** Admin: "Approve or return." Customer: "Completed." Admin: "Release pay." Booster: "Released."
9. **Chat.** On a 20-message thread, visibly more fits, sides are correct, an open form survives five minutes, and a forced failed poll hides nothing.

## Delivery record (6 November 2026)

**Deployed as FLOW230 on 6 November 2026, at 17:45 Tehran.** Signed `3197bf9` is live at schema 60, with no migration, after the owner replied "Yes, deploy it". See the release section below.

### Reviews

Senior designer PASS at round 3, senior product manager PASS at round 2, senior engineer PASS at round 4. Five-minute form survival is covered by `frontend/app/orders/draft-survival.test.tsx` and by a repeated browser check, but no person has run it live.

### Checks

- Normal commit hook on the Mac, focused scope: 305 frontend files and 1,895 cases (one of those files is someone else's untracked `frontend/app/home/cameo/playback.test.tsx`; exact CI ran the 304 tracked files), backend security, race and build checks, and 121 deployment cases. Four deployment cases first failed because macOS links `/var` to `/private/var` and the media tool refuses linked paths. No code changed for that: the hook passed with `TMPDIR` set to the real path. Log: `.cache/flow230/commit-hook3.log`.
- Backend: build, vet and tests passed on the affected packages. Both OpenAPI files are byte-identical.
- Real database: `internal/integration` passed 13 of 13 on the server, including the private-scope check.
- Browser, real backend, unpatched, desktop and mobile (`/srv/playora-qualification/flow230/`, logs in `.cache/flow230/`):
  - The first run passed readability, supplier-shop, supplier-delivery-categories, shop-promotion, account-ownership, mobile-panels, workspace-chrome, wallet221 and payments.
  - The final run passed each project: fulfillment 8/8, orders 1/1, support 1/1, shop-purchase 1/1, catalog-admin 1/1, game-configuration 6/6, wallet222 28/28, placeholder-games 2/2. Selling-flow passed 23 with 1 skipped on one project and 14 with 10 skipped on the other.

### Defects the real run found

Both are fixed, and both failures are kept in the logs:

- `fulfillment.spec.ts:551` hung in 3 of 8 runs. The customer's typed session proposal was wiped whenever the order version changed in the background, a bug older than this work. The `Proposal` key no longer depends on the version. With the old key restored, the new check fails.
- `selling-flow.spec.ts:501`: a new CSS rule pushed "Draft saved" 4 pixels off centre.

Two fulfillment repeats failed at `:584` with a 409 from a race in the newly written check itself. The wait was corrected and all 16 runs restarted.

### Defects the final engineer recheck found

The first recheck of the late fixes failed on two real bugs. Both are fixed with regression tests, and the second recheck passed:

- A customer's replacement proposal lost its note and times when the save was refused with a 409. The form now keeps them and retries against the session's latest version. If the session can no longer be replaced, it says so and sends a new proposal. A background change deliberately does not move the version.
- A staff notice's delayed navigation could pull someone back after they had clicked elsewhere, and a double click opened it twice.

These two fixes came after the final browser run, so they are covered by component tests only.

Known limit, not fixed: the recheck reads only the current page of sessions. With more than 50 sessions on one order and an older page open mid-replacement, retries keep getting a 409 until the customer returns to that page.

### Failing at delivery, not caused by this work

These were resolved later on 6 November; no page changed. Each spec now passes unpatched on desktop and mobile (run `r1` under `/srv/playora-qualification/specfix231/`, on `3197bf93` plus these spec edits):

- `checkout-preparation:147`, stale: checkout now reads `/wallet-funding` and posts its `funding_token`, which the spec's mock did not serve or expect. A failed debit now also requires fresh consent and the newly reviewed token.
- `payment-hosted:165`, stale: "After this purchase" was replaced by the "How you will pay" split.
- `payment-hosted:218`, stale: the wallet-terms checkbox moved into the collapsed "Review windows and checkout" group by the approved UX223 editor change.
- `payment-hosted:245`, stale: the consent label now names the cash and credit split, and the body carries `funding_token`.
- `discount-customer:431`, stale and silently empty: `.payment-breakdown` no longer exists, so the one-line money check matched nothing and always passed. It now checks `.ui-price-lines .ui-money`.
- `discount-customer:591`, stale: same removed class, and its policy mock had no `method: "wallet"`, so checkout never rendered. It now checks the discount inside `.payment-current`.
- `shop-automation:95`, stale: the wallet work replaced the failure copy with the refund-box wording.
- `shop-automation:196`, stale: same copy. The spec still proves nothing promises to cancel a supplier order, now with an explicit check.
- `wanted-accounts:81`, test depended on the machine's font: PLAYORA ships no web font and the server's fallback, DejaVu Sans, needs 310 of 288 pixels at 320 wide, while SF needs 284 and Arial 277. Design decision D4 (one line at 320) holds on phones, so the spec now checks it in Arial metrics, and a wrap in any other font must stay flush left.

Deliberately breaking the pages made these specs fail, including the money check: a column gap of 3rem, a stale funding token, no discount percent in checkout, a promise to cancel the supplier order and `.ui-money` allowed to wrap. Limits: the breaks ran on desktop only, with no WebKit run or real device, and SF was measured on a Mac with AppKit rather than in a browser, so it leaves only 4 pixels to spare. With Inter installed, or larger text, the row may wrap, and it wraps cleanly. `.payment-breakdown` in `app/payments/workspace.css` is now unused and was left in place.

### Not done

- No person has run the acceptance script above. No live payment, mail or provider test ran.
- The full suite did not run, under the standing focused-check policy.
- The two owner decisions above remain open.

### Release

- Exact CI `42227538934`, image and scans `42230546219`, signatures, scanner controls, preflight, activation and final verification passed, with eight healthy services. The first helper dispatch never ran, because macOS has no `timeout` command; it changed nothing.
- Anonymous read-only live checks at 390 and 1440 pixels passed on the homepage, games, account sign-in, MLBB game, package, shop and accounts pages, and admin and pro sign-in. The served assets contain the new order code and purchase-review styles. Logs: `.cache/flow230/release/live-check.log` and `live-check2.log`.
- `/games/mobile-legends/boosting` returned 404 on both widths. That URL was a guess in the check, not a route. No custom service page was checked live, because the game page offered no service link to the probe.
- No one signed in, so the changed order, chat and form pages have not been seen on the live site.
- No pre-release backup was taken, under the standing pause. The 16:00 Tehran backup on 6 November failed with `backup_storage_unavailable`, so the last good recovery point is 12:32 Tehran. Its restore is untested and the cause is not established. Application rollback remains unqualified, and a forward fix may be required.
