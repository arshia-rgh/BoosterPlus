# Round 13 · Implementer B · notes (M1–M4)

23 November 2026. The source for build 16. Results on build 16 are in `R13-B.md`.

Before building I checked `round-13-fixes.md` again for anything threejs added. It added nothing. threejs's partial `review-round-13.md` reports one finding, G1, and it is the same admin route-focus defect as M1.

## M1 · admin route focus ends on `<body>` (P2)

**The real cause: the shell remount (impeccable F1).** The other two traced causes were real symptoms, but this was the root.

Each admin route renders its own `Identity`. Each new identity starts with no session and reads it again. While that read was pending, `AdminShell` got `session: null`, saw "not authorized" and rendered its signed-out `admin-entry` tree. About 35 ms later the read answered, and it rebuilt `admin-shell` / `admin-body`. Route focus had already landed on the h1 in the temporary tree, so the rebuild dropped it to `<body>`.

A focus trace on build 15 shows the sequence (`R13-B/checks/m1-trace-build15.txt`):
1. 104 ms: `admin-shell` removed, `admin-entry` added.
2. 132 ms: focus lands on the h1.
3. 138 ms: `admin-body` removed and added again.
4. 151 ms: focus is on `BODY`.

List-to-list moves fail the same way. The booster and customer frames already render their workspace frame while the read is pending (R-007), so they never swapped trees.

**The other two traced causes:**
- **`AccountRouteFocus` (ui-ux-pro-max F-1).** It focuses `main h1` and stops watching. Every page h1 already has `tabindex="-1"` (`PageHeader`, `RecordShell`), so the missing tabindex wasn't the problem. "Stops watching" only mattered because the h1 it had focused was then destroyed. With the shell kept, it works. I didn't swap it for the shared `RouteFocus`, because that change isn't needed and would touch every admin page.
- **The `useOwnPageHeading` hand-off (unslop R1).** It hands focus to the record's title only while focus is on the old page h1. That was correct, but by the time the record loaded, focus was already on `<body>` because of the remount. I didn't add a hand-off from `<body>`. With the remount gone, focus is on the page h1 when the record arrives, and the hand-off works (trace above). A hand-off from `<body>` would also steal focus from someone who had clicked an empty part of the page.

**Fix, in shared code, once:**
- `identity/frame.tsx`: a new `FrameProps.pending`. It is true while the page's session read hasn't answered. It is not set on the sign-in page, after a failed read, or while a signed-out visitor is being sent to sign-in.
- `identity/identity.tsx` passes `pending: !entry && !session && !failure`.
- `admin/shell.tsx`: while `pending`, the shell renders with the last authorized staff session it saw in this tab, so its tree stays `admin-shell` / `admin-body`. That tree survives the read's answer, and focus stays where route focus put it.
- **Where the session is kept:** a module variable. It is written only in an effect, so it never exists on the server (no request can see another's session). It is cleared by any settled read that isn't authorized: signed out, wrong portal, MFA pending or no admin capability.
- **What isn't kept:** the pending page still shows no data. `AuthorizedIdentity` children render only after the read answers, as before. The shell chrome (sidebar, header and staff name) comes from the session that was showing a moment earlier.

**What still remounts:** the route's own tree, when the route changes. That was true before and is how each route mounts its own `Identity`. It happens before route focus runs, so focus isn't affected. Nothing user-held lives in `.admin-body` across routes: the sidebar collapse is a stored preference, and the menu closes on navigation by design.

**Tests:**
- `admin/shell.test.tsx`, "keeps the shell, and focus in it, while a navigation's session read is pending": after an authorized page, the next page's pending shell has the sidebar. When the read answers, `.admin-body` is the same node and focus stays on the h1.
- `admin/shell.test.tsx`, "forgets the last staff session once a read says signed out": a signed-out read clears it, so a pending read shows no staff chrome.
- `ui/page-header.test.tsx` (round 12) covers a record whose read resolves after route focus has landed: focus moves from the page h1 to the record's title.

**In the build** (`R13-B/scripts/focus-check.mjs`): each admin record type is opened from its list by click and by Enter, at 1440 and 390. The types are:
- order;
- account listing;
- shop product;
- news article;
- submission;
- review;
- discount;
- seller discount request;
- support conversation.

There are also three list-to-list moves from the sidebar (Orders → Messages, Orders → Calendar, Calendar → Orders; through the menu sheet at 390). The check confirms the active element is the single visible h1 each time. It also checks the booster assignment and a customer order.

## M2 · the admin account listing shifts 0.0115 at 768 (P3)

**Cause:** the discount strip in the listing's Details section (`DiscountRow`). It painted "Checking discounts…" as one line, then the loaded strip arrived: a row as tall as its 44 px link, plus the hint line. The fields below moved down 72 px at about 93 ms.

**Fix** (`discounts/discount-row.tsx`, `discounts/discounts.css`): while checking, the strip paints the loaded shape. That is an empty row, `aria-hidden`, holding a 44 px placeholder, then the "Checking discounts…" hint, which keeps `role="status"`. The same strip is on the shop product and catalog package editors (`shop/editor.tsx`, `catalog/editor-parts.tsx`), so they get the same fix.

**Test:** `discounts/discount-row.test.tsx`, "checks in the loaded strip's shape".

**In the build:** the account listing and shop product are 0 at all four widths (§3 of `R13-B.md`).

## M3 · review records use the full UUID as their h1 (P3)

**Fix** (`reviews/pages.tsx`):
- The review `RecordShell` takes `compactReference`, so the h1 reads "Review 730280b5", as the other records do.
- Its accessible name keeps the full ID, as on the other records.
- The full ID is added to the meta line, in mono.
- The document title follows the h1: "Review 730280b5 — PLAYORA".
- This covers admin and customer reviews.

**Test:** `reviews/pages.test.tsx`, "names a review by its 8-character reference…" (the h1 text, the mono ID in the meta line and the document title).

## M4 · the quoted order's headline price is jade (P3)

**Fix:**
- `orders/order-workspace.css`: `.order-agreement > .package-price` is `var(--money)`. That is a quote's or agreement's headline price, on the customer and admin order records.
- `orders/parts.tsx`: a discounted quote's `DiscountedPrice` takes `tone="champagne"`.
- `resale/marketplace.css`: `.seller-offer > .package-price` is `var(--money)` too. That is the other workspace use of `package-price` that shows money (a seller offer's amount, on the admin and seller submission records).
- The values and their sources are unchanged.
- The public package page's `package-price` was already champagne.

**Test:** `orders/agreement-money.test.tsx` (the discounted quote's champagne tone; the plain price stays the real amount in `.package-price`). The colour itself is checked in the build by `R13-B/scripts/money-colour.mjs`: the customer `…0002` overview, the admin `…0002` quote, the seller offers and the package page.

## Not changed

- No hand-off from `<body>` in `useOwnPageHeading` (see M1).
- `AccountRouteFocus` stays on the admin root (see M1).
- Still for the owner, as the fix list says: the "Custom rank boost" name on fixed packages, and the device, screen-reader and trackpad pass.
