# Unslop · round 29 · build 32

**Build:** I checked the served manifests at the start, and all match the brief:
- Storefront and moments: `manifest-333072de` / `root-Bf1fyo_a`.
- Admin: `manifest-8a327bed` / `root-F4j2xstW`.
- Booster: `manifest-7721e37e` / `root-C7oQplLL`.

**Setup:**
- Host `unslop.localhost`. Screenshots are in `screenshots/r29/`.
- Scripts are in my scratchpad: `b32a`, `b32b`, `d1011`, `d11`, `d8`, `d45`, `d4*`, `d7b`, `d7c`, then `sweep29`, `ab29`, `jade29`, `done29` and `af2r29`.
- No GPU was used.
- axe ran with CSP bypassed in my own browser only.
- **Fixture states the review world lacks** (a paused service, a terms-review top-up, an empty overview): I created them only in my own browser. I rewrote the `"paused",false` literal in the page data, mocked the top-up POST and GET locally, and emptied `/me/overview`. Nothing was written to 8100 or 8101.

## Part 1: the fixes

| ID | Verdict | Evidence |
|---|---|---|
| D1 | **PASS** | Home at 100%:<br>• no sideways scroll at 320, 390, 768, 1024 or 1440;<br>• h1 line counts equal round 28 (4/4/2/4/4) and no word breaks.<br>At 320/200%:<br>• scroll is 0;<br>• the h1 breaks mid-word ("diamonds", "accounts"), which the ruling accepts. |
| D1b | **PASS** | Home and hub service rows at 100%: no scroll at any width, and no word breaks. The "under" rows at 320 and 390 are the existing phone emblem-pair rule. At 320/200% every row's text is under its picture, with no scroll and no mid-word break. |
| D2 | **PASS, except one item already held** | axe heading-order is clean on the shop, accounts and discount editors at 1440, 768 and 390, and on two seller workspaces at 390. Each record has exactly one h1. The news editor's Write section still has `h3` "Article body" under the h1 at 1440 and 768 (axe heading-order: 1). This confirms impeccable's miss; the fix is in source, held for build 33. |
| D4 | **PASS on source** (not rendered) | The fixture has no reachable record-draft note in its current state. I searched admin order help/delivery, shop orders and cases for one.<br>`record-drafts.tsx` now:<br>• updates a live ref synchronously in `update`;<br>• reports in `useLayoutEffect`;<br>• has the blocker read the ref.<br>That closes the race B traced. See note 3 for a related gap outside D4. |
| D5 | **PASS** | Mocked terms-review top-up at 1440 and 390. "Your top-up" opens with "Invoice terms under review" and "Contact support → /support". USD 15.00 is unchanged and champagne. There's no preparation dialog, and only one POST (fulfilled in my browser). |
| D6 | **PASS** | At 390, the wallet page shows "Editing needs a larger screen…" (`.admin-small-screen`) in place of Grant. At 1024, "Grant spending credit" shows and the note is hidden. |
| D7 | **PASS** (scoped), P3 note | Shop products and accounts inventory at 1280 and 1440:<br>• no page scroll;<br>• the header is `sticky`;<br>• the primary cell wraps.<br>See note 1. |
| D8 | **PASS** | **320×800/200%:** footer sticky, 229 px; head static; the body gets 571 px (more than half). After scrolling, the head is gone and the footer is in view.<br>**390/100%:** footer 69 px.<br>**1024×600:** its own static layout, with the footer reachable by scroll. |
| D9 | **PASS** | `/sell/new` step 1 at 320 and 1280: "Save and add photos" starts at the fields' left edge, to within 1 px. The fieldset has no border or padding, and there's no scroll. |
| D10 | **PASS** | **Paused page, 1280 and 390:**<br>• all 10 stops are `aria-disabled` and inside a disabled fieldset;<br>• click, Space, Enter and arrow keys leave the climb and estimate unchanged.<br>**Normal page:** 0 dimmed frames out of about 125 during hydration. |
| D11 | **PASS** | **Paused, 1280 and 390:** Continue is `aria-disabled="true"` and described by "This isn't available to order right now."<br>• A real mouse click or Enter moves focus to that note.<br>• No navigation happens.<br>Playwright's `click()` refuses `aria-disabled` buttons, so I used a real mouse click. |
| D12 | **PASS** | 404 page, `<title>` "Option unavailable — PLAYORA", robots noindex; axe document-title clean. |
| D13 | **PASS** | With an empty overview at 1440 and 390: one `nav` "Start with a game", and the list is labelled "Mobile Legends". axe landmark-unique, list and heading-order are clean. |
| D14 | **PASS** | `/games` at 100%: no scroll and the row is "beside" at every width. At 320/200% the text is under the thumbnail, with no scroll and no mid-word break. |

## Part 2: regression

- **Sweep** (`sweep29`): all four apps at four widths.
  - 0 status errors, 0 overflow, 0 broken images, 0 raw keys, 0 page errors, 0 line-start "·", 0 CLS above 0.01.
  - Only the known account-listing "Continue" × 2.
  - **Text changes against round 27:**
    - home, `/games` and the hub match round 28's refreshed figures;
    - the admin wallet at 390 gains the D6 note (+79 characters);
    - the rest are fixture dates.
- **Money** (`ab29`): 1,689 amounts over 232 loads, all champagne. The flags are identical, line for line, to round 27.
- **Jade:** 0 in 104 loads.
- **AF2 plates:** identical to round 28 at four widths on home and the hub, with 0 CLS from the grid.
- **Moments:** the completed order plays and flags once; the in-progress order shows no moment and writes no flag. Both are unchanged.

## Notes (P3, non-blocking)

1. **Accounts inventory, about 1280–1350:**
   - The table is 932 px in a 911 px region, so it runs 22 px past the content edge (past "Add a PLAYORA account"), with no page scroll. It fits from about 1360.
   - The sortable "Game" header breaks mid-word into "Gam / e" at 1280–1360. Its sort button inherits `overflow-wrap: anywhere` from `:is(.workspace-experience, .admin-app) :is(…, button, …)`, not from D7.
   - Both predate D7.
   - Fix: `overflow-wrap: normal` on `thead` sort buttons, and let the On sale or Ownership column give way.
2. **D2:** the news editor's "Article body" `h3` is on build 32, as impeccable found. The fix is held for build 33.
3. **"Report a problem"** (customer order Help) is a plain `FormDialog` with no record draft. Back right after typing leaves it with no prompt (5 of 5 tries), and the text is lost. This is outside D4's scope and likely predates it; worth a follow-up if drafts there should be guarded.
4. WebKit was not checked, as the brief says.

**AGREE:** build 32's fixes are correct and nothing regressed. The notes above are P3 follow-ups.
