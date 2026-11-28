# design-pro · Round 23 · Build 26 · first review (whole site)

## 1. Overall verdict

**OBJECT, on two small items (F1, F2).** Everything else is a note or a proposal.

The redesign is calm and coherent. It is honest about money and about who acts next, and it has few AI-made tells. The rank emblems carry the identity. Type, ground, jade and champagne are applied with discipline across all three apps.

Two things stop me from agreeing:
- **F1:** every fixed-package page tells a visitor who has touched nothing that their "selections changed" and that they should check again.
- **F2:** order-record status chips use jade for "In progress" and "Completed". That breaks the agreed rule that jade is never a status colour.

Both are display-only fixes.

I also flag a hand-off risk as an owner decision (P-1). `DESIGN.md`, which `CLAUDE.md` tells every future session to follow, still describes the retired story, stages and apertures.

**How I reviewed:**
- **Brief contract:** `DESIGN.md` together with `owner-decisions.md`, `owner-answers.md` and the agreed register. Where they conflict, the owner answers and the agreed register win, because they are later.
- **Browser:** Playwright Chromium, headless on the Metal GPU. The §6 checks passed: visible, 120 rAF frames in 2 s, `document.timeline` advanced 2,016 ms, renderer "ANGLE Metal, Apple M4 Pro", 2 medallion canvases mounted.
- **Host:** `designpro.localhost`, ports 5301–5304, build 26, as served.
- **Coverage:**
  - 19 public routes at 390, 768, 1024 and 1440;
  - 16 customer routes at the same four widths;
  - 15 admin routes at 1440, 768 and 390;
  - 7 booster routes at 1440 and 390;
  - the public routes again with reduced motion at 1440 and 390.

  That is 224 captures, each with an automated scan of the rendered page: overflow, jade on non-actions, champagne on non-money, amounts not in the money style, gradients, uppercase text, fonts, shadows and target sizes. They are in `r23/cap/` and `r23/cap.jsonl`.
- **By hand:**
  - a keyboard walk of the home page;
  - the home ladder (every endpoint type);
  - the package jump and the shop item validation, without submitting;
  - the order payment step;
  - both moments on 5304, at 1440 and 390, with motion on and off.
