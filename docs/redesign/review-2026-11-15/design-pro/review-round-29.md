# design-pro · review round 29 · build 32

27 November 2026. Read-only review of build 32. The manifests match the brief: 5301/5304 `manifest-333072de` `root-Bf1fyo_a`, 5302 `manifest-8a327bed` `root-F4j2xstW`, 5303 `manifest-7721e37e` `root-C7oQplLL`. No GPU and no timing.

**Probes:**
- `p29a`: reflow at 320 to 1440 and at 320/200%.
- `p29b`/`p29c`: axe `heading-order`, `page-has-heading-one`, `landmark-unique`, `document-title` and `region`.
- `p29d`/`p29e`/`p29f`/`p29g`: D6 to D9 and D7's layout.
- `p29i`/`p29l`: the D4 leave guard.
- `p29af2`, `p27c2`, `p27w` and `p28m`: AF2, the two moments and the jade sweep.
- `capture29` + `scan29`: 304 captures, diffed against builds 30 and 31.

Logs and screenshots are in `r29/`.

## Part 1 · The fixes

| ID | Result | Evidence |
|---|---|---|
| D1 | **PASS.** At 320/200%, 0 sideways scroll. The h1 breaks only "diamonds" and "accounts", the accepted ruling. At 100%, h1 size and breaks are unchanged at 390–1440. | `r29/reflow.log` |
| D1b | **PASS.** Home and hub service rows: 0 scroll and no mid-word break at 320/200%. At 100%, page heights equal build 31 at 390–1440. | same |
| D2 | **FAIL (P3), one component missed.** axe is clean on every other route checked: admin submissions, `/sell/new`, `/sell/:id`, admin news and shop lists and shop pages. The converted headings keep the h3/h4 look. **But the admin news editor at 768, 1024, 1280 and 1440 still fails `heading-order`:** "Article body" (`news/blocks.tsx:51`) is an `<h3>` directly under the h1 (the visible outline is H1 → H3). It isn't in D2's file list. At 390 the editor is read-only, so it passes there. **Fix:** make it `<h2 className="section-heading">`. | `r29/axe.log`, `p29c` |
| D4 | **PASS.** On the admin order record (Messages section), leaving right after typing shows "Leave without saving these changes?" 10 of 10 times at 1024 and 1440. | `p29l` |
| D5 | **Source only.** The fixture has no terms-review state. `wallet/page.tsx:160–175` clears the hand-off whenever it names this top-up. The logic is right. | source |
| D6 | **PASS.** At 390: no Grant button, and "Editing needs a larger screen." shows. At 1280 and 1440 the grant entry point is shown. 0 scroll. | `r29/d6-d9.log` |
| D7 | **PASS on page overflow and the sticky header,** with one P3 at 1280. Shop, orders, customers, news and discounts tables fit their region at 1280 and 1440, with 0 page scroll and the header sticky at 64 px. Admin Messages is 120 px shorter because its primary column now wraps, which is better. **At 1280, Accounts inventory still runs 22 px past its region,** into the page gutter (table 932 in 911): the "Buyer pays USD …" column is `nowrap`. In the squeezed column, the "Game" header breaks mid-word ("Gam / e"), from the legacy admin rule `button { overflow-wrap: anywhere }` (`ui/workspace.css:8`) on the sort button. Fine at 1366 and 1440. | `r29/d7-accounts-1280.png`, `p29e`–`p29h` |
| D8 | **PASS.** At 320×800/200%, one scroll surface; the sticky footer is 260 px, so 540 px of body once the header scrolls away. At 390, a 69 px footer. At 1024×600, the dialog is unchanged (536 px) and scrolls as a whole. | `r29/d6-d9.log` |
| D9 | **PASS.** Button, field and heading share one left edge (16 at 320 and 390, 304 at 1280), and the fieldset has 0 border and padding. `/sell/new` is about 20 px shorter, as expected. | same |
| D10/D11 | **Source only.** The fixture has no paused service. `rank-ladder.tsx` reads `lockedNow()` at the moment of each event, with `aria-disabled` on stops and the inner fieldset disabled. `dynamic-form.tsx` focuses the `tabIndex=-1` note (line 978). | source |
| D12 | **PASS.** 404, "Option unavailable — PLAYORA", `noindex`, axe `document-title` clean. | `r29/axe.log` |
| D13 | **PASS.** `/account` has no `landmark-unique` violation. | same |
| D14 | **PASS.** `/games`: 0 scroll and no break at 320/200%. Heights equal build 31 at 390–1440. | `r29/reflow.log` |

## Part 2 · Regression smoke

| Check | Result |
|---|---|
| Captures | 304: 298 × 200 and 6 × 404 (the intended page). 0 overflow, 0 jade text, 0 money outside champagne, 0 shadows, 0 uppercase. |
| Against builds 30 and 31 | The changes are explained: `/sell/new` −20 px (D9); admin Messages −120 px (D7 wrapping); home and hub under reduced motion carry the known "10+ items" line. **One isn't explained:** admin overview at 390 is +26 px (not investigated, possibly a data line). |
| AF2 plates | Unchanged from round 28 at all four widths. Featured-grid CLS 0; the only shifts are the known `service-row-text` ones (0.0002–0.0003). |
| Moments and coins | Rank-up and payment behave exactly as in rounds 27 and 28, motion on and reduced. |
| Jade sweep | 0. |

## Pre-existing, not a build-32 regression

**The customer order record has no leave guard.** Type a message in `/orders/:id/messages`, then leave the order in the app (after 0 or 1.5 s): no prompt, and the draft is gone when you come back.
- Only `orders/admin-workspace.tsx` mounts a `RecordDraftBoundary`, so the customer composer's `useRecordDraft` has nothing to register with.
- This contradicts DESIGN.md §8.1, "Drafts survive… navigation".
- Recommend a follow-up (P2): wrap the customer record in the boundary.

**OBJECT: D2 (P3) and D7 at 1280 (P3).**
- **D2:** the admin news editor still fails axe `heading-order` ("Article body" is an h3 under the h1, `news/blocks.tsx:51`).
- **D7:** at 1280, Accounts inventory still runs 22 px past its region, and its "Game" header breaks mid-word.

Both are small. I'll agree once "Article body" is an h2 and the 1280 accounts table fits its region with whole header words.
