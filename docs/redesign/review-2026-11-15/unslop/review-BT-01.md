# BT-01 re-check: unslop

**Build and method.** Checked on the BT-01 build served at `unslop.localhost` 5301–5303. I used Playwright Chromium, signed in through the review shortcuts as maya, owner and booster. Coverage: 26 routes (customer, public, admin, booster) at 1440×900 DPR 2, 1024×768, 768×1024 and 390×844, with a computed-style probe on each page. Scope is only what BT-01 claims to change. Page layouts that later batches rebuild are not judged.

**Evidence.**
- `screenshots/bt01/` holds one PNG per route and viewport.
- `bt01-{d,l,t,m}.json` per viewport records gutters, h1 metrics, header row, image frames, link colours, status marks, date strings and radii.
- `zoom-status-*.png`, `r042-interim-d.png` and `dialog-filters-d.png`.

| Item | Result | Evidence and notes |
|---|---|---|
| R-002 jade rim | **PASS** | No element in the main area carries a jade box-shadow or border around a picture on any captured route, at any width (`rims: []` in all four JSON files). `--rim-outer` resolves to empty. Image radii read 12 px. |
| R-003 spacing, radius, gutters | **PASS** | Gutters measure 64 / 32 / 24 / 16 at 1440 / 1024 / 768 / 390 on every workspace, admin and public list page; order records read 63/31/23/15, a sub-pixel rounding. Buttons and inputs are 8 px, cards 12 px, and the filters dialog is 16 px (`list-filter-dialog r=16px`). Card-in-card is deferred to the batches that rebuild those pages, as B's §6 says; I accept that. |
| R-004 status | **FAIL** (one fix) | The marks are right: amber icon for your move, rose for blocked (booster "On hold"), neutral dot for working, green `#4cc38a` dot for done ("Resolved", "Completed"). The word is always `--text` and nothing is tinted. "Active" is omitted on `/admin/customers`. No jade status anywhere. **Defect:** the word does not start on one column. The 14 px icon puts the word 22 px from the mark's start; the 8 px dot puts it 16 px away. Rows with an icon are indented 6 px against rows with a dot (see repro below). |
| R-005 links | **FAIL** (one link) | Admin overview, booster Today and the customer pages pass. Unclassed links are jade or underlined; tabs, breadcrumbs, back links and whole-card links are navigation, not body text. **Defect:** on `/booster/wallet`, "View earnings and agreements" sits inside `div.wallet-pending-notice` with `--text` colour and no underline (see repro below). |
| R-006 dates | **PASS** | Every date read "15 Nov, 15:40" or "Mon 16 Nov, 15:40" (weekday only on sessions); "Sell" lists show "15 Nov". No seconds, no "11/6/2026", no "Nov 3, 2026", no AM/PM, no "N days ago" on any page at any width. "GMT+7" appears only on session times: the viewer zone here is Asia/Tehran and the sessions are Asia/Jakarta, which is exactly the "only when it differs" rule. |
| R-014 h1 | **PASS** | Every workspace and admin route measures 32 px / 600 / 36.8 px at all four widths. The header row is 64 px with a `1px solid` bottom line. |
| Pre-step R-042 interim | **PASS** | Steps: current Epic, target Mythic, then current Mythical Glory. Mythic is `checked: true, disabled: true`, and the summary reads "Choose your goal and required preferences to see an estimate" with no climb named (`r042-interim-d.png`). B's keyboard and Continue evidence (`BT-01-B/evidence/r042.json`) is consistent with what I saw. |
| Motion tokens (A) | **PASS** | Computed on `/terms`: `--ease-out` cubic-bezier(.16,1,.3,1), `--dur-hover` .14s, `--dur-value` .32s, `--dur-fill` .6s. A's probe covers the reduce cases. I agree with 0.01 ms rather than 0 for the `transitionend` reason A gives. |

## Required fixes

### R-004: put the status mark in a fixed box

- **Repro.** `/support` or `/orders`, signed in as maya, 1440×900, also seen at 390. Compare "Waiting for you" (icon) with "With support" or "Resolved" (dot) in consecutive rows. The words start 6 px apart (`wordOffset` 22 vs 16 px in the probe).
- **Screenshot.** `screenshots/bt01/zoom-status-support.png` and `zoom-status-orders.png`.
- **Fix.**
  - Give the mark one box size for both forms: `.list-status-dot` and the status icon each sit in a 14×14 px box, with the 8 px dot centred in it.
  - Keep the 8 px gap, so every status word starts at the same x in a list.
  - Keep one indicator per row, the icon *instead of* the dot. This answers B's §6 question: no dot plus icon.

### R-005: the booster wallet notice link

- **Repro.** `/booster/wallet`, signed in as booster, any width. "View earnings and agreements" inside `div.wallet-pending-notice` computes `color: rgb(238, 243, 236)`, `text-decoration: none`.
- **Screenshot.** `screenshots/bt01/b-wallet-d.png`.
- **Fix.** Extend the running-text link rule to links inside notice and help blocks (`.wallet-pending-notice a`, or `div > a:not([class])` within `main`), so the link is jade and underlined like other in-text links. Then re-run B's link script on `/booster/wallet` and `/account/wallet`.

## Notes, no FAIL

- **Amber icon.** It is `hand-pointing`, which reads as a cursor or "tap here" rather than "your move". A clearer glyph would be `circle-alert` or `arrow-right-circle`. This is a suggestion; it does not count against R-004.
- **"Unread messages".** Still a jade pill on `/orders`. This is R-016, scheduled for BT-02, as B notes.
- **Wallet chip popover.** Its radius is 12 px. If it counts as a panel under R-003, it should be 16. It is rebuilt with R-008 in BT-02.
- **1200 px breakpoint.** I agree with A and B that it should be added to the allowed media widths in BT-03, with the reason recorded. Several agreed items depend on it.