- **Not done:**
  - no timing or performance measurement (B's GPU checks were running);
  - no physical device, screen reader or trackpad;
  - nothing submitted.

Videos in `r23/video/` are observational only.

## 2. Strengths to keep

- **The ladder is the hero, and it is product material, not decoration.**
  - Ten real emblems.
  - The ranks below the current one are dimmed, and the chosen span is filled in jade.
  - The phone switches to From/To rows (`cap/home-390.jpg`).
  - It is fully keyboard-operable. Focus shows as a 2 px `--focus` outline on every stop I tabbed (`kbd-_-1440-14.png`).
  - This is the single most distinctive thing on the site. Keep it as the one signature.
- **Colour discipline.** The scan found zero champagne on non-money text and zero standalone amounts outside the money style on all 224 captures. Its only hits are split "USD" spans that are real money. Jade marks actions, selection and stepper progress.
- **No slop vocabulary:**
  - no gradients on surfaces;
  - no uppercase kickers, glass, glows, carousels or stagger-on-scroll;
  - no invented metrics;
  - no ornamental emoji.

  The only `gradient` in the scan is `.standalone-link`'s drawn underline, which is the specified link hover. One font family plus the mono for identifiers, everywhere.
- **Honest emptiness:**
  - "Coming later" is one quiet line on `/games`.
  - The "10+ items" count respects the ≥ 10 rule.
  - Unavailable games are not cards.
  - The hero shows no invented price (D5).
- **Whose move:**
  - Order rows and record headers use the amber hand for "your move" and a neutral dot for PLAYORA's.
  - The customer record's action card ("Pay to start your order." / "Suggest a time to play.") always says the next step in one line with one button.
- **Reduced motion:**
  - With motion off, there are no canvases on any public page. The coins correctly drop out (OA-2).
  - The ladder still renders at its final state.
- **Staff apps are plain and dense, as briefed.** The admin order record's "Customer's turn · Nothing to do until the customer pays. · Check payment" strip is the clearest state line in the product.
- **Validation:**
  - Shop "Review order" with empty fields moves focus to the first bad field.
  - The page shows a summary and inline errors with icons (`shop-review-1440.png`).
  - Nothing is sent (I watched for non-GET requests).

## 3. Findings

### F1 · P2 · Fixed-package pages say "Selections changed. Check again for an updated result." before any interaction

- **Repro:** `http://designpro.localhost:5301/games/mobile-legends/packages/legend_to_mythic` (or `epic_to_legend`), signed out or signed in as Maya. It reproduces at 390, 768, 1024 and 1440, with motion on and off. Don't touch anything.
- **Evidence:**
  - `r23/cap/package-1440-full.jpg`: the "Your package" card at the bottom of the form;
  - `r23/package-selections-changed-390.png`, `-768.png`, `-1024.png`.
- **What is wrong:**
  - The status claims the visitor changed something and tells them to "check again".
  - There is no check control in that card, so the line reads as an error with no recovery.
  - It sits under "1 of 4 details added", on every fixed-package purchase.
- **Cause:** `catalog/dynamic-form.tsx` reaches `state="changed"` through `setChanged(true)` in its update path (line 908). That path appears to run for the automatic prefill (the timezone is filled in as "Asia/Tehran" on load), so a default looks like a visitor edit. The text comes from `experience/selection-summary.tsx:231`.
- **Fix:**
  - Don't set `changed` for programmatic defaults or prefill. Only a visitor's own edit after a completed check should produce "changed".
  - Before any check, show the existing "unchecked" guidance.
- **Acceptance:** on a fresh load of each package at four widths, "Selections changed" is absent. It appears only after a check result exists and the visitor then edits a field.

### F2 · P3 (rule breach) · Order-record status chips use jade for "In progress" and "Completed", and the "New" badge is jade-filled

- **Repro:** signed in as Maya at 1440. Either of these shows it:
  - `5301/orders/cdebd876-0de7-4000-8000-000000000009/delivery`, the "Latest update" card;
  - `5304/orders/f188c5f3-0de7-4000-8000-000000000007/progress`.
- **Evidence:**
  - `r23/status-chip-jade-5301-1440.png`;
  - `r23/moment-done-1440-900.png`;
  - computed values: "In progress" and "Completed" are text `rgb(127,235,182)` (`--action-hover`) with border `--action`; "New" is filled `rgb(91,227,160)`.
- **Rule:** the final agreed status spec (register, status entry) says "Jade is never a status colour". Done is a green dot only, never a fill, pill, text colour or button, and working is neutral. DESIGN §1.3.2 says the same.
- **Cause:** `orders/order-workspace.css:460–464`, `.status-chip[data-state="in_progress"], [data-state="completed"] { border-color: var(--action); color: var(--action-hover) }`. The `.latest-update-new` badge is jade too.
- **Fix:**
  - Neutral chips for in_progress.
  - Completed as neutral text with the green done dot (or the neutral check icon, matching AC5's ruling).
  - "New" as the neutral badge (`--surface-3` / `--text-muted`).
- **Acceptance:** no jade text, border or fill on any status chip or badge across order records at four widths.

### F3 · P3 · The selected record-section tab is a jade-filled pill, the same shape and colour as the primary button next to it

- **Repro:**
  - `5302/admin/orders/fa29eecc…` at 1440: the "Overview" tab sits 30 px below the "Check payment" primary.
  - `5301/orders/a6626d9d…/payment`: the "Payment" tab and "Pay USD 20.00".
  - `5303/booster/orders/a211eed5…`: "Overview" and "Start work".
- **Evidence:**
  - `r23/cap/a-order-1440-full.jpg`;
  - `r23/cap/c-order-pay-1440-full.jpg`;
  - `r23/cap/b-order-1440-full.jpg`.
- **What is wrong:**
  - DESIGN §6.5 specifies record sections styled like tabs: selected is a 2 px `--action` underline plus `--text`. The game bar does this, so the product now has two tab styles.
  - The filled pill reads as a second primary action in every record.
- **Fix:** selected section = underline + `--text`, as in the game bar. Keep the `aria-current="page"`.

### F4 · P3 · Configurator "Where and when" grid is unbalanced

- **Repro:** `5301/games/mobile-legends/boosting/custom`, at 1440 and 1024.
- **Evidence:** `r23/cap/config-1440-full.jpg`.
- **What is wrong:** "Where you play" pairs with "Earliest preferred completion". "Latest preferred completion" then sits alone on the next row, separated from its pair by the earliest field's three-line help.
- **Fix:** put Earliest and Latest side by side on one row, with the shared help once below them. "Where you play" goes on its own row above.

### F5 · P3 · Phone configurator puts "Save to favorites" as a full outlined button above the step indicator

- **Repro:** `…/boosting/custom` at 390.
- **Evidence:** `r23/cap/config-390.jpg`.
- **What is wrong:** the first control after the title is a secondary action that isn't the task. The ladder starts below the first screen's midpoint.
- **Fix:** make it a quiet text or icon action beside the title (as on desktop), or move it after the form.

### F6 · P3 · Admin Overview metric tiles truncate the part of the label that tells them apart

- **Repro:** `5302/admin` at 1440.
- **Evidence:** `r23/cap/a-overview-1440.jpg`.
- **What is wrong:**
  - The five tiles all read "Customer withdrawals ·…". The distinguishing state is cut off.
  - The second row's counts (5, 4, 3, 7, 7) under order names have truncated, unexplained sub-lines.
  - The repeated titles are fixture data (R-083), but the ellipsis placement is the product's.
- **Fix:** lead with the distinguishing word ("Processing · customer withdrawals") or allow two lines. Keep the full text in `title`.

### F7 · P3 · Shop item shown two ways

- **Repro:** `/games/mobile-legends/shop` against `/games/mobile-legends/shop/00000000-0000-4000-8000-000000000100`, at 1440.
- **Evidence:**
  - `r23/cap/shop-1440-full.jpg`: the tile shows the typographic "55 Diamonds";
  - `r23/shopitem-signedin-1440.png`: the detail page shows a crystal render.
- **What is wrong:** the same product looks different between list and detail, so the visitor loses the visual anchor when moving between them.
- **Fix:** use the same representation in both: the asset-2 pictures when they arrive, the typographic tile until then.

### F8 · P3 · Copy and redundancy notes

- **Shop validation messages capitalise field names:** "Enter Player ID." and "Choose Server." Write "Enter your player ID." and "Choose a server." (`shop-review-1440.png`).
- **The home ladder repeats Mythic-tier names:** for Mythic-tier endpoints the bold sub-label repeats the rank label ("Mythical Glory / Mythical Glory", `motion-home-goal-150.png`). Show the sub-label only when it adds a division or stars.
- **Booster order overview states the route twice:** "Epic III 3 stars → Mythic 0 stars" in the header and "Epic III · 3★ → Mythic · 0★" in Order details (`cap/b-order-1440-full.jpg`). Use one form.
- **Account detail scatters five quiet jade links:** "Refresh availability & terms", "Save to favorites", "Ask about this account", "Availability notifications" and "Account purchase reviews" sit under the purchase summary (`cap/account-1440-full.jpg`). Group them, or drop "Refresh availability & terms" for visitors.

### Fixture artefacts seen (not product defects)

- **Wallet funding has expired by the time you look:** `wallet-funding.expires_at` is `iso(-0.25)` in `env/mock-api/private.mjs:362`, relative to fixture start. "This wallet check expired" shows on load and "Check again" returns the same expired check, so Pay stays disabled. This is the same class as environment §14; worth a fixture fix like that one, so later reviewers don't misread it.
- **Featured "Weekly Diamond Pass" price disagrees with the grid:** the featured card shows USD 1.99 (was 2.29) while the grid shows the same product at USD 1.50. The cause is the hard-coded promo in `world.mjs:391`.
- **Payment policy box text is out of date:** it says "There is no customer wallet or account top-up", directly under the wallet split. It is the fixture's old policy revision.
- **Fixture-only product details:** "Sandbox product · simulated delivery", quantity "0.5–10, in steps of 0.5", and the TR/US region note on a Global item.
- **Login header skeleton:** once, a `/login` capture caught the header's signed-in skeleton (an empty chip and an avatar circle). A probe 0.5–8 s after load always showed "Sign in". It was transient and did not reproduce, so it is not a finding.

## 4. Larger proposals

### P-1 · Owner decision · Bring `DESIGN.md` in line with the shipped, agreed system before hand-off

`CLAUDE.md` says to read `DESIGN.md` before any UI work and "follow its tokens and rules". It has not changed since 15 November, and it still specifies:
- the home story and the sticky stage (§11.2, §7.4);
- Static, Light and Full stages on six surfaces (§5.6);
- the hero portal entrance;
- a different motion curve from the agreed `cubic-bezier(0.16,1,0.3,1)`;
- the aperture as the signature (§5.5).

All of these were retired or replaced by owner-agreed decisions (D1–D16, OA-2, R-004, the identity "evolve" agreement).

A future session that follows the file as instructed will rebuild what this review removed. Proposal: one pass that rewrites `DESIGN.md` to the shipped system. That includes the ladder as the signature, coins on the Full tier only, the status spec, the ninth type token from final-report item 3, and the record-tab style once F3 is decided. Mark the superseded parts as history.

This needs the owner, because `DESIGN.md` is the owner-approved spec.

### P-2 · Owner decision (D4) · Don't repeat the four service links in the hero at ≥ 1024

At 1024 and 1440 the first screen shows Boosting, Shop, Accounts and News twice: in the header, then again in the hero row 360 px lower. Then they appear a third time as service rows one scroll down (`cap/home-1440.jpg`).

D4 ("yes, a quiet text row") was argued for phones, where the header collapses to Menu. There the row earns its place (`cap/home-390.jpg`).

Proposal: keep the row below 1024 only. This is the owner's D4, so it is their call.

### P-3 · Owner decision (asset 3) · Give the World register one real moment once licensed key art arrives

With the story and generated scenery gone, discovery pages are almost entirely Ledger-like:
- the home hero is type plus emblems;
- the hub's only picture is a 160 × 90 thumbnail.

That is honest and calm, but the "looking into the game" feeling the direction was named for (Portal) now lives only in the ladder.

When the owner supplies the licensed key art (asset 3), consider letting the hub header show it once in the single aperture style at its agreed size. I am not proposing anything bigger, and no generated art.

### P-4 · The interactive hero ladder has no payoff on the page

For MLBB the hero never prices (BT-05 decision C), so changing endpoints only relabels the ladder. That is by decision.

A truthful, data-backed line would make the interaction feel worth doing, for example "8 divisions · 2 rank families" counted from the catalog's own rank data. No time or price. This needs no backend.

---

**OBJECT:** F1 (P2, the "Selections changed" status on untouched package pages) and F2 (P3, jade status chips and the "New" badge, against the agreed status rule).
