# design-taste-frontend · Review round 9, build 11 (20 November 2026)

**What I checked:** build 11 against `implementation/round-brief-9.md`, `round-8-fixes.md`, `BT-09-B.md` / `BT-09-B-notes.md`, and the register's R-019 and R-082 to R-096.

**Servers:** on `taste.localhost`, after the 13:42 fixture restart:
- storefront 5301 as Maya;
- admin 5302 as owner;
- booster 5303 as Kairo.

**Viewports:**
- 1440×900 at DPR 2, 1024×768, 768×1024 and 390×844 at DPR 2;
- also 1280×800 for the admin orders table;
- also 1200×800 for the booster home.

**Keyboard and reduced motion:** checked on every changed control. Reduced motion was checked with both the device setting and the new preference.

**How:** headless Chromium DOM, computed-style and PerformanceObserver measurements. This round has no motion item that needs GPU evidence.

**Evidence:**
- scripts in `measurements/r9-*.mjs`;
- raw output in `r9/*.json`;
- screenshots in `r9/`.

**Not failed, per the brief:**
- D8, D9 and D17;
- the sell labels;
- "Shop purchase" and "Account purchase";
- the fallback names in staff lists;
- staff wording (unless it is wrong about a rule);
- warm-load CLS;
- retired files still in the public folders;
- B's three kept notes.

## Verdict per item

### Round-8 fixes

| # | Verdict | Summary |
|---|---|---|
| F6 leave prompt (mine) | **PASS** | It is now a native modal `<dialog role="alertdialog">` (`:modal` true, inert page behind, 72% backdrop). Focus starts on the 20 px heading "Leave without saving these changes?". The body is muted. **Stay** is the one jade primary; **Leave without saving** is an outline secondary with rose text. Escape closes it and keeps the URL and the typed value, and focus returns to "← Selling". Tab cycles inside the dialog. Leaving goes to `/sell`. Same at all four widths (`r9/f6-1440-modal.png`). |
| F1 account-detail actions | **PASS** | 44 px tall with 0 inline padding. 1024: Refresh and Save on one row, then Ask. 768: one row. 390: Refresh, then Save and Ask. |
| F2 account total | **PASS** | The figure stays on one line. At 1024 and 390 "Total" sits above it; at 768 they share a row. |
| F3 one status | **PASS** | One pill in the record header; no chip in the customer status card. |
| F4 back links and meta line | **PASS** | "← Order list" and "← Selling" sit above their h1. The header reads "Mythic to Honor · In progress · Fixed package · Mobile Legends · `208636ff` · Copy". |
| F5 latest update | **PASS** | `…0004` now shows "In queue → In progress", "Kairo started the boost". |
| F7 `/games` count | **PASS** | After 14:00 Tehran (fixture `stale_at`) no count shows. There is no sideways scroll, and "Open →" is hidden at 390. I didn't re-run the fresh-count case with a pinned clock; it passed in round 8. |
| F8, A1, A2 | not re-checked | These were raised by other reviewers. The order links I followed all use section paths. |

### BT-09 · the staff apps

