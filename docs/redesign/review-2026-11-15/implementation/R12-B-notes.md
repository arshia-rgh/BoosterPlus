# Round 12 · Implementer B · notes (L1–L4, L6–L10)

21 November 2026. The source for build 15. A did L5 (`BT-10b-A.md`, "Round 12 (L5)"); it was in source before build 15 was made.

How the items were checked:
- **Unit and component tests** are in Vitest.
- **The round-12 probe** (`R12-B/scripts/probe.mjs`) checks L1, L2 and L6–L10 in the build.
- **The h1 audit** (`R12-B/scripts/h1-audit.mjs`) visits every admin and booster route, plus four customer records, and checks L4.
- **The title-look check** (`R12-B/scripts/title-style.mjs`) diffs the record titles between build 14 and build 15.
- **The cold-load CLS sweep** (`R12-B/scripts/cls.mjs`) checks L3.

Results on build 15 are in `R12-B.md`.

## The items

| # | What it was | Change (in source) | Tests | Checked in the build |
|---|---|---|---|---|
| L1 | K8 had no effect. `.page-heading h1:has(+ .page-heading-after)` (0,2,1) set `font-size`, and the register rule (0,3,1) won. | `orders/order-workspace.css`: below 768 the rule sets the register's own variable, `--fs-h1: var(--fs-h2)`, in place of `font-size`. The register rule then reads the smaller value. `min-block-size: 2lh` is kept. | Computed size in the build, by the probe. JSDOM can't resolve the cascade, so there is no Vitest case. | At 390, `…0003` and `…0004` are 24 px, two lines in the 55 px reserve. At 768 and 1440 they're unchanged at 32 px. |
| L2 | A finished boost read "Ordered ✓, Paid ✓, In progress, Done ✓". | `experience/order-progress.tsx`: every step before the current one carries the check. The current step carries it when it names something finished; a current "In progress" doesn't. `orderStep` is unchanged, so the checks never run ahead of the real state. | `experience/order-progress.test.tsx`: each state for packages (unpaid, paid, in progress, on hold, done, done then refunded, cancelled, cancelled and refunded) and custom requests (requested, priced, paid, done, cancelled). A cancelled order has no track. | `…0007`: all four checked. `…0004` (in progress): Ordered ✓, Paid ✓, In progress and Done unchecked. |
| L3 | Staff and settings pages shifted on load. | Detail below the table. | `submissions/workspace.test.tsx` (the overview skeleton). The other pages are checked by the CLS sweep. | Cold-load CLS on every listed route, 4 widths × 2 loads, plus the signed-out redirect at 4 loads. |
| L4 | The admin order record's visible title was an h2. Its h1 was a hidden "Order 208636ff". | Detail below the table. | `ui/page-header.test.tsx` (new, 6 cases); `orders/admin-workspace.test.tsx`, `discounts/record.test.tsx` and `discounts/seller-requests.test.tsx` now expect level 1. | The h1 audit passes on every admin and booster route and four customer records. The title look is identical before and after in all 22 cells (11 records × 2 widths); only the tag changed. |
| L5 | (A) The payment moment could play behind the phone tab bar. | A's `orders/moment-slot.tsx`. | A's `orders/order-moment.test.tsx`. | A's acceptance. |
| L6 | The last record tab's ring was clipped at the row's edge, and a focused tab could sit half off-screen. The ring on admin phone cards touched the first glyph. | `ui/workspace.css` (staff sticky rows) and `orders/order-workspace.css` (customer row below 768): 8 px of padding at each end of the scrolling row, pulled into the page gutter with a negative margin so the tabs keep their place, and `scroll-padding-inline` to match. `ui/record-shell.tsx`: a focused tab in an overflowing row scrolls into view (`inline: "nearest"`). `ui/data-table.css`: the phone card ring sits 2 px outside the card. | `ui/record-shell.test.tsx` ("brings a focused tab fully into view…") | Tab through all five tabs at 390 on `…0003` and `…0004`: every ring is fully inside the row, with no sideways page scroll. The admin card ring is 2 px with a 2 px offset. |
| L7 | The totals on the customer order list were white. | `orders/list.tsx`: `data-tone="champagne"` on the list total's `.ui-price`. `orders/customer-workspace.tsx`: the record's "Accepted total" value carries `money`. The values and their source are unchanged. | `orders/customer-filters.test.tsx`, `orders/workspace.test.tsx` | The list and the record's Accepted total are `rgb(232, 201, 138)`. |
| L8 | Too many jade primaries: three on `…0012`, five on the submission review. | Detail below the table. | `orders/draft-survival.test.tsx` (both request buttons secondary); `submissions/review-actions-primary.test.tsx` (new: all secondary with Reject last, the reason is checked before the confirm, and the request is sent only after the confirm). | `…0012`: one primary, "Update your request". The submission review at 1440, 1024 and 768: one primary, "Prepare sale proposal", with Reject in danger text. The phone lock still passes. |
| L9 | `/admin/finance` opened with its tab row scrolled, cutting the first tab at 1440. | `admin/view-nav.ts`: the row scrolls only when the current item is off-screen, and then centres it. The old code centred every time, measuring from `offsetLeft`, which is taken from the page and not the row. The edge fade already existed (`data-more-start`, `data-more-end`). | `admin/view-nav.test.tsx` (new: in view, so unscrolled; off-screen, so centred; edge marks) | At 1440 the row is unscrolled and the current tab visible. At 1024 the current tab "Order payments" is off-screen unscrolled, so the row scrolls to it, and the edge fade shows. |
| L10 | "Withdraw my review" sat above "Edit and resubmit my review". | `reviews/form.tsx`: one `.purchase-review-actions` row with the editor (the primary) first, then Withdraw. `reviews/form.css`: stacked on phones, side by side from 768. Withdraw still goes through its confirm. | `reviews/form.test.tsx` (the primary comes first, in one row) | At 390, Edit is above Withdraw. At 1440, Edit is left and Withdraw right, on one line. |

