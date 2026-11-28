# Round 14 fixes · Implementer B · notes (S1–S8)

23 November 2026. The source for build 18 (`round-14-fixes.md`). **Build 18 is now in `frontend/build` and has passed §4:** the results are in `R15-B.md`. The notes below were written before the build.

Before the build, everything was checked against the source in a **scratch copy of `frontend`**. I built its admin and storefront apps into the copy's own `build/` and served them on my ports 5412 and 5411, against my fixture 8175. `frontend/build` was not touched. Evidence is in `R15-B/checks/source/`; scripts are in `R15-B/scripts/`.

S7 and S8 are threejs's items, added to the fix list after the other reviewers' items. S8 came with the go-ahead to build, so it was checked in build 18 itself.

## S1 · finance views opened by clicking landed back on Order payments (P1)

- **Cause:** on a client navigation the loader runs for React Router's single-fetch URL, `/admin/finance/cases.data?_routes=…`. `financeRedirect` read `cases.data` as an unknown view and redirected to `/admin/finance`, keeping `_routes`.
- **Fix, once, where the redirect is decided** (`payments/finance-views.ts`): `financeRedirect` strips a trailing `.data` from the path and drops `_routes` from the query. This is the same normalization `routes/order.tsx` already does.
- **The older `?view=x` form still redirects** to the clean address, now without `_routes`.
- **Other loaders that redirect on the path:** I checked them all, and none has the defect.
  - `order.tsx` and `service.tsx` already strip `.data`.
  - `service.tsx` and `legacy-service.tsx` carry only an allow-listed query (`carriedQuery`), which drops `_routes`.
  - `game.tsx` redirects on its query, never its path.
  - `legacy-service.tsx` always redirects to a fresh path.
- **Test:** `routes/finance-admin.test.tsx`, "never redirects a view's single-fetch data request":
  - every view's `.data?_routes=…` request returns no redirect;
  - `/admin/finance.data` returns none;
  - the legacy `finance.data?view=deposits` goes to `/admin/finance/deposits`;
  - an unknown view still goes to Finance.
- **In the browser** (`r15-probe-source.txt`):
  - each of the 10 view tabs lands at its clean `/admin/finance/<view>` and shows the same view as a direct load;
  - the rail's Money → Refunds link lands at `/admin/finance/cases`;
  - Back and Forward work;
  - `?view=deposits` redirects.

  The other rail finance links sit in a collapsed rail group on `/admin/orders`, so the probe didn't click them. They are the same `<Link>`s to the same loader.

## S2 · the admin phone lock missed the order record's decision sections (P2)

**The lock:** below 768, each decision form or action is marked `data-edit-entry` (hidden) and replaced by the notice card (`PhoneEditNote`, `data-phone-only`) with a read-only summary. 768 and wider are unchanged. The lock sits in the component that owns each control:

