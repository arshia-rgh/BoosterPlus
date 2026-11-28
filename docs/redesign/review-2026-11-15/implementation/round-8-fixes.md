# Round 8 fixes (all five reviews)

Sources: `design-taste-frontend/`, `unslop/`, `impeccable/`, `ui-ux-pro-max/` and `threejs/review-round-8.md`. Each item names who failed it. Read the reviews for repros and screenshots.

## Required (FAIL)

| # | Item | Fix | Failed by |
|---|---|---|---|
| F1 | **Account-detail actions** (BT-07, 3rd round on this item) | Refresh and Save still have 16 px inline padding. The cause is `.account-detail-help .catalog-actions :is(.button, button)` at (0,3,0), which beats `.account-text-actions > :is(button, a)`. Make all three the same element style: `padding-inline: 0`, one weight (500), 44 px tall, 24 px gap. With the padding gone they fit one row in the 386 px column, so let the group wrap rather than force a stack (impeccable). Every label starts at the card's edge. | unslop, impeccable, uxpro |
| F2 | **Account total wraps at 1024** ("USD" / "105.00") | `white-space: nowrap` on the total's money slot, and let its size step down with the column (e.g. the summary as an inline-size container with a `clamp`), or put "Total" above the figure under about 420 px. The amount stays static. | impeccable, uxpro |
| F3 | **R-077 status stated more than once** | One pill only, by the h1, coloured by whose move it is (as on the order list). Remove the in-card "Booster's turn" pill. The current step label keeps the track's normal weight. | unslop |
| F4 | **R-077 pill and meta not by the h1** | Put "← Order list" above the h1 and the pill and mono meta line directly under it, inside the header, before its rule. Apply the same back-link order to the sell page ("← Selling" above the h1; uxpro N-7). | impeccable |
| F5 | **R-077 "Latest update" not the newest event** | On `…0004` (both fixtures) it shows "Awaiting payment → In queue" while the order is in progress, because the newer `assigned` event is skipped. Show the newest customer-visible event of any kind. If `assigned` is deliberately hidden from customers, show the status change it caused. | unslop |
| F6 | **Sell leave prompt** (shared record-draft boundary, `ui/record-drafts.tsx`) | One jade primary, "Stay". The destructive action is secondary with danger text (outline or text style). Body in `--text-muted`, not danger. Heading at section size. Copy: "Leave without saving these changes?" / "Your saved draft stays. Changes since your last save are lost." / "Leave without saving". Focus moves to the prompt; Escape stays. Prefer the existing confirm dialog (`role="alertdialog"`, focus trap) over an inline panel that reflows the page. Copy goes to the copy review. | taste, unslop, threejs F-3 (uxpro N-3) |
| F7 | **`/games` count shows when stale** (BT-06, 3rd round) | STATS234: stale figures show nothing. In `catalog/game-cards.tsx` apply the same `stale_at` deadline check as `useLiveFigures`, and have `loadFigureSeeds` drop a seed whose `stale_at` has passed, so the first HTML never has a stale count. Keep each service label together at 390 (`nowrap` on the label span), and under 500 px drop the separate "Open →" column (the whole row is the link) or move it under the services, so the name and services get the width. | impeccable, threejs F-4 |
| F8 | **Old `?section=` links and a leaking `_routes`** | The overview's Next session row (and the "In progress" row) still link with `?section=progress`. Use the section-path helper everywhere. In the order loader's legacy redirect, also drop React Router's `_routes` search parameter. | uxpro (unslop note) |

## Notes: your call, say which you take

- Orders list: when the title equals the kind (shop and account orders), drop the kind from the meta line, starting with the game (unslop, impeccable).
- "Latest update" From → To chips look like outline buttons: use the 13 px pill scale (unslop).
- The selected record tab is a solid jade pill, the same weight as the primary action (unslop).
- Package page mini track doesn't line up with the From/To rows and reads like a loading bar (impeccable).
- Two error styles in the sell form (uxpro N-4).
- Next session block's header link says "All orders" (uxpro N-6).
- Account h1 at 1024 starts a line with "·" (uxpro N-8).

## For A (with a handoff to B where B's files are involved)

| # | Item | Fix | Failed by |
|---|---|---|---|
| A1 | **One-frame Done check flash** before the completed moment | Already fixed in source by A (`[data-moment-pending]`, H-BT08-3). Verify on the next build with threejs's screencast method (2 of 4 runs showed it on 10.3). | threejs F-1 (uxpro N-1) |
| A2 | **A partly watched moment is marked played without replaying** (R-078, P2) | The fill and the flag use different visibility rules: the fill runs to the end off-screen, and the flag is written after 320/600 ms of looking at a finished fill. Make the fill restart when the wait restarts: in `useOrderMoment`, remove `data-moment-seen` when `watched()` turns false before the flag is written; drive the order ladder's fill from the card's `data-moment-seen` (or a reset key the hook bumps) instead of the ladder's own `useFirstView`. Rule: the flag is written only after one uninterrupted, in-view, complete fill. | threejs F-2 |

Note for A (not a FAIL): the count-up negative test for order amounts catches each viewport with a single capture; a shorter count-up could slip between captures. Consider a denser cadence in the negative test only.

## For the owner (not a FAIL)

- On an adjacent-rank boost (Legend → Mythic at 1440), the completed fill shows only about 31 px of visible motion for about 50 ms, because the emblem rings cover the rest; then 500 ms of nothing until the check. It meets the agreed spec. Whether it should be more visible is an owner question (threejs design note, uxpro N-2).

## Not failures

- The payment moment couldn't be watched live by unslop and uxpro: the fixture window had closed. The parent restarted 8101 at 12:01; both moments qualify again.
- "Show earlier messages" in jade is accepted by impeccable and uxpro.
