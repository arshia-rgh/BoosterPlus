# Round 18 fixes · Implementer B · notes (Y1–Y9)

24 November 2026. These are the source fixes for build 22 (`round-18-fixes.md`). The results on build 22 itself are in `R19-B.md`.

Before the build, each fix was proved on private builds compiled in scratch copies of `frontend`, against the shared fixture 8100. The first ones were storefront `manifest-22106b36` on 5431 (Y1) and admin `manifest-c9234b07` on 5432 (Y2). The final private builds, with Y1–Y7 together, were storefront `e4dd8120` (5431), admin `a5338c66` (5432) and booster `8701ac0f` (5433). Y8 and Y9 came after them and were checked on build 22.

Evidence is in `R19-B/checks/`; scripts are in `R19-B/scripts/`. There is no backend, API, schema or budget change, and nothing is committed.

## Y1 · Purchase total moved after the review's first frame

**Cause** (`R19-B/scripts/y1-diagnose.mjs`, `checks/diagnose-768-reduce.jsonl`):
- The package and custom-boost review (`orders/submit.tsx`) opened its dialog while two reads were still pending: the sign-in check and the terms text for the consent box.
- In the first visible frame the body was 547 or 711 px. Sometimes the footer showed "Checking sign-in…" with no consent; sometimes the consent showed without its terms box.
- One frame later the 240 px terms box arrived, the body reached 959 px, and the dialog re-laid out. The total moved, for example 809 → 806 at 768.
- The account listing and shop reviews already hold their terms when they open, which is why the listing held still.

**Fix, once, where the review is opened:**
- `orders/consent-terms.ts`: a new `useTermsRead(version)` returns the terms document and `settled`. `settled` is true once the read has answered (success or failure), or straight away for a missing or invalid version. `useTermsDocument` is now a wrapper over it and is unchanged for the order page (`orders/parts.tsx`).
- `orders/purchase-review-dialog.tsx`: a new `loading` prop keeps the native dialog suspended (mounted but closed) through the existing `Dialog` path. `showModal` therefore runs once, with the whole body in place.
  - The opener and initial focus are recorded at that moment, so focus, Escape and return to the opener are unchanged.
  - The dialog's existing `money` marker (X6) still keeps the entrance still.
- `orders/submit.tsx`: `loading` is true until sign-in has answered and, when signed in, until the terms read has settled.
  - A sign-in error opens the review with its retry, as before.
  - A failed terms read opens the review with the full-terms link and no box, as before.

**Tests** (`orders/submit.test.tsx`):
- "opens the review only once sign-in and the terms box have answered…": the dialog is closed while the terms read is pending. Once it answers, the dialog opens with the terms in the box and focus on the heading. With `loading={false}` this test fails ("Expected the element not to have attribute: open"), so it catches the old behaviour.
- "still opens the review when the terms read fails".
- The orders and catalog suites pass: 86 files, 764 tests, before the two new ones.

**Browser proof** (`R19-B/scripts/y1-frames.mjs`):
- **Sampler:** armed before the click. From the dialog's first visible frame, it records for 550 ms every visible money figure's coordinates and the dialog's box.
- **Pass condition:** every figure and the box stay identical, focus is on the review heading, consent is unticked, and Escape closes the review and returns focus to the page.
- **Writes:** only the estimate, validate and shop-quote POSTs are allowed; everything else is aborted.
- **In-app "Reduce motion":** set through its browser-only `playora.motion` key, so the shared fixture is not written to.

| Run | Opens | Result |
|---|---:|---|
| Build 21 (5401), four reviews at 768, three motion modes, 5 each | 60 | **Y1 reproduced.** The package total moved 828 → 825 in 14 of 15 opens, in every motion mode. The custom boost moved once (device-reduced; the dialog went from 821 to 836 px tall). The listing and shop held still. (`checks/y1-build21-768.jsonl`) |
| Private build (5431): package, custom boost, account and shop; 390, 768, 1024 and 1440; normal, device-reduced and in-app reduce; 5 opens per cell | 240 | **All 240 pass.** Every package and custom first frame already has the terms box. Translate is 0 and opacity 1 in every frame. (`checks/y1-private.jsonl`) |

**Not changed:** on the shop review, Escape returns focus to a form input, not to "Review order". Build 21 does the same in the control run, so this is existing behaviour, not part of Y1.

## Y2 · Suppliers page shifted on cold load

**Cause.** There were two parts, found in turn:
- **Part 1, as reported:** in build 21 the automation disclosure rendered before the library read had answered. The 241 px catalog summary then arrived above it and pushed it down. My control run on build 21's admin (5402) reproduced threejs's values for both roles: 0.083 at 768, 0.048 at 1024 and 0.028 at 1440, plus 0.058 at 390 × 844 DPR 2 (`checks/y2-build21.txt`).
- **Part 2, found by my first fix:**
  - The first attempt mounted automation only once the library had answered. It still shifted: 0.212 at 768 and 0.169 at 1440 (`checks/y2-private-attempt1.txt`).
  - A frame trace showed why. The summary and the closed automation disclosure (80 px) now arrived together, but one frame later the disclosure opened itself to 2,117 px and pushed the library down. `ShopAutomation` opens itself when a rule needs attention, which is intended. Its read just answered a frame later.