| Item | Verdict | Summary |
|---|---|---|
| R-082 sidebar | **PASS** | Six groups (Work, People, Money, Catalog & shop, Content, System) with 32 px headers; only the current group is open. Items are 36 px and the collapse button is 32 px. At 768 the rail scrolls with a bottom fade mask. ⌘K focuses "Find a module" at every width. |
| R-083 `/admin` | **PASS** (note) | The h1 is "Overview" and there is no "Operations overview" h2 (that phrase is now the tab). Figures are whole-tile links with the full text in `title`. The five failing tasks are one rose alert. Session times are absolute with a weekday. On 32 px against 40 px for the count: see note 1. |
| R-084 `/admin/content` | **PASS** | The h1 comes first, the editor choice is a segmented row, and "Save private draft" is the one primary. At 390 it shows the read-only notice card with 0 inputs. |
| R-085 finance | **PASS** | "Needs attention / All attempts" chips, plain rows, mono refs, and no customer phrases. |
| R-086 reports | **PASS** (note) | One filter bar with Apply as the only primary. The preview appears after Apply (note 2). |
| R-087 catalog | **PASS** | Games as a table; one primary, "Create draft", at ≥ 768. |
| R-088 phone editors | **FAIL** (narrow) | Content and catalog show the notice card, but the catalog page still renders an enabled jade **Create draft** button at 390. |
| R-089 / R-091 tables below 1024 | **PASS** (note) | Orders, customers, boosters and news turn into cards at 768 and 390, with no sideways scroll and no truncated pills (0 of 24). Note 3 covers the customer card's "…" menu and empty "Account" row. |
| R-090 `/admin/orders` | **FAIL** (narrow) | There is no inner scroll box from 1280, and the header is sticky at `top: 64px`. Refs are in mono. But returning to the list does not bring back the row you came from. |
| R-092 staff records | **PASS** | The status shows once ("In queue" pill, plus a "Booster's turn" chip that names the turn). "Revision" is gone from the header. At 1440 × 900 about 465 px of the selected Overview section shows (`r9/admin-record-1440.png`). See note 4. |
| R-093 booster cards | **PASS** | One link per card, titled "Rank boost", never `rank_boost`. Pay is plain champagne text with no box. |
| R-094 `/booster` | **PASS** | Two columns from 1200 (581 / 291; 699 / 349 inside 1072), one column below. One Next session block. The fixture has no "Response needed" item, so the amber could not be observed. |
| R-095 calendar | **PASS** | "Remove window" is 40 px, an outline secondary with rose text. It opens an alertdialog, "Remove this window? Sessions already confirmed stay.", with focus on **Keep**. Escape, Keep and Tab-away close it and return focus to the button; a click outside closes it. |
| R-096 wallet and earnings | **PASS** (note) | One line under each figure ("Ready to withdraw", "Held until your withdrawal is sent", "Agreed pay, added when staff release it"). "How pay works" is a disclosure on both pages. Note 5 covers mismatched numbers and one status line. |
| R-019 no 3D or decorative motion | **PASS** | 0 canvases in both apps. The booster record shows a progress bar and no ladder. The only running animation is the header's scroll-linked edge (`animation-timeline`, duration `auto`), which is not decorative. |

### BT-10a · retired scenes and the motion setting

| Item | Verdict | Summary |
|---|---|---|
| No footer "Animated scenes" control | **PASS** | It is gone on 5301 and 5303. |
| Motion preference | **PASS** | `/account/preferences` and `/booster/account/preferences` offer "Follow device" (the default) and "Reduce motion". Choosing Reduce sets `html[data-motion="reduce"]` at once, with no reload, and it survives a reload. With the device set to reduce, "Follow device" already gives `reduce`, so the setting can only reduce motion. |
| No 3D anywhere | **PASS** | 0 canvases on every page I loaded in the three apps. This matches A's lifecycle check. |

## FAIL details

### F-1 · R-088: the catalog editor still offers "Create draft" on a phone

- **Repro:** open `http://taste.localhost:5302/admin/catalog` at 390×844, signed in as owner, and scroll past the games list.
- **Screenshot:** `r9/admin_admin_catalog-390.png` shows the notice; the button sits at y≈1357.
- **Observed:**
  - the notice card "Editing needs a larger screen. Open this page on a computer to make changes." is shown;
  - below the list, an enabled jade-filled **Create draft** button (134 px wide) is rendered and clickable.
- **Why it fails:** R-088's agreed spec is "no half lock": below 768 no edit actions are rendered, and "Edit" buttons become secondary "View" links. Creating a draft is an edit action, and here it is the page's primary, directly under a notice saying editing isn't possible.
- **Fix:** do not render "Create draft" below 768 (the same `useEditorLock` path the content editor uses). The search, the filters and the game links (now read-only views) stay.
- **Acceptance:** at 390, `/admin/catalog` shows no jade primary and no create or edit action, and the server checks are unchanged.

### F-2 · R-090: returning to the orders list doesn't come back to the row

- **Repro:**
  1. Open `http://taste.localhost:5302/admin/orders` at 1440×900, signed in as owner.
  2. Scroll to `scrollY ≈ 735–1400`.
  3. Open a row that sits in the middle of the viewport.
  4. Come back with browser Back or with the sidebar "Orders" link.
- **Observed** (`measurements/r9-restore.mjs`):
  - `scrollY` comes back as **91**;
  - the row you opened sits at `top: 860`, with its bottom cut off by the viewport (not in view);
  - focus is on `<body>`.
