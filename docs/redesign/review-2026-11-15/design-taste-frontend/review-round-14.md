# design-taste-frontend · Review round 14, build 17: M1–M6 and regressions (23 November 2026)

**What I checked:** build 17 against `implementation/round-brief-14.md` and `round-13-fixes.md` (M1–M4, plus "Added for build 17": M5 and M6), with:
- `R13-B-notes.md`, `R14-B-notes.md` and `R14-B.md`;
- `backend-fields.md` (23 November);
- the "Don't fail" lists of briefs 8–13.

I didn't read the other reviewers' round-14 files.

**Servers:** all six answered (HTTP 200) on build 17 after the 04:27 Tehran restart: 5301, 5302, 5303 and 5304 on `taste.localhost`, and fixtures 8100 and 8101. I signed in fresh:
- storefront 5301 as Maya;
- admin 5302 as owner;
- booster 5303 as Kairo.

**Viewports:** 1440×900 at DPR 2, 1024×768, 768×1024 and 390×844. At 390 I used phone emulation (touch and mobile user agent). Focus moves used both mouse clicks and Enter. Reduced motion was checked both ways: the device setting, and the Preferences setting (`playora.motion = "reduce"`). None of M1–M6 involves 3D, so no GPU run was needed.

**Method:** headless Chromium DOM, computed-style, `document.activeElement` and PerformanceObserver measurements.

**Evidence:**
- scripts: `measurements/r14-*.mjs`;
- raw output: `r14/*.json`;
- screenshots: `r14/`.

## Part 1 · M1–M6

| # | Verdict | Evidence |
|---|---|---|
| **M1** admin route focus | **PASS** | See *M1 detail* below. |
| **M2** account listing and shop product CLS | **PASS** | Cold-load CLS is **0** at 1440, 1024, 768 and 390, two fresh loads each, on `/admin/accounts/5eed3820…?section=details` and `/admin/shop/5eed7dc7…`. `/admin/catalog` also reads 0 (`r14/cls.json`). |
| **M3** review title | **PASS** | Admin and customer review records read **"Review 730280b5"** at 1440 and 390. The document title is "Review 730280b5 — PLAYORA" on both, and the full ID `730280b5-4e7a-4000-8000-000000000001` stays in the meta line. Route focus lands on that h1. Cold-load CLS is 0. |
| **M4** quote and offer amounts champagne | **PASS** | The quoted order `…0002` shows "USD 62.50" in `rgb(232, 201, 138)` on the customer Overview and on the admin Quote section, at 1440 and 390. The value is unchanged. Seller offer amounts (`.seller-offer > .package-price`) are champagne on the admin and seller submission records of `6008cc5b` and `e6aeee9b`, ten offers in all. They sit inside closed disclosures, so I read the computed style. |
| **M5** package names | **PASS** | See *M5 detail* below. |
| **M6** alerts customer name | **PASS** | The table at 1440 and the cards at 390 show the name first, then the 8-character reference with its tooltip and copy: "Nadia Petrova `5eed819a`", "Tom Becker `5eedb77d`". Unnamed rows show the reference alone (`5eedac7d`, `5eed438f`). No sideways scroll at 390. Cold-load CLS is 0. See note 2 for a line break. |

### M1 detail

I opened every record type from its own list, by click and by Enter, at 1440 and at 390. In all 40 opens, `document.activeElement` was the record's visible h1 (`r14/focus.json`). The record types were:
- order;
- account listing;
- shop product;
- news article;
- submission;
- review;
- discount;
- seller discount request (`/admin/discounts?tab=requests`);
- support conversation.

**List-to-list moves:**
- **At 1440, from the sidebar:** Orders → Calendar, Calendar → Messages and Messages → Orders. Each lands on the new h1.
- **At 390, through the menu sheet:** Orders → Calendar and → Messages. Each lands on the h1.
- **Under reduced motion** (device and Preferences, 1440 and 390): order, review and support again land on the h1, with no running animations.

**Unchanged elsewhere:**
- the storefront order and review records, and the booster assignment, still land on their h1.