**Fix** (`suppliers/library.tsx`, `suppliers/automation.tsx`):
- The catalog summary, the automation panel and the library appear together, once both the library read and the automation read have answered. Until then there is one loader ("Loading private supplier catalog…"), as before.
- `ShopAutomation` stays mounted from the start, in a `hidden` wrapper until then, so its read starts at once. It reports through a new `onSettled` callback.
- The reveal is latched. A later connection or filter change clears the library data while it loads, but the automation panel stays mounted and visible, so an unsaved automation draft survives. The existing draft test still passes.
- A library error still shows its error and retry straight away.

**X2 phone behaviour is unchanged:** the panel and its phone lock are the same component in the same place. The full admin phone-lock scan on the private build was stopped at 18:49 for threejs's quiet GPU window, after 212 routes passed with 0 failures, including `/admin/shop/suppliers` (`checks/phone-lock-private-interrupted.log`). That partial run is kept as evidence. After the window, the full rerun passed: **268 admin routes at 390 × 844, 0 failures** (`checks/phone-lock-private.log`).

**Test** (`suppliers/library.test.tsx`), "reveals the summary, automation and library together once both reads answer, then keeps automation":
- Nothing is revealed while both reads are pending.
- Nothing is revealed when the library has answered but automation has not.
- Both appear once both answer.
- Automation stays after a connection switch clears the data.

It fails on build 21's code and on my first fix (the version without the latch), and it passes now. The supplier suites pass: 8 files, 84 tests.

**Browser proof** (`R19-B/scripts/y2-cls.mjs`): cold-load CLS on `/admin/shop/suppliers` for owner and administrator, five fresh loads per width. The viewports follow threejs's probe: 768 × 1024 with touch, 1024 × 768, 1440 × 900, and 390 × 844 for X2.

| Build | Owner | Administrator |
|---|---|---|
| Build 21 (5402) | 0.058 / 0.083 / 0.048 / 0.028 | 0.058 / 0.083 / 0.048 / 0.028 |
| Private (5432) | **0.0000 on all 20 loads** | **0.0000 on all 20 loads** |

Widths are 390 / 768 / 1024 / 1440; each value is the worst of five loads. The automation disclosure was present on every private load.

## Y3 · Shop review returned focus to Quantity

- **Cause, in two parts** (`checks/y3-build21.jsonl`, `checks/y3-private-attempt1.jsonl`):
  - On the shop product, Close and Escape used Back's handler (`leaveReview`). It sets `editing`, so the form's first field takes focus. On build 21 that sent focus to Quantity in all 16 Close/Escape cases.
  - Separating Close exposed the second part: "Review order" is busy (disabled) while the quote loads, so focus had already left it when the dialog opened. The dialog's own return then had nothing to go back to, and focus ended on `<body>` (private attempt 1).
