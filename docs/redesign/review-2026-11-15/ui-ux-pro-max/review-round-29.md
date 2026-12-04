# ui-ux-pro-max · Review round 29 · build 32: the thirteen fixes (partial)

27 November 2026. Build 32 on `uxpro.localhost`. Served manifests match the brief: storefront and moments `333072de`, admin `8a327bed`, booster `7721e37e`. Read-only; no server touched; no GPU.

**Status: complete.** A first version of this file was partial; D4, D8 and Part 2 are now checked.

## Part 1 · The fixes

| ID | Verdict | What I saw |
|---|---|---|
| D1 | **PASS** | At 100%, the home h1 has no mid-word break at 320, 390, 768, 1024 or 1440. At 320/200% there's no sideways scroll; only "diamonds" and "accounts" break mid-word, as ruled. |
| D1b | **PASS** | At 100%, no service row on home or the hub matches the `< 12em` query at any width (rows are 18–40.6em), so layout is unchanged by construction. At 320/200% all four rows stack (9em), with no scroll and no mid-word break. |
| D2 | **PASS on the shop and accounts editors; one gap on the news editor (F-1)** | **Shop and accounts editors (1440, 768):** one h1, and no look difference between `h2.section-heading` / `h3.subsection-heading` and a bare h3 / h4 in the same place. axe `heading-order` is clean.<br>**News editor:** see F-1. |
| D4 | **PASS** | **Setup** (`focus/d4b.mjs`, `focus/d4c.mjs`): admin order 3cd72184, Payment, "Review case". This opens the inline case workspace, whose note fields use `useRecordDraft`. I typed in "Message to the customer" and pressed Back with **no pause**, reaching the record by real link clicks only.<br>**Leaving the record** (list → record → Payment, Back past the record):<br>• the "Leave without saving these changes?" alert shows 5 of 5 at 1280 and 5 of 5 at 1280 with touch/`isMobile` emulation (5 of 5 also with a 1 s pause);<br>• Stay keeps the text and the URL.<br>**Within the record** (Payment → Overview): no prompt, and the text survives in all runs. The record shell keeps the draft, as PANEL_UX_REVISION intends.<br>**Not reached:** 768, because my script couldn't click the order link in the 768 list layout. My earlier attempts reached the record through a bare `history.pushState`, which React Router can't block; those runs are discarded. |
| D5 | **PASS** | I served the wallet read with a top-up in `terms_review` (in my browser only) and replayed the hand-off through `history.state`. At 1440 and 390 the hand-off state is cleared and "Your top-up" opens with:<br>• "Invoice terms under review";<br>• "Contact support" linking to `/support`;<br>• USD 200.00 in champagne, unchanged. |
| D6 | **PASS** | At 390 the person wallet shows "Editing needs a larger screen." At 1024 "Grant spending credit" is offered. |
| D7 | **PASS on its acceptance; P3 note (F-2)** | **From 1280** (Shop products and Accounts inventory, with a long name injected into the primary cell):<br>• the primary cell wraps `anywhere`;<br>• the page doesn't scroll;<br>• the header is sticky at 64 px;<br>• the region is not a scroll container. |
| D8 | **PASS** | On `legend_to_mythic`, "Review order" runs the form's validation POST; I closed the dialog unpaid.<br>**320×800 at 200%:** one scroll surface (the dialog). The header is static and scrolls away (501 px), the pay footer is sticky (260 px), and the body gets 540 of 800 px.<br>**390×844 at 100%:** footer 69 px.<br>**1024×600:** the dialog is still 536 px and scrolls as a whole, with header and footer static.<br>The consent terms keep their own 238 px inner box, as before. |
| D9 | **PASS** | At 320 and 1280 the fieldset has a 0 border and 0 padding, and the heading, field and "Save and add photos" share one left edge (16 / 304 px). |
| D10 | **PASS** (runtime and code) | **Runtime, at 1280 and 1440,** with the ladder's ancestor fieldset disabled in the browser:<br>• all 10 stops are `aria-disabled`, with 0 tabbable;<br>• click, Space and Enter on the stops leave the climb unchanged;<br>• re-enabling unlocks it.<br>The fixture has no paused game: the custom page's data comes through the SSR `.data` stream, which my browser can't rewrite. So the real paused path and the hydration dimming are A's evidence, not mine. |
| D11 | **PASS on code review** | On an unavailable service, Continue gets `aria-describedby` pointing at a `tabIndex=-1` status note, "This isn’t available to order right now.". `submit` focuses that note and returns before navigating. Not exercised at runtime, for the same reason as D10. |
| D12 | **PASS** | 404, title "Option unavailable — PLAYORA", `noindex`, and no axe `document-title` violation. |
| D13 | **PASS** | At 1440 and 390, with the empty scenario: one `nav` labelled "Start with a game" holding a labelled "Mobile Legends" list. axe `landmark-unique`, `list` and `heading-order` are clean. |
| D14 | **PASS** | `/games` has no scroll at 320/200%, and at 100% no row matches the `< 12em` query at any width. |