**The signed-out boundary:**
- **A booster session on the admin app:** it goes straight to `/admin/login` with no rail.
- **A session expired in the middle of a visit, then a sidebar move:**
  - for one frame, the held chrome shows with no page data (rail on, data off), which is B's documented pending state;
  - it then clears to `/admin/login`, with no rail and no staff name.

  No page data ever rendered under stale chrome.
- **The sign-out button:** see note 1. Its odd behaviour is a fixture artefact, not M1.

### M5 detail

**Package order `208636ff`** shows "Mythic to Honor · 25-star climb · account play" on all five surfaces:
- booster Today ("Assigned orders"; also "Epic to Legend · 25-star climb · account play" for `3cd72184` under "Needs you");
- the booster assignment record;
- booster earnings;
- admin booster earnings;
- the admin order record's **Service** row.

**Custom orders** still say "Custom rank boost": `a211eed5` and `60860a64` on Today, the `a211eed5` assignment, and the admin Service row for `a211eed5`.

Screenshot: `r14/m55303_booster-1440.png`.

## Part 2 · Regressions and new findings

What I checked:
- **CLS:** cold loads at four widths on 16 touched surfaces:
  - the admin and customer review records;
  - the customer and admin quoted order;
  - the admin and seller submission records;
  - admin alerts;
  - booster Today, the assignment record and earnings;
  - admin booster earnings;
  - the admin order record and the orders list;
  - the account listing, shop product and catalog editors.

  Every cell is ≤ 0.0008, and none scrolls sideways.
- **The discount strip** on the account listing ("40% off · Season 38 launch · Everything · until 24 Nov. · Manage discount") is in place and steady.
- **The phone lock** holds on the account listing, shop product and submission records: notice card, no controls.

### FAILs

| # | Prio | Where | What |
|---|---|---|---|
| Q1 | **P2 (blocks)** | Admin order record sections at 390 (and up to 767) | Live staff decisions and editors on phones, with no notice card. |
| Q2 | P3 | Admin order "Request & decisions" at ≥ 768; admin account listing editor | Destructive actions styled as jade primaries. |

**Q1 · The admin phone lock misses the order record's decision sections.**

- **Repro:** owner on 5302 at 390×844. I swept every section of 11 orders across all kinds and states (`r14/lock-sweep.json`). The live controls are:

  | Section | Orders | What is live |
  |---|---|---|
  | Quote | `7d8c169a`, `869e825c` | The whole "Issue final quote" / "Issue a replacement quote" form: pre-discount price, currency, delivery hours, expiry, agreed scope, explanation, "Add quote line" and "Preview quote" (`r14/quote-lock-7d8c169a-390.png`). |
  | Request & decisions | `7d8c169a`, `869e825c`, `76234dd1` | A customer-visible explanation textarea, then "Request clarification" and "Reject request" (both jade), and "Cancel this unpaid order" (`r14/lock-7d8c169a-request-390.png`). |
  | Fulfillment | `208636ff`, `a211eed5`, `3cd72184`, `cdebd876` | "Save progress" (progress %, booster, customer update and message fields), "Resume work", and "Mark order failed". The last opens the failure dialog with a customer reason, a staff note and a wallet-refund control (`r14/lock-cdebd876-fulfillment-click-390.png`). |

  At 767 the quote form is equally live; at 768 the editors are meant to show.
- **Why it fails:** R-088 is "no half lock": below 768 the admin is for reading, with no editor or decision. This was the rule behind H1 and J2. Here a staff member on a phone can:
  - issue a customer-facing price;
  - reject a request;
  - cancel an unpaid order;
  - mark a paid order failed with a refund.

  These are the irreversible, money-touching actions the lock exists for.
- **Why nobody saw it:** `check-admin-phone-lock.mjs` opens only the **first** record linked from each list, then visits that record's sections. For orders, that is `fa29eecc`, an account order awaiting payment, whose sections hold none of these forms. My own round-11 and round-12 sweeps had the same blind spot. My round-12 J2 note said that "Prepare quote" leads to "the record's Quote section, which renders no decision control at 390"; that was inferred from the `fa29eecc` sections, not tested on `7d8c169a`. I correct it here.
- **Is it a regression?** No. `orders/quote-editor.tsx` is unchanged and has no `data-edit-entry`. This is an old gap in H1/J2, not caused by M1–M6.
- **Fix:**
  - Mark the quote editor, the request decisions, the fulfillment progress form, Resume work and Mark order failed as `data-edit-entry`.
  - Below 768, show the notice card with a read-only summary: current quote amount and expiry, request state and reason, progress % and booster, failure state.
  - Extend `check-admin-phone-lock.mjs` to open at least one record per order kind and state, not just the first list row.
  - Add the verbs Issue, Preview, Cancel, Mark, Resume and "Save progress" to the check.
