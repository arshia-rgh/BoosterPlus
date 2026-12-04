# Round 11 · Implementer B · notes (J1–J7, K1–K8)

21 November 2026, resumed session. Source for build 14.

## How this was resumed

The earlier B session stopped partway through these fixes. It had edited source on 20 November (20:16–20:41) and 21 November (00:05) and recorded nothing. I audited every item from the code, not from memory:

- **In source and complete:** J1, J3, J4, J5, J6, J7, K2, K3, K5, K6, K8, and most of J2, K1 and K4.
- **Missing:**
  - tests for J2, J3, J4, J7, K2, K3 and K7;
  - J2's decision *fields* in the phone-lock check (the earlier session added only the verbs);
  - K1's "·" in the admin order phone card, the alerts card and the shop delivery lines (each still had a breaking space before the "·");
  - J2's read-only recovery line printed the full account UUID, which could widen a 390 screen;
  - K4's admin order record still shifted 0.012–0.016 (found by the first build-14 CLS run; see the table).

I finished those, then built 14. Everything else from the earlier session was checked against its spec and kept.

## The items

| # | What it was | Change (in source) | Tests | Done by |
|---|---|---|---|---|
| J1 | One malformed optional field (`service_name`, `rank_route`) made the whole customer work read fail, so a paid boost read "We're choosing your booster" while a booster was working. | `.optional().catch(undefined)` on the optional H3 fields in `fulfillment/model.ts`, `earnings/model.ts` and `orders/model.ts` (`title`, `customer_name`, `assigned_name`). A failed first work read on a paid boost (not a 404) sets `work_unavailable`, and the status card says "Progress can't load right now. Refresh the page, or try again in a moment." It never says "choosing your booster". After one good read, a later failed read keeps the last good work (`useOrderWork`, unchanged). | `fulfillment/work-schema.test.ts` (a malformed `service_name` and `rank_route` are dropped, the read still parses; the same in earnings); `orders/order-clarity.test.ts` ("a failed work read") | earlier session; verified |
| J2 | Two decision forms were live on admin phones: the submission review (reason textarea plus four decisions) and the audit recovery decisions (five forms with a choice and a checkbox). | Both forms are `data-edit-entry` (hidden below 768). The submission review shows the notice card with "Status" and "Reason given". The audit view shows the notice card and a read-only line per request; the account is now an `IdentityRef` (8-character reference) and the line wraps (`.admin-recovery-summary`), so it can't widen the screen. The wallet "Grant spending credit" and "Prepare sale proposal" are hidden on phones too. | `admin/directory.test.tsx` (recovery), `submissions/review-actions-phone.test.tsx` (new). | earlier session; I added the UUID fix and the tests |
| J2 check | `check-admin-phone-lock.mjs` lacked the decision verbs. | Verbs Approve, Reject, Resolve, Request, Prepare, Accept, Decline, Suspend and Grant (earlier session). I added a **decision-field rule**: any visible `textarea`, checkbox or radio outside filters, search, conversation composers and dialogs fails. The audit view is in the route list. | **Negative run on build 13:** FAIL on 4 routes (`R11-B/build13-before/phone-lock-build13-fields.log`), the reviewers' two forms plus the wallet grant and the submission details section. No other route tripped the new field rule. | earlier session + me |
| J3 | `/admin/alerts` scrolled sideways at 390 (a full mono UUID); statuses in lower case. | A `card` for the alerts `DataTable`: title link, status pill, customer as `IdentityRef`, last sent. Statuses capitalised ("Unsubscribed"). The "·" in the card line is joined to the reference before it. No customer name exists in the alerts read, so the card shows the reference (a name needs the backend). | `admin/directories.test.tsx` (card, capitalised status, 8-character reference, no line-starting "·") | earlier session; I added the "·" fix and the test |
| J4 | `/admin/finance` painted the other sections, then collapsed them when the queue arrived (CLS 0.29–0.46). | Until the queue's first read answers, one row skeleton stands in and nothing below it is painted. Top-ups load after the queue and sit last. | `payments/finance.test.tsx` (skeleton only, no sections below) | earlier session; I added the test |
| J5 | The customer record inserted "Latest update" about 13 ms after first paint (CLS up to 0.32 on build 13), and the h1 grew from one line to two at 390. | The record waits once behind one skeleton for its first activity read (every order), its first work read (paid boosts) and its review (finished orders); later reads never hide it. The title swap is a layout effect. On phones the record h1 steps down one type token and reserves two lines (K8). The title can't be rendered on the server: the record is read in the browser with the customer's session. | `orders/workspace.test.tsx` (the skeleton) | earlier session; verified |
| J6 | The shop item price was white. | `.shop-published-price .ui-price-range strong { color: var(--money) }` in the features layer, the same token as the package and account summaries (the legacy `.ui-price-range strong` had won). | Computed colour in the build (probe below); the existing purchase tests cover the element. | earlier session; verified in the build |
| J7 | A finished order with a review still asked for one, and "Withdraw my review" was a jade primary. | The status card reads "See the proof and your review." with no action once a review exists ("Leave a review" only when there is none). It waits for the review read, so the action doesn't jump. "Withdraw my review" is secondary with danger text, behind the confirm dialog; "Edit and resubmit" stays the one primary. | `orders/order-clarity.test.ts` ("a finished order with a review"), `reviews/form.test.tsx` (secondary, danger class, confirm before any request) | earlier session; I added both tests |
| K1 | Order titles started lines with "·" on phones. | `productName` runs every title through `joinSeparators` (h1, lists, "Pay for" rows, admin cards). I also joined the "·" in the admin phone card line, the alerts card and the shop delivery lines. | `orders/product-names.test.ts`, `orders/admin-list.test.tsx` | earlier session + me |
| K2 | Admin phone order cards showed the kind. | The card's line uses `productName` (title first). | `orders/admin-list.test.tsx` (new case) | earlier session; I added the test |
| K3 | The admin record title read "Order 208636ff". | `RecordShell` takes a `heading`; the admin record uses the product title when the read has one, and keeps the reference in the status line. | `orders/admin-workspace.test.tsx` (new case) | earlier session; I added the test |
| K4 | Admin catalog, shop and order record shifted on load. | Catalog: the create form waits for the list. Shop: one skeleton until the supplier checks answer. Order record: a paid boost waits once for its first work read. **Mine:** the first build-14 run still read 0.012–0.016 on the admin record. The record heading's 25.5 px top margin collapsed through the workspace, so the whole workspace moved down when the skeleton left. `.admin-order-workspace { display: flow-root }` (features layer, `orders/admin-workspace.css`) keeps the margin inside, with the same final position. | `orders/admin-workspace.test.tsx` (the record waits); CLS in the build | earlier session + me |
| K5 | The customer shop delivery record shifted at 768. | As J5. | as J5 | earlier session |
| K6 | Customer record tabs wrapped to two rows on phones. | One scrolling row below 768, as G5 did for staff. | (CSS) | earlier session |
| K7 | Three jade primaries in the shop delivery section, and lower-case status tiles. | The two section buttons are secondary; the Order and Delivery tiles are gone. | `shop/delivery.test.tsx` (new case) | earlier session; I added the test |
| K8 | Long titles took three lines at 32 px on phones. | My call: on phones the order record h1 steps down one type token (`--fs-h2`) and reserves two lines. | (CSS) | earlier session |