## Findings

| ID | Repro | Fix | Severity |
|---|---|---|---|
| **F-1 (D2)** · news editor `heading-order` | Open `/admin/news/5eed8606…` at 1440 or 768. The headings are `H1.record-title` and then `H3` "Article body", so axe `heading-order` flags it. The D2 sections exist but don't render in this fixture state, so "Article body" is the first heading after the h1. | Make "Article body" an `h2.section-heading`, like the other converted sections. | P3 (axe best-practice) |
| **F-2** · Accounts inventory columns at 1280–1366 | At 1280 and 1366 the "Game" column header breaks mid-word ("Gam" / "e"). At 1280 the table is 932 px in a 909 px region, ending 22 px past the content edge (`evidence/d7-accounts-1280.png`). The page doesn't scroll. Not caused by D7: the narrower primary cell can only have helped. | Give the "Game" column a `min-inline-size` that fits its header, or let "On sale" take the slack. | P3 |

## Part 2 · Regression smoke

| Area | Result |
|---|---|
| Regression probe vs build 31 (`p29.jsonl` vs `p28.jsonl`) | Only ±1 px on the hub's first service row. The known small hub and package shifts read 0 this run. |
| AF2 (`af2-29.jsonl`) | Unchanged from round 28 at four widths:<br>• "Legend V → Mythic", "412 skins", "In-game item";<br>• 4:3 on `--surface-2`, no champagne, one height per row, titles printed once;<br>• 0 shifts from the featured grid. |
| Jade sweep | 378 route-views, 0 hits. |
| Money | Unchanged: champagne and tabular, with no animation near money in any sweep view. |
| Workspace sweeps | Customer 472, booster 124, states 72 (20 of 24 recoveries show Retry; `/account/wallet` as before), interactions 112 views and 32 interactions. No overflow, no broken image, no shift above 0.01, no exceptions. |
| Admin | Inventory 1,148 rows with 0 failures. Wanted accounts has the 4 known fixture failures. Returns has 22 X13 runner flags, the known runner gap. |
| Public journeys | 589 observations: 0 overflow, no view with two primaries, and only the intended invalid time zone errors. |
| WebKit, skip link, accessibility | 8, 8 and 24 cells, 0 failures and 0 violations. My WebKit run doesn't cover the D1b container-query em at 200%. |
| CLS | Order CLS 385 of 385 at 0. Review and seller CLS 79 loads, worst 0. |
| Phone lock | 268 admin routes: PASS. |

**AGREE:** all thirteen fixes are right where I could exercise them. D11 passes on code review only, because the fixture has no paused game. Part 2 is clean. F-1 (the news editor's "Article body" h3) and F-2 (the Accounts inventory "Game" column at 1280–1366) are P3 follow-ups and don't block.