- **Acceptance:**
  - at 390, every section of `7d8c169a`, `869e825c`, `76234dd1`, `208636ff`, `a211eed5`, `3cd72184` and `cdebd876` shows no editable field and no decision button;
  - the extended check fails on build 17 and passes after the fix;
  - ≥ 768 is unchanged.

**Q2 · Destructive actions as jade primaries.**
- **Where:**
  - On the admin order "Request & decisions" section (`7d8c169a`, 1440), **Reject request** is jade-filled, the same as "Request clarification" (`r14/request-actions-1440.png`).
  - The account listing editor (`5eed3820`) has jade **Remove skin group 1**, **Remove skin group 2** and **Remove characteristic 1** (`r14/crop-strip-accounts-1440.png`).
- **Why it matters:** L8 and J7 settled the rule: one primary per view, and destructive actions secondary with danger text, behind a confirm.
- **Fix:**
  - Make "Reject request" a secondary with danger text, behind the same confirm as L8's submission Reject; "Request clarification" can stay the primary.
  - Make the Remove buttons quiet or secondary-danger.
- **Status:** older than this build; it doesn't block on its own.

### Notes (not failures)

1. **Sign-out is a fixture artefact.** On all three apps, Sign out POSTs `/auth/portals/:portal/logout` and the fixture answers **200 with a session body**. The contract (`schema.d.ts`, `logout`) says **204, no content**, and `command()` parses the body as `null`. So the client shows "The service is unavailable. Please try again." (admin, booster) or stays put (storefront), although the session has ended: a reload lands on sign-in. Against the real backend this should be fine. The fixture's logout should return 204 so the sign-out boundary can be judged in a browser. I couldn't judge the real sign-out flow here.
2. **Alerts card date splits across lines at 390.** With the name now in the line, "· Last sent 8 Nov, 19:33" wraps between "8" and "Nov" (`r14/crop-m6-alerts-390.png`). A no-break space inside the date (or `white-space: nowrap` on the date span) keeps "8 Nov, 19:33" whole, as K1 did for "·".
3. **The legacy seller-offer amount format.** Fixture offers without commission render "1299 USD · bsc" (amount, currency, network) rather than the product's "USD 12.99" form. That is the legacy non-wallet branch of `resale/offers.tsx`, reached because the generated fixture offers carry `network: "bsc"`. Wallet offers use `money()`. It's colour-correct (M4); the format only matters if legacy offers can still appear in production.
4. **Percent badges are still champagne** ("40% off" on the account listing's discount strip). This is my round-11 note 3, unchanged: a percentage isn't an amount.
5. **The held admin chrome while a read is pending** (B's note) is judged acceptable. It shows only the last authorized session's chrome, for one frame here, never page data, and it clears on a signed-out answer.

## Verdict

M1–M6 all pass:
- **M1:** admin route focus lands on the record's h1 for all nine record types, by click and Enter, at both widths, through the sidebar and the menu sheet, and under both reduced-motion settings;
- **M2:** the editors don't shift;
- **M3:** review titles are short;
- **M4:** quote and offer amounts are champagne;
- **M5:** packages are named everywhere;
- **M6:** alerts name the customer.

No fix regressed a touched surface. But checking the admin phone lock on the order record turned up Q1: on phones, staff can still issue quotes, reject requests, cancel orders and mark paid orders failed with a refund. That is the H1/J2 rule, and these are the highest-stakes actions in the admin. It predates this build, and every earlier phone-lock check, mine included, missed it because only the first order was opened.

**OBJECT**: Q1 (P2). The admin phone lock is missing from the order record's quote, request and fulfillment sections, so price, reject, cancel and fail-with-refund decisions are live below 768.
