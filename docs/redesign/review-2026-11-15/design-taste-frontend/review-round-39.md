# Design Taste · round 39 · build 42

**AGREE on the rest of build 42.** My wanted-accounts hash finding is recorded below. The coordinator ruled it blocking as part of AL1 and fixed it for build 43, so it's judged there, not here. Everything else passes, and the smoke matches round 38.

## Run identity

- **Servers:** the served manifests match the brief.
  - storefront 5301 and moments 5304: `manifest-ae415a39`;
  - admin 5302: `manifest-c2e69890`;
  - booster 5303: `manifest-3e2255e5`.
- **Browser:** headless Chromium 153 with `--disable-gpu`. GET-only except review sign-in. No GPU was used.
- **Evidence:**
  - drivers: [r39.mjs](measurements/r39.mjs), [r39-probe.mjs](measurements/r39-probe.mjs) and the `r39-*.mjs` smoke copies;
  - outputs: `r39/` (`checks.jsonl`, `cls-hash.log`, `sweep.log`, `af2.log`, `smoke.log`, `tables.log`, `weights.log`, `items.jsonl`, `cls2.jsonl`).

## Part 1 · Re-checks

| # | Verdict | Observation |
| --- | --- | --- |
| 1 · section by order kind | **PASS** | Details below. |
| 2 · no jump on landing | **PASS** | Cold loads of `/orders/{id}/{progress\|delivery}#purchase-review` for f188c5f3, 54cdc1db and 2beb26da, 10 each at 390, 1024 and 1440: CLS 0 on 90 of 90. |
| 3 · focus | **PASS** | After every link click and every bookmark load, `document.activeElement` is the "Your purchase review" h2, not the order h1. |
| 4 · route focus elsewhere | **PASS for client navigation; FAIL for the wanted-accounts link (AL1, fixed in build 43)** | Details below. |

**Section by order kind (item 1):** all four of Maya's reviews, at 390 and 1440.
- **Landing:** boosts f188c5f3 and 60860a64 land on `/progress#purchase-review`; shop 54cdc1db and account 2beb26da land on `/delivery#purchase-review`. The right tab is current, and the panel is in view, 40 px below the sticky header (97 vs 57 at 390, 108 vs 65 at 1440). The old `?section=progress#purchase-review` bookmarks end in the same place for all four.
- **No Overview flash:** a per-frame probe of the order section nav (`r39-probe.mjs`) never shows a wrong tab. The nav is empty while the record loads, then shows the right section (about 180–225 ms). My first "Overview" reading was the review page's own "Review sections" tab before the route change; that was a driver artefact.
- **Note:** for shop and account orders, the link itself still points to `/progress#purchase-review` and is redirected to `/delivery` about 30–50 ms later. Nothing wrong is painted, but the link's href (and what assistive tech announces as the destination) names the wrong section. If it's cheap, point those two kinds straight at `/delivery`.

**Route focus elsewhere (item 4):**
- **Client navigation:** Orders, Wallet and Messages from the customer navigation at 390 and 1440 each focus the page h1.
- **Wanted-accounts link (AL1, blocking, fixed in build 43):** the admin "View on site ↗" on `/admin/wanted-accounts` opens `/games/mobile-legends/accounts#wanted-accounts` in a new tab. On that fresh load the page never scrolls to the section and focus stays on BODY.
  - **Measured:** scrollY 0 for 4 s, with the section at top 1635 px in a 900 px viewport, signed in and out.
  - **Checked:** `location.hash` is right, the section has `tabindex="-1"`, and a manual `scrollIntoView()` works.
  - **Cause:** the effect in `resale/wanted.tsx:95–107` never calls `scrollIntoView` on a fresh document.

## Part 2 · Smoke

- **Section sweep:** 0 violations in 232 views.
- **The 128-route money and jade sweep** is identical line for line to round 38: jadeNo 0, champNo 76 (the §6.6 badges), overflow 0.
- **Weights:** nothing authored computes above 600 (only `strong` at 700, from the browser's `bolder`).
- **AF2:** 8 of 8.
- **Six storefront pages:** 24 of 24.
- **D7 tables:** 24 of 24 from 1280.
- **Moments:** the coin passes at all four widths, and the block shows only on f188c5f3.
- **Cold loads:** 400 of 400 complete. Maximum CLS 0.0088, the known support-thread button shift that varies between 0.0013 and 0.0088 from run to run. 0 overflow, errors or 5xx.

**AGREE** on build 42 apart from AL1, which the coordinator has ruled blocking and fixed for build 43. Note: the shop and account link href still names Progress.
