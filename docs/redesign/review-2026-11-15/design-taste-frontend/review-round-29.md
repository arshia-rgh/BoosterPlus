# Design Taste · round 29 · build 32

**OBJECT** on two P3 items:
- **D7 not complete:** at 1280, the Accounts inventory table runs 22 px past its own frame.
- **D2 not complete:** the news editor still jumps from its h1 to an h3 ("Article body").

**This round is partial; my usage limit ended it.** D4, D5 and the Part 2 smoke were not completed (see "Not covered").

## Run identity

- **Servers:** the served manifests match the brief.
  - storefront 5301 and moments 5304: `manifest-333072de` / `root-Bf1fyo_a`;
  - admin 5302: `manifest-8a327bed` / `root-F4j2xstW`;
  - booster 5303: `manifest-7721e37e` / `root-C7oQplLL`.
- **Browser:** headless Chromium 153 with `--disable-gpu`. Every check aborted non-GET requests, except review sign-in.
- **In-browser edits only:**
  - D10/D11: the game was marked paused by rewriting the browser's copy of the custom page's GET document and API responses.
  - D13: Maya's `/me/overview` was emptied the same way.
  - D1, D1b and D14: these rules were switched off on the page (`bypassCSP` on the test context) to compare against build 31's layout.
- **Evidence:**
  - drivers: `measurements/r29-*.mjs`;
  - outputs: `r29/` (`layout.jsonl`, `d9d13.jsonl`, `admin.jsonl`, `tables.jsonl`, `flows.jsonl` and screenshots).

## Part 1 · The fixes

| ID | Verdict | Observation |
| --- | --- | --- |
| D1 | **PASS** | No sideways scroll on home at 320/200% or 390/200%. The only mid-word breaks are "diamonds" and "accounts" in the h1 at 320/200%, which the D1 ruling accepts. With the rule switched off, the h1 at 100% has identical geometry at 320, 390, 768, 1024 and 1440. |
| D1b | **PASS** | Home (50 elements) and hub (49) service rows have identical geometry at 100% at all five widths with the container query switched off. At 320 and 390 at 200%: 0 scroll, no mid-word break in any row. |
| D14 | **PASS** | `/games` rows are identical at 100% at all five widths. At 320 and 390 at 200%: 0 scroll, no break. |
| D2 | **FAIL (P3)** | Clean on the shop product editor, the accounts editor, the seller workspace and the admin submission, at 1024 and 1440. Each has one h1, `h2.section-heading` and `h3.subsection-heading`, and axe heading-order is clean.<br>**The news editor** (`/admin/news/5eed8606…`, 1024 and 1440) shows `H1.record-title` followed by `<h3>Article body</h3>`. axe reports `heading-order`.<br>• **Cause:** `app/news/blocks.tsx:51`, which is not in D2's file list.<br>• **Fix:** `h2.section-heading`. |
| D4 | **not completed** | On the customer support composer (`useRecordDraft`), typing then an immediate Back showed no leave prompt in 12 of 12 tries at 390 and 1440. I could not confirm whether the composer keeps its draft by design (so no prompt is needed) before the limit. The real target, the order's "Report a problem" `WorkspaceDialog`, was not tested. B's own evidence is workspace-dialog 40 of 40. |
| D5 | **not tested** | The terms-review top-up needs a POST to create, which this review does not make. B's unit test covers it. |
| D6 | **PASS** | `/admin/finance/wallets/5eed86a3…`:<br>• at 390 and 767, "Grant spending credit" is hidden and the "Editing needs a larger screen" note shows, with no scroll;<br>• at 768 and 1440, the button shows and the note doesn't. |
| D7 | **FAIL (P3)** | No page scroll anywhere, and the header is sticky at 64 px with nothing trapping it from 1280.<br>• **Shop products and orders** fit their frames at 1280–1440.<br>• **Accounts inventory at 1280:** the table is 932 px in a 911 px frame, so its rows and ⋯ menus run 22 px past the rounded border (`r29/d7-accounts-1280-page.png`). This holds up to about 1310 px and in both densities.<br>• **Cause:** the nowrap pills, "Buyer pays USD …" and the 160 px Ownership column add up to more than the frame.<br>• **Fix:** let that table's long notes column take the slack, or make it a card list below about 1320.<br>Below 1280, the table scrolling inside its region is the intended behaviour. |
| D8 | **PASS** | The dialog is one scroll surface below 768: the header scrolls away and the pay footer stays sticky at the bottom. At 320×800/200%, the footer is 229 px, so the body gets 571 of 800 px. 390/100% and 320/100% behave the same. At 1024×600 there's no sticky footer, as before. The inner policy-terms box keeps its own scroll; that was already the case. |
| D9 | **PASS** | `/sell/new` step 1 after choosing the game, at 320, 390 and 1280: the fieldset has no frame (0 px border, 0 px padding). The h2, the labels, the fields and "Save and add photos" share one left edge (16 / 16 / 304 px). No scroll. |
| D10 | **PASS** | With the game paused, at 1280 and 390:<br>• all 10 stops are `aria-disabled` with tabindex −1, and the ladder has `data-disabled`;<br>• a click, Space and Enter on Mythic change nothing, send no estimate request and open no sheet. |
| D11 | **PASS** | Continue has `aria-disabled="true"` and is described by "This isn't available to order right now." A forced click, Enter or a tap moves focus to that note, with no navigation, at 1280 and 390. |
| D12 | **PASS** | `/games/mobile-legends/services/missing` returns 404 with the title "Option unavailable — PLAYORA", `robots` noindex, the h1, and "Back to game services". |
| D13 | **PASS** | With no work, there is one `nav[aria-label="Start with a game"]`, with a list named "Mobile Legends" (Boosting, Shop, Accounts, News). axe landmark-unique, list and heading-order are clean at 390 and 1440, and it looks unchanged (`r29/d13-1440.png`). |

## New finding (P3, already there before build 32)

Admin table headers and reference buttons break mid-word, because a legacy rule (`app/ui/workspace.css:8`, `:is(.workspace-experience, .admin-app) :is(… a, button …) { overflow-wrap: anywhere }`) reaches `.data-table-sort` and `.identity-ref-button`:
- "Gam / e" (Accounts, 1280–1366);
- "Reductio / n" (Discounts, 1280–1440);
- "c0ffee0 / 0" (Orders, the Customer column, 1280–1366).

**Fix:** `overflow-wrap: normal` on `.data-table-sort` and the table's `.identity-ref-button`. Evidence: `r29/tables.jsonl`, `r29/d7-orders-1280.png`, `r29/d7-discounts-1440.png`. Non-blocking unless the coordinator rules otherwise.

## Not covered (usage limit)

- D4 on the "Report a problem" dialog, and whether the support composer needs a guard at all.
- D5.
- Part 2: the money and jade sweep, AF2, the rank-up and coin check, and cold-load CLS on the changed routes. In this round's runs, 0 sideways scroll appeared on every page I opened, but that is not the sweep.

**OBJECT:**
- **D7:** at 1280, the Accounts inventory table overruns its frame by 22 px.
- **D2:** the news editor's "Article body" is an h3 directly under the h1.