- **Fix** (`shop/supplier-purchase.tsx`): Close and Escape use `closeReview`, which sends focus to "Review order" after the review closes. Back and the stepper links still go to the first field.
- **Test** (`shop/supplier-flows.test.tsx`): Close returns focus to Review order, and Back goes to Quantity. It fails on build 21's code and on the version without the explicit focus.
- **Browser** (`y3-focus.mjs`, 4 widths × quantities 1 and 1.5 × Escape, Close and Back): 24 of 24 pass on the private build. Build 21 fails 18 of 24 (the 2 Back failures at 390 were the probe's own, on both builds).

## Y4 · Keyboard retry lost focus on customer lists

- **Fix:** the X12 booster pattern (`ui/list-retry.ts`) on `/orders`, `/support`, the wallet balance and the wallet activity list.
  - After a successful retry, focus goes to the first restored row, the restored balance, or the empty state's title (`EmptyPanel` now carries `data-list-result`).
  - After a repeated failure, focus stays on the retry.
  - The hook takes a typed region, and also finds a retry marked `data-list-retry` ("Refresh activity").
- **Tests:** orders (row and empty), inbox (row and empty), wallet balance and wallet activity. All six fail with plain `reload`.
- **Browser** (`y4-retry.mjs`, after ui-ux-pro-max's `recov.mjs`): the read returns 503 on load and on the first keyboard retry, then succeeds on the second. 16 of 16 pass on the private build, with focus on the retry after the failure and on the first restored item after success. All 16 fail on build 21: focus falls to `<body>` and the second Enter does nothing.

## Y5 · Line-start "·" at 390

- **Fix:**
  - `serviceTitle` returns `joinSeparators(...)`, so every package name with " · " (M5) is joined once, at the source.
  - A shared `separator` constant ("\u00a0· ") is used where JSX puts a separator between parts: the earnings titles, sessions, the calendar window line and the supplier product rows. The supplier category name is joined as well.
  - The calendar zone and the notification order reference use the no-break space too.
- **Tests:** `serviceTitle` joins separators, and the calendar and notification expectations were updated to the no-break space.
- **Browser** (`y5-dots.mjs`, 390 × 844; a dot starts a line when the character before it is on an earlier line): 11 of 11 routes pass on the private builds. Build 21 fails 10 of 11.

## Y6 · One jade primary per view

- **Row and list actions → secondary:**
  - article block insert and move, and the editor's top "Save draft" shortcut;
  - supplier "Manage automation", "Refresh catalog now", "Review …" and "Prepare listing draft";
  - availability "Stop/Reactivate emails";
  - privacy "Cancel deletion request" and "Recheck holds" (customer and admin);
  - "Preview saved payment policy";
  - "Calculate delivery forecast", "Change booster" (once work exists) and "Add quote line".
- **Destructive:**
  - "Remove block" and "Remove line" (no confirm: they only edit an unsaved draft).
  - "Reject customer review", behind an `alertdialog` confirm like S3's ("Keep reviewing" is the primary). The note and reason are checked before the confirm opens, and a missing one takes focus.
- **Order status banner:** its action steps back to secondary on the section it leads to, where that section's own control leads. On a staff record's other working sections, a banner link that only goes elsewhere (not an `edit` decision) also steps back. "Prepare quote" stays the primary on Request.
- **Tests:** the Reject confirm by keyboard (`reviews/reject-confirm.test.tsx`), and two banner tests.
- **Browser** (`y6-jade.mjs`, 768 and 1440; selected tabs excluded): every listed screen has at most one jade action on the private builds. Build 21 had 28 (article editor), 30 (suppliers), 5 (availability), 4 (privacy) and 2–4 elsewhere.

## Y7 · Raw keys in the article editor

- **Fix** (`news/model.ts`): `keyLabel` and `blockKindLabel` for the record's state line, the block legends and the "New block type" options. Saved values are unchanged.
- **Browser** (`y7-labels.mjs`): the private build shows "Draft · Saved revision 1", "Block 1 · Paragraph" and options "Paragraph, Heading, …". Build 21 showed four raw keys.

## Y8 · Money colours on the seller discount request

- **Fix** (`discounts/discounts.css`, features layer): on `.seller-review` only, money figures use `--money`, a struck figure keeps the was-price tone, and "% off" uses `--text`. The discount list's percent column is unchanged.
- **Check:** `y8-money.mjs` reproduces it on build 21 (12 figures body white at 390, 17 at 1440). It runs on build 22.

## Y9 · One return on the seller discount request

- **Fix** (`admin/shell.tsx`): on `/admin/discounts/requests/:id`, the breadcrumb's parent falls back to `/admin/discounts?tab=requests` when there is no list state. The record's "← Seller requests" `RecordReturn` then has the same destination and hides itself, as on filtered entry (X13).
- **Test:** the X13 table in `admin/shell.test.tsx` now expects one return for a direct visit.
- **Probe:** `seller-request.mjs` expects one return in the direct state; the previous version is kept as `seller-request.attempt-2.mjs`.

## Final private run (Y1–Y7 together)

`checks/final-exits.txt`, every step exit 0:
- Y6, Y7, Y5, Y4 and Y3 as above;
- Y1 matrix, 240 of 240;
- Y2, 8 of 8 cells at CLS 0;
- admin phone lock, 268 routes;
- Vitest, 410 files / 3,105 tests.

Earlier passing runs are kept with a `prev-` prefix.

threejs's own Y1 sampler (`threejs/r18/y1.mjs`, copied to `R19-B/scripts/threejs-y1/` with only the port and import path changed) passed 15 of 15 custom-boost runs at 768 on private storefront `6c9d250b`: five per motion setting. The USD 16.00 total stayed at y 232.6, with the dialog at top 32 and 960 px tall in every frame.

## Source checks

- ESLint (`--max-warnings 0`), Prettier, Stylelint and `tsc --noEmit` pass on every changed file.
- The Y1/Y2 checkpoint suite passed 409 files / 3,094 tests (`checks/vitest-source.log`). The final private run passed 410 / 3,105.
- The first full run after Y5–Y7 failed two tests, and that run is kept (`checks/vitest-source-2-attempt1.log`):
  - an artwork test expecting the old "Block 1 · image" legend;
  - my reject test, where the field focus from the first empty click landed after the confirm under full-suite load. The test now waits for that focus.

  Both were updated, and the rerun passed.
- All of §4 runs on build 22 (`R19-B.md`).

## Servers and leftovers

- **Private servers 5431–5433:** stopped before build 22.
- **Not touched:** 5301–5305 and 8100/8101.
- **Scratch copies:** `y1-copy`, `y2-copy` and `y3-copy` in my scratchpad.
