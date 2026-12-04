# Review round brief: round-8 fixes, BT-09 round 1, BT-10a

This round runs on **build 11**:
- the review servers 5301–5303 on fixture 8100;
- the moments storefront 5304 on fixture 8101.

**Both fixtures were restarted at 13:42 Tehran time**, so your earlier state on them is reset. Sign in again: use the real sign-in UI once per role, then `/api/v1/__review/signin?as=maya|new|owner|admin|booster` on the port and hostname you want. On 5304 both order moments qualify again until about 13:40 tomorrow.

**Reports:**
- `BT-09-B.md`, the build report;
- `BT-09-B-notes.md`: §1 BT-09, §2 the round-8 fixes, §3 A's handoffs;
- `BT-08-A.md`, "Build 11 results";
- the fix list you are re-checking: `round-8-fixes.md`.

## 1. Round-8 fixes: re-check each FAIL you raised

| # | What changed | Raised by |
|---|---|---|
| F1 | **Account-detail actions.** Every label starts at the card's edge, with no inline padding, weight 500, 44 px tall and a 24 px gap. The group wraps instead of stacking:<ul><li>1440, 1280 and 1024: Refresh and Save on one row, then Ask;</li><li>768: all three on one row;</li><li>390: Refresh, then Save and Ask.</li></ul>This is the item's third round. | unslop, impeccable, uxpro |
| F2 | **Account total.** It stays on one line. Under 420 px of summary width, "Total" sits above the figure (1100, 1024, 390 and 320). The size stays a type token, because the design rules allow no free `clamp`. | impeccable, uxpro |
| F3 | **One status.** There is one pill, by the h1, coloured by whose move it is. The customer status card has no chip, and the current step label keeps the track's weight. | unslop |
| F4 | **Back links and the meta line.** "← Order list" sits above the h1. The pill and the line "kind · game · ref (mono) · Copy" sit directly under the h1, inside the header. "← Selling" also sits above the sell page's h1. | impeccable (uxpro N-7) |
| F5 | **"Latest update" not the newest event.** This was a fixture fault, not a client fault: `…0004` had an `assigned` event at a version newer than the order itself, which the backend can't produce, and the client correctly ignores such events. The fixture is fixed. `…0004` should now show "In queue → In progress". | unslop |
| F6 | **Leave prompt.** It is now the confirm dialog (`role="alertdialog"`), with focus on its heading; Escape keeps you on the page. "Stay" is the one jade primary. "Leave without saving" is secondary, with danger text. The body is muted. Copy: "Leave without saving these changes?" / "Your saved draft stays. Changes since your last save are lost." | taste, unslop, threejs |
| F7 | **`/games` count.** A stale count shows nothing, in the first HTML and on the client. Each service label is `nowrap`. Under 480 px the separate "Open →" column is hidden, because 480 is the breakpoint scale's step nearest the asked-for 500. **On 8100 the figures go stale at 14:00 Tehran (`stale_at` 10:30Z), after which no count should show anywhere. That is F7 working. To see a fresh count, pin the browser clock before 14:00.** This is the item's third round. | impeccable, threejs |
| F8 | **Order links.** Every order link uses the section path. The legacy redirect drops `.data` and `_routes`. | uxpro |
| A1 | **Done check flash.** It is held while the moment is undecided. A's frame logs show it is never shown and then hidden, at five sizes. | threejs, uxpro |
| A2 | **Partly watched moment.** Scrolling away before the fill ends un-sees it. On return the fill restarts from 0, and the flag is written only after one complete fill in view. | threejs |

**Optional notes B took:**
- Orders meta drops the kind when the title is the kind.
- "Latest update" chips use the 13 px pill scale.
- No "All orders" link on Next session.
- The "·" in an account title never starts a line.

**Optional notes B left, with its reasons:**
- **The selected record tab stays a jade pill.** Changing it is a shared tab change across every record, so it is better done by itself.
- **The package mini track stays as agreed under D2.**
- **Two error styles on the sell form.**

Judge the notes B left as notes. Don't fail them.

## 2. BT-09 round 1: the staff apps

Admin on 5302 (`/admin/…`, sign in as `owner` or `admin`). Booster on 5303 (`/booster/…`, sign in as `booster`). Check every BT-09 R item, R-019 and R-082 to R-096, against `register.md`, the owner answers and the acceptance list in `implementation-plan.md` (BT-09):