## Notes for the reviewers

- **J1, the Refresh:** the "Progress can't load right now" line carries no button. The work read already retries every 30 s while the page is visible, and on return to the tab. A button would be a second action beside the card's own.
- **Not changed (owner, as `round-11-fixes.md` says):** booster surfaces calling fixed packages "Custom rank boost".

## Evidence

- Build 13, before: `R11-B/build13-before/` (CLS, phone-lock negative runs).
- Build 14: `R11-B/checks/build14/` (§4, CLS, phone lock, probes).
- Scripts: `R11-B/scripts/` (`cls.mjs`, `probe.mjs`, `run-s4.sh`).

## Final statement

21 November 2026, after the round-12 verdicts (`review-log.md`, "Round 12 verdicts"). No source was changed and nothing was rebuilt for this statement.

**K8: the reviewers are right, and my report overstated it.** The rule `.page-heading h1:has(+ .page-heading-after)` in `orders/order-workspace.css` is (0,2,1). The register rule in `ui/workspace.css`, `:is(.workspace-experience, .admin-app) .page-heading:not(.sign-in-panel *) h1`, is (0,3,1) in the same `features` layer, so its `font-size: var(--fs-h1)` wins. The phone h1 stays at 32 px. I listed K8 as "(CSS)" with no test, and I didn't check the computed size in the build. Only the `min-block-size: 2lh` half applies, because nothing competes with it. That two-line reservation is why the J5 CLS still measured ≤ 0.0015. I agree with uxpro's fix: set `--fs-h1: var(--fs-h2)` on the h1 instead of `font-size`. The register rule then picks up the smaller value through its own variable. It should come with a computed-size check at 390.

**My view on each P3** (follow-up for the owner's report or not):
- **K8 has no effect:** yes, a follow-up. It's a one-line fix, plus a test that reads the computed font size.
- **Admin submission review and other staff pages shift on load at ≥ 768:** yes, a follow-up. Use the same pattern as J4/K4: one skeleton until the first read answers, and `flow-root` where a heading margin collapses. My CLS sweep didn't cover these routes; it should next time.
- **Admin order record's visible title is an h2 and its h1 is a hidden "Order …":** yes, a follow-up. The visible product title should be the h1. This goes with K3's `heading` prop in `RecordShell`.
- **Phone payment moment fires while the Paid step is under the tab bar:** yes, a follow-up for A (moment gating). It isn't motion near money, but it's wasted on a step nobody can see.
- **Clipped focus ring on the last phone tab:** yes, a follow-up (scroll padding on the K6 tab row). It's an accessibility item.
- **White totals on the customer order list:** yes, a follow-up. Champagne belongs on money values (D1), the same fix as J6.
- **Finance tab row opens scrolled:** a minor follow-up. Scroll the active tab into view only when it is off-screen.
- **Unchecked "In progress" step on a finished boost:** yes, a follow-up. It's a status-truth error in the stepper, small but visible to customers.
- **Three jade primaries on the needs-information record:** yes, a follow-up. Keep one primary, as K7 did for delivery.
- **Review stack order (taste note 7):** owner's call. It's a matter of taste, not a defect.

None of these blocks agreement. Build 14 passed §4, and the blocking J1–J7 and K1–K7 items pass in all five reviews.

AGREE
