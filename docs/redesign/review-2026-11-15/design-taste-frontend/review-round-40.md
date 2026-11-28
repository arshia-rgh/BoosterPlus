# Design Taste · round 40 · build 43

**AGREE.** AL1 is fixed. The `#wanted-accounts` arrival lands in view with focus on the section at every width, signed in or out. `#purchase-review` and route focus are unchanged, and the smoke matches round 39.

## Run identity

- **Servers:** the served manifests match the brief.
  - storefront 5301 and moments 5304: `manifest-f48641f4`;
  - admin 5302: `manifest-133662d7`;
  - booster 5303: `manifest-c7d54f86`.
- **Browser:** headless Chromium 153 with `--disable-gpu`. GET-only except review sign-in. No GPU was used.
- **Evidence:**
  - drivers: [r40.mjs](measurements/r40.mjs), [r40-action.mjs](measurements/r40-action.mjs) and the `r40-*.mjs` smoke copies;
  - outputs: `r40/part1.jsonl` (37 passing checks, rerun after a network drop interrupted the session), `action.jsonl` and the smoke logs.

## Part 1 · Re-checks

| # | Verdict | Observation |
| --- | --- | --- |
| 1 · AL1, `#wanted-accounts` | **PASS** | Details below. |
| 2 · `#purchase-review` | **PASS, unchanged** | All four of Maya's review links, and the four old `?section=progress` bookmarks, at 390 and 1440. Boosts f188c5f3 and 60860a64 land on `/progress#purchase-review`; shop 54cdc1db and account 2beb26da on `/delivery#purchase-review`. The h2 is 40 px below the header (97/57 and 108/65), focus is on "Your purchase review", CLS is 0, and there is exactly one scroll each time. |
| 3 · route focus | **PASS** | Orders, Wallet and Messages from the customer navigation focus the page h1 at 390 and 1440. A client navigation to `/orders#no-such-target`, whose target never appears, falls back to the h1 "Orders". |

**AL1, `#wanted-accounts` (item 1):**
- **Cold loads:** I opened `/games/mobile-legends/accounts#wanted-accounts` directly, 4 cold loads at each width (1440, 1024 and 390), signed out and signed in as Maya.
  - Every load ends with the section in view, below the sticky header: top 144 px vs 65 px at 1440 and 1024, and 136 px vs 57 px at 390.
  - Focus is on the section.
  - Exactly one scroll; maximum CLS 0.0006.
  - Captures: `r40/al1-*.png`.
- **Real click:** the hub has no link to the section. The accounts page's in-page "#wanted-accounts" link lands the same way at 1440 and 390, with focus on the section and CLS 0 (a smooth scroll).
- **Admin link:** "View on site ↗" wasn't used. It 404s on the admin host here, as the brief notes.

## Triage items

- **Custom boost "Your goal" on phones:** at 360, 390 and 412 (Pixel 7 emulation), the region is found and visible, 322 px tall. Both rows ("From Choose your current rank", "To Choose your goal rank") show, with no sideways scroll (`r40/your-goal-390.png`). I can't reproduce the server-run failure on the fixture.
- **Admin shop order "Action" select at 768:** not reachable on the review data.
  - All five fixture shop orders are supplier deliveries, which show the supplier-resolution panel instead. `/admin/shop/orders?queue=ready` is empty, and no `select` appears on those records at 768, 1024 or 1440.
  - At 390 the record shows no action, as R-088 intends.
  - The manual-delivery "Action" select needs a ready manual order, which the server run had and this fixture doesn't.

## Part 2 · Smoke

- **Section sweep:** 0 violations in 232 views.
- **The 128-route money and jade sweep** is identical line for line to round 39: jadeNo 0, champNo 76 (the §6.6 badges), overflow 0.
- **Weights:** nothing authored computes above 600 (only `strong` at 700, from the browser's `bolder`).
- **AF2:** 8 of 8.
- **Six storefront pages:** 24 of 24.
- **D7 tables:** 24 of 24 from 1280.
- **Cold loads:** 400 loads; maximum CLS 0.0088, the known support-thread button shift that varies between 0.0013 and 0.0088 from run to run. 0 overflow, errors or 5xx.
- **Moments:** the coin passes at all four widths, and the block shows only on f188c5f3.

**AGREE:** the redesign is done, apart from the recorded follow-ups. The admin "Action" select at 768 couldn't be reached on the review data.