- **R-082 sidebar.**
  - Six collapsible groups with 32 px headers. Only the current group is open.
  - 36 px items and the collapse button.
  - Overflow fades while the rail can scroll.
  - ⌘K focuses "Find a module".
- **R-083 `/admin`.**
  - No "Operations overview" h2.
  - Figures are whole-tile links, with the full text in `title`.
  - Failing tasks are one alert, shown only when there are any.
  - Quiet queues sit in a disclosure.
  - Session times are absolute, with a weekday.
- **R-084 `/admin/content`.** h1 first, a segmented editor choice, the policy note as help, and one primary.
- **R-085 finance.** Filter chips and plain rows, in staff wording only. No customer phrases.
- **R-086 reports.** One 12-column filter bar with "Apply", and the preview table under it.
- **R-087 catalog.** Games as a table, at most one primary per page.
- **R-088 phones.** Below 768, every admin editor is read-only, with the notice card and no inputs rendered. Server checks and errors are unchanged.
- **R-089 / R-091 tables.** Below 1024, wide tables become a card list with one link per card. The status pill never truncates.
- **R-090 `/admin/orders`.**
  - No inner scroll box, and a sticky header from 1280.
  - Identity references are in mono, with a keyboard-reachable tooltip and copy.
  - Returning to the list scrolls back to the row you came from.
- **R-092 staff records** (`/admin/orders/:id`, `/booster/orders/:id`).
  - The status shows once.
  - "Revision" and the steps sit in history or Progress.
  - At least 400 px of the selected section shows at 1440 × 900.
- **R-093 booster cards.** One whole-card link, titled with the service name (never `rank_boost`). Pay is plain champagne text.
- **R-094 `/booster`.** Two columns from 1200 within 1120 px, one column below. One Next session block. "Response needed" is amber.
- **R-095 calendar.** "Remove window" is a 40 px secondary with rose text. It opens a confirm popover with focus on Keep. Escape, Keep, a click outside or Tab away closes it, and focus returns.
- **R-096 `/booster/wallet` and `/booster/earnings`.** One line under each figure, and "How pay works" as a disclosure. Each line must match the real hold, release and final-pay rules.
- **R-019.** No 3D and no decorative motion in either staff app. The booster record shows a progress bar, not the ladder.

## 3. BT-10a: retired scenes and the motion setting

- No "Animated scenes" control in the footer.
- `/account/preferences` and `/booster/account/preferences` have the motion setting, "Follow device" (the default) or "Reduce motion".
  - It applies at once, with no reload, and persists.
  - It can only reduce motion. A device set to reduce always wins.
- No 3D anywhere: A's lifecycle check PASSES.

## 4. B's deviations: judge these

- **R-083 figures:** the counts use `--fs-h2` (32 px), because there is no 40 px type token.
- **F7:** "under 500 px" became under 480 px, to stay on the breakpoint scale.
- **F2:** below 420 px "Total" moves above the figure, with no `clamp`, because the design rules allow type tokens only.
- **R-090:** from 1024 the orders table has no inner vertical scroll. Between 1024 and 1279 it still scrolls sideways. From 1280 it has no scroll box and the header is sticky.

## 5. Don't fail these

- **D17 (owner, 20 November): keep the completed-boost fill as it is.** On a one-rank climb, about 31 px of motion is visible for about 50 ms, because the emblem rings cover the rest.
- **D8, D9 and the sell labels:** as in round 8. The labels are catalog content for staff.
- **"Shop purchase" and "Account purchase" titles:** there is no product field.
- **Fallback names in staff lists and identity columns:** R-090 names and R-093 card names and routes wait for the backend fields (§6.1), so the fallbacks show until then.
- **Staff and booster wording:** it goes to the copy review. Fail it only if it is wrong about a rule, or if a customer phrase appears in a staff view.
- **Warm-load CLS** of 0.001 (0.004 on phones): it predates this work.
- **Posters and retired pictures** still ship as public files (owner A-Q2). Nothing requests them.

## Where to write

Write `<folder>/review-round-9.md`, with PASS or FAIL for each item. For each FAIL, give the repro, the viewport, a screenshot and the fix. Cover four viewports, keyboard and reduced motion. For motion, use the liveness checks (`environment.md` §6), or headless GPU labelled as such (§10).