- **At 390:** the row comes back at `top: 0`, under the sticky app header.
- **Why it fails:** R-090's acceptance is "returning to the list scrolls back to the row you came from". At 1440 the list lands about 650–1300 px higher than where the visitor left it, with the row barely peeking in at the bottom. At 390 the row is technically in view but hidden behind the header.
- **Fix:**
  - Restore the saved scroll position, or scroll the row into the middle of the viewport, after the table has its final height. That means after the data and the sticky header layout, not on first render.
  - Use `scroll-margin-top` equal to the sticky header (64 px desktop, the app bar on phones) so the row never lands under it.
  - Move focus to the row's link with `preventScroll`, so keyboard users continue from the same row.
- **Acceptance:** at 1440 and 390, after Back and after the sidebar link:
  - the row you opened is fully in view, below the sticky header;
  - focus is on its link.

## Notes (not failures)

1. **R-083 figure size and labels.**
   - 32 px for the counts (B's deviation) reads well beside the 14 px labels. A 40 px token isn't worth adding for one strip, so I accept it.
   - Separately: every withdrawal tile is labelled "<portal> withdrawals" (`operations/overview.tsx`), so a customer "pending" tile and a customer "processing" tile share a label. Only the sub-line tells them apart.
   - On this fixture all five tiles read "Customer withdrawals" (fixture rows, not a code fault). With real data, put the state in the label: "Customer withdrawals · awaiting", "· processing".
2. **R-086.** Before Apply, the page ends at the filter bar with nothing under it. A one-line empty state ("Choose a report and Apply to preview up to 100 records") would say what Apply will produce.
3. **R-091 customer cards.**
   - At 390 each card has the name link plus a "…" menu holding Manage access, Order history and Support history. That's acceptable for staff, but it is three more destinations than "one link per card".
   - Each card also shows an "Account" label with no value. Hide empty rows on cards.
4. **R-092 selected tab.** The selected record tab is still a jade-filled pill ("Overview"), next to a jade "Message booster" primary in the strip above. B left this as a separate shared-tab change, and I agree it should be done as one change everywhere: underline or a surface fill, not jade.
5. **R-096 numbers that don't agree.** On the same booster account, at the same moment:
   - the header chip says **USD 125.00**;
   - Home's Pay block says "**USD 12.99** agreed, awaiting release";
   - the wallet says Awaiting release **USD 125.00** and Available **USD 89.99**.

   Each probably comes from a different fixture endpoint, but a booster will read the header chip as their money. Check two things:
   - that the chip shows *available* earnings, as the customer chip shows cash, not awaiting-release pay;
   - that Home's Pay figure uses the same total as the wallet.

   On `/booster/earnings`, the second agreement reads "USD 32.00 **proposed** net" with the status "**Agreed** · awaiting work review". `earnings/page.tsx` calls any non-accepted state "proposed", while `earningsStatus()` falls through to "Agreed" for any state it doesn't list. If the API can send a state other than proposed, accepted, declined or cancelled, both lines should handle it the same way. This may be a fixture value.
6. **Booster Next session** reads "Wed 18 Nov, 10:05–Tue 24 Nov, 03:15 · Asia/Jakarta". The zone label still differs from the "GMT+7" form used on cards (my BT-01 note 5).

## One line per item

- F6 leave prompt (mine): PASS
- F1 account-detail actions: PASS
- F2 account total: PASS
- F3 one status: PASS
- F4 back links and meta line: PASS
- F5 latest update: PASS
- F7 `/games` count: PASS
- F8 / A1 / A2: not re-checked (raised by others)
- R-082 sidebar: PASS
- R-083 `/admin`: PASS (32 px counts accepted; withdrawal tiles need the state in their label)
- R-084 content: PASS
- R-085 finance: PASS
- R-086 reports: PASS
- R-087 catalog: PASS
- R-088 phone editors: FAIL, narrow (`/admin/catalog` at 390 still renders an enabled jade "Create draft")
- R-089 / R-091 tables to cards: PASS
- R-090 `/admin/orders`: FAIL, narrow (returning lands at scrollY 91 with the row cut off at 1440 and under the header at 390; focus on body)
- R-092 staff records: PASS
- R-093 booster cards: PASS
- R-094 `/booster`: PASS (amber not observable in the fixture)
- R-095 calendar: PASS
- R-096 wallet and earnings: PASS (check the header chip, Home's Pay figure and the proposed/agreed status line)
- R-019 no 3D or decorative motion: PASS
- BT-10a footer control removed: PASS
- BT-10a motion preference: PASS
- BT-10a no 3D: PASS