| Where | Hidden below 768 | Read-only on a phone |
|---|---|---|
| Request & decisions (`orders/parts.tsx` `Decisions`, admin) | the explanation, Request clarification, Reject request, Cancel this unpaid order | "Status: …" and the latest explanation (from the order's activity, passed in by `admin-workspace.tsx`) |
| Quote (`orders/admin-workspace.tsx`) | the whole `QuoteEditor` (Issue / replacement quote, Preview, Add quote line, every field) | the current quote's amount and acceptance deadline, already shown above it (`Agreement`), or "No final quote has been issued." |
| Fulfillment, boosts (`fulfillment/panel.tsx`) | Update status (Save progress, Start, Resume, Hold, completion review), forecast, Change or Assign booster | reported progress (`WorkSummary`) and "Booster: {alias}" or "Not assigned" |
| Sessions (`fulfillment/bookings.tsx`, admin) | the session's action buttons and reason | the session's times and state |
| Shop manual delivery (`shop/delivery.tsx`) | the action choice and Confirm | the delivery's state and notes |
| Shop supplier resolution (`shop/supplier-resolution.tsx`) | Take over delivery, Record completed delivery, Mark order failed | the resolution state, reason and credit |
| Later shop refund (`shop/wallet-refund.tsx`) | Review remaining … and its confirm | "Remaining refundable: USD …" |
| Account delivery (`resale/delivery.tsx`) | Confirm protected transfer (Deliver account access, Take over) | the transfer state |
| Status banner (`orders/order-status-banner.tsx`) | the action when it leads into a staff decision: Prepare quote, Choose booster, Review work, Resume work (`ClarityAction.edit`) | the banner's headline and reason |

Navigation actions such as Message customer, Open delivery, See activity and Open case stay, as do links into the record's Messages; conversations stay usable on a phone.

**The check** (`frontend/scripts/check-admin-phone-lock.mjs`, §4 step 15) is extended:
- **Every order:** it opens every order linked from the orders list, not just the first: 24 orders, each record and its 7 sections.
- **New verbs:** Issue, Preview, Cancel, Mark and Resume. "Save progress" is already covered by Save.
- **Editable fields on record pages:** any visible text, number or select field counts, not only textareas and checkboxes. Lists keep their filters and searches.
- **Still allowed:** "Mark all read" (the person's own notifications) and links into a record's Messages.
- **Results:**
  - **Build 17 FAILS** on 34 order routes (`phone-lock-build17-extended.txt`), the reviewer's list among them.
  - **The source PASSES on 265 admin routes** (`phone-lock-source.txt`). That includes all 8 routes of each of `7d8c169a`, `869e825c`, `76234dd1`, `208636ff`, `a211eed5`, `3cd72184` and `cdebd876`.
- **The pre-change script** is kept as `checks/source/check-admin-phone-lock.build17.mjs`.

**768 and wider are unchanged** (`r15-probe-source.txt`). At 768 and 1440 the same sections still show their controls (for example Request clarification, Reject request, Cancel this unpaid order; Save progress, Change booster; Resume work; Mark order failed) and no phone note. At 390 each shows the notice, and none of those controls.

**Tests:**
- `orders/draft-survival.test.tsx`: the decisions are edit entries, with a phone summary of status and reason.
- `fulfillment/panel-phone-lock.test.tsx`: work controls and booster choice are edit entries; the phone keeps progress and the booster; no note once the work has ended.
- `orders/order-clarity.test.ts`: Prepare quote is marked `edit`; navigation and customer actions are not.
- `orders/order-status-parts.test.tsx`: an `edit` action is an edit entry in the banner.

## S3 · destructive actions were jade primaries (P3)

- **Reject request** (`Decisions`) is now the `destructive` variant: transparent, with danger text and border. It sits behind a confirm like L8's submission Reject:
  - "Reject this request?" / "The customer sees your explanation.";
  - **Keep reviewing** is the primary; Reject request is the secondary.
  - The explanation is checked first, so the confirm never opens for a decision the server would refuse.
  - Request clarification stays the primary.
- **Remove skin group N** (`catalog/cosmetics-input.tsx`) and **Remove characteristic N** (`resale/inventory.tsx`) are `destructive` too.
  - `CosmeticsInput` is shared, so the seller's own "Remove skin group" on the storefront sell form changes the same way. Both apps already style `destructive` as outlined danger.
- **Test:** `orders/draft-survival.test.tsx`, "rejects a request only after the confirm, and never without an explanation". It covers the destructive variant, no dialog and no request without an explanation, Keep reviewing sending nothing, and one `/reject` after the confirm.
- **In the browser:**
  - Reject's background is transparent, against Request clarification's jade.
  - By keyboard: Enter opens the confirm with focus on its heading, and Escape returns focus to Reject request.
  - All four Remove buttons on `5eed3820` are transparent with danger text.

## S4 · the review record's header was out of order (P3)

- **Refresh** (`reviews/pages.tsx`) is now a quiet button (`.btn[data-variant=quiet]`) in the meta line, after the h1, as on the submission record. When the review fails to load, a "Try again" sits by the back link.
- **One way back:**
  - On **admin**, the record has no back link of its own; the breadcrumb leads (its "← Reviews" on a phone), as on the order record (R-092).
  - **Filters kept:** so the trail doesn't lose the list's filter and page, the admin breadcrumb's Reviews link now carries the review list's `reviewSearch` (`admin/shell.tsx`), as it already does for an order's list.
  - The **customer** record keeps its own "← Back to review list".
- **M3 stays:** the h1 still reads "Review 730280b5", and the document title is unchanged.
- **Tests:**
  - `admin/shell.test.tsx`: "keeps the review list's filter in a review's breadcrumb", covering the trail link and the phone's "← Reviews".
  - `reviews/pages.test.tsx`: no record back link on admin, Refresh is quiet in the meta line, and leaving with a draft still asks first.
- **In the browser:**
  - **Admin:** one way back at 390 and 1440, with Refresh in the meta line.
  - **Customer:** the header reads "← Back to review list", then the h1, then Refresh.
  - **Route focus** passes all 46 cases (`focus-check-source.txt`), including the review record by click and Enter at both widths.

## S5 · "Proposed wallet credit · USD 35.50" was grey (P3)

- **Fix** (`payments/refunds.tsx`, the transfer record on seller payouts): the amount is a `.money` span, in champagne. The value is unchanged.
- **In the browser:** every proposed wallet credit on the 6 admin submissions with a payout section that shows one (21 amounts) is `rgb(232, 201, 138)`.

## S6 · alerts cards at 390 (P3)

- **Date** (`admin/directories.tsx`): "Last sent" and the date are joined by a no-break space, and so are the date's own parts, so "8 Nov, 19:33" never breaks.
- **Reference** (`ui/identity-ref.css`): with no name, the reference button starts the line, so it takes a negative start margin equal to its padding. Its text then aligns with the line, and the hit area is unchanged.
- **Test:** `admin/directories.test.tsx` (M6's test): the date has no ordinary space, and the line reads "Last sent {date}".
- **In the browser at 390:** every date sits on one line, and unnamed references start at 0 px.

## S7 · the seller payout total was near-white (P3, threejs)

- **Fix** (`submissions/seller-discount.css`, a features-layer rule):
  - every `.seller-money` on the seller's price card is champagne, which covers "Your payout" and the commission line in the discount-request preview;
  - an amount struck through as the earlier figure (`.seller-was`, or a plain `<s>`) stays in the "was" tone;
  - the values are unchanged.
- **In the browser** (`s7-source.txt`, as Maya on `/sell/14038786…0006`): Buyer price "USD 125.00" and Your payout "USD 89.99" are both `rgb(232, 201, 138)` at 390, 768, 1024 and 1440.

## S8 · `/account` at 1440 sometimes shifted 0.0147 (P3, threejs)

- **Reproduced** on build 17 at 1440 × 900, DPR 2: 1 cold load in 20 shifted 0.0147 at 93 ms (`R15-B/scripts/acct-shift.mjs`). The shift sources:
  - the rail's second panel, `441+190 → 599+190`;
  - the third panel, `687+213 → 845+55`;
  - `.wallet-actions`, `320 → 478`.
- **Cause:**
  - The rail waits for the work read (R-007), but not for the wallet balance.
  - When the work answered first, the wallet card painted "Loading balance…" (one line) and its actions.
  - Then the balance arrived with the cash figure, the spending credit and its terms (about 158 px), and pushed the rest of the rail down.
- **Fix** (`account/overview.tsx`), in the spirit of L3: the page's one placeholder ("Loading your work…") stays until the wallet read has answered too, with data or with an error. The rail and the sections below it show with the main column, never before.
- **Test:** `account/overview.test.tsx`, "waits for the wallet balance before showing the page". While the balance hangs after the work has answered, there is still the one placeholder, with no orders and no wallet. When it answers, both arrive together. The test fails on the old code, where the orders showed first.
- **In the build:** `/account` is in the CLS table with 10 cold loads at 1440 (DPR 2) and 5 each at 1024, 768 and 390 (`R15-B.md` §3).

## Checks on the source

- typecheck (three apps), ESLint, stylelint and Prettier: all exit 0.
- **Vitest with coverage:** exit 0, 409 files / 3,064 tests. That run predates S7's CSS-only change.
- The browser checks above, on the scratch copy, in `R15-B/checks/source/`.

## Not changed, and to note

- **The admin dev server** (`npm run dev`) doesn't load the admin workspace on this tree: Vite reports "Server-only module referenced by client" from `admin-app/root.tsx`'s error page. That code is untouched by these fixes, which is why I checked a built copy. Left for whoever owns the dev setup.
- **"Cancel unpaid order"** inside its disclosure keeps its existing style. It is hidden on an admin phone, and S3 named only Reject.
- **Possible side effect:** to stop my dev server I used a broad `pkill -f "react-router dev --host 127.0.0.1"`. Any other session's `react-router dev` server running then would have stopped too; none was running afterwards.