### L3 in detail

Each fix follows the J4/K4 pattern. The view paints its final structure, or one skeleton with nothing below it, until its first read answers. A loading line that sat in the flow is now announced only (`ui-visually-hidden`, still `role="status"`).

- **Record routes** (`/admin/reviews/:id` and the other records): the route's page heading used to be visible until the record loaded. Then it was clipped, and the record jumped up 88 px. Record routes now pass `record` to `Identity`, so the page heading is out of the layout from the first paint (`PageHeader concealed`, `ui/base.css` overrides layer). It stays the page's h1 until the record's own title takes over (L4). Routes:
  - review (admin and customer);
  - submission (admin and customer);
  - conversation (admin and customer);
  - booster order;
  - discount record and seller request;
  - account listing;
  - news editor;
  - shop product;
  - admin order.
- **Submission review**: the overview waits behind one skeleton for the sale progress's first answer. The small loading line used to be replaced by the taller progress panel, which pushed the decision down (CLS 0.135 at 768).
- **Seller payouts**: the loading line is announced only. One skeleton shows until the first read, and "Payout conditions" is painted only after it.
- **Service cases**: one skeleton until both the case and outgoing reads answer.
- **Withdrawals**: one skeleton until the queue answers. The page summary used to arrive above the filters and push them down. The loading line is announced only.
- **Audit view**: one skeleton until both the audit and recovery reads answer. The loading lines are announced only.
- **Customers, Team and Coupons**: the loading line is announced only. The table keeps its own skeleton.
- **Support inbox**: "Notification delivery history" is painted once the list answers.
- **Support thread (admin and customer)**: a form message's bubble takes its full width from the first paint. It used to fit "Loading form…" (137 px wide), then grow to 535 px.
- **`/account/sessions`**: one skeleton until the list answers. "Sign out everywhere" is painted only after it.
- **Signed-out deep link**: while the redirect to sign-in is under way, the page keeps its pending frame (the workspace skeleton) instead of rendering nothing. The empty frame let the footer jump up into view for a frame (`identity/identity.tsx`, `redirect` and `shown`).

### L4 in detail

- `ui/page-header.tsx`:
  - `useOwnPageHeading(active, ref)`: while a record shows its own title, the page header renders no h1 of its own, and route focus on the old h1 moves to the record's title.
  - `useDocumentTitle` and `PageDocumentTitle` handle the document title.
  - `OwnedPageTitle` is for records that don't use `RecordShell`.
  - All are layout effects, so no frame shows both h1s or neither.
- `ui/record-shell.tsx`: the title is the h1 (`headingLevel` defaults to 1), with `tabindex="-1"` kept and class `record-title`. A new `pending` prop keeps the page header's h1 while the record waits behind a skeleton (the admin order record) or is hidden during access recovery (the shop and news editors, the booster assignment).
- **Document title**: "<title> — PLAYORA" when the read has a title. That is the admin order record's product heading. Otherwise the current fallback stays ("Order 208636ff").
- **Level 1 now**: the admin order, account listing, shop product, news article, account submission, review (admin and customer) and booster assignment records. The discount record, seller discount request and support conversation (when it is its own page, not inside an order) use `OwnedPageTitle`. The customer order record keeps its visible page h1 (`bare`).
- **The look is kept**: `h1.record-title` keeps the h2 type it had. Every h1 rule leaves it out with `:where(:not(.record-title))`, and every h2 rule takes it in with `h1:where(.record-title)`, at the same specificity. The files touched are `ui/base.css`, `ui/type-scale.css`, `experience/experience.css`, `admin/admin.css`, `styles.css` and `ui/design-system.css`. In `orders/admin-workspace.css` and `support/chat.css`, the context rules read `:is(h1, h2)`.

### L8 in detail

- **`…0012`**: "Reorder with current catalog" and "Revise request" are secondary (`orders/parts.tsx`). They lead to different tasks (a new order and the revision form), so both stay. "Update your request" on the status card is the one primary. It brings the customer to the request, where "Revise request" opens the form.
- **The submission review** (`submissions/record-parts.tsx`):
  - Request and Approve are secondary, and Approve now comes before Reject.
  - Reject is a secondary with danger text, last, behind an alert dialog: "Reject this account submission? The seller sees your reason." It has "Keep reviewing" (primary) and "Reject account submission". The required reason is checked before the dialog opens.
  - "Refresh submission" (`submissions/workspace.tsx`) and "Refresh sale progress" (`submissions/selling-progress.tsx`) are quiet buttons (`.btn[data-variant="quiet"]`).
  - The next-step panel's "Prepare sale proposal" is the one primary.

## Notes for the reviewers

- **L10, which side the primary goes on:** `round-12-fixes.md` says "primary on the right, as in the confirm dialog". The confirm dialog puts the primary first, on the left ("Keep my review" at x 534, then "Withdraw my review" at x 705, measured on build 14). I matched the dialog: primary first, on the left at ≥ 768 and on top on phones. Tab order and visual order then agree.
- **L3, record pages with an error:** if a record fails to load, its route heading stays out of the layout, as it already was once a record had loaded. The error notice and the back link are visible, and the h1 remains for screen readers.
- **L6:** both the customer row and the staff rows gain 8 px of room at each end, pulled into the page's 16 px gutter, so no tab moves.
- **Not changed:** booster and admin surfaces still call fixed packages "Custom rank boost". That needs the backend, as the fix list says.
