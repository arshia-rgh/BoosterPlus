# Unslop · round 40 · build 43

**Build:** I checked the served manifests at the start, and all match the brief:
- Storefront and moments: `manifest-f48641f4` / `root-Bf1fyo_a`.
- Admin: `manifest-133662d7` / `root-D3nbonhS`.
- Booster: `manifest-c7d54f86` / `root-C7oQplLL`.

**Setup:** scripts `r40.mjs`, `r40b.mjs`, `r40c.mjs`, then `sweep40`, `ab40`, `jade40`, `done40`, `af2r40`, `d7r40`, `sec40` and `w40`, all in my scratchpad. Read-only, no GPU.

The smoke run lived through the network outage. I checked that every part finished; none needed rerunning.

## Part 1: re-checks

| # | Check | Verdict | Evidence |
|---|---|---|---|
| 1 | AL1, `#wanted-accounts` | **PASS** | I cold-loaded `/games/mobile-legends/accounts#wanted-accounts` 3 times at each of 1440, 1024 and 390. In all 9 loads:<br>• the section is in view below the sticky header and game bar (top 144 against 121 at 1440 and 1024; 136 against 113 at 390);<br>• focus is on the `SECTION` itself;<br>• there's exactly one scroll and CLS is 0.<br>In round 39 the same URL stayed at `scrollY` 0 with focus on body (`al1-cold-*.png`).<br>**Not exercised:** the hub has no `#wanted-accounts` link, so there was no real click to test from the hub. The admin "View on site" link 404s on the admin host here, as the brief says. |
| 2 | `#purchase-review` unchanged | **PASS** | Cold `/orders/{id}/progress#purchase-review` at 1440 and 390:<br>• boost `f188c5f3` stays on `/progress`; shop `54cdc1db` and account `2beb26da` redirect to `/delivery`;<br>• focus is on the H2 "Your purchase review", one scroll, CLS 0;<br>• positions match round 39: top 108 against a 65 px header at 1440, and 97 at 390.<br>(At 390 my probe also counted a full-height fixed nav as the header, so it printed "not in view". The H2's top of 97 px is the same as round 39, under the 57 px header.) |
| 3 | Route focus elsewhere | **PASS** (one case untested) | Client navigation from the hub to Accounts focuses the h1 "Mobile Legends accounts" at 1440 and 390.<br>A cold load with a missing fragment (`#does-not-exist`) leaves focus on body at `scrollY` 0, the same as any cold load without a fragment. A *client* navigation to a missing fragment, which is the h1-fallback case, has no reachable link in the fixture, so it's untested. |

**Items B is triaging:**
- **Custom boost "Your goal" region on phones:** at 390 and 360 the section renders and is visible (358 px and 328 px wide), with no sideways scroll (`goal-*.png`). I saw no failure.
- **Admin shop order "Action" select at 768:** I couldn't observe it. It belongs to staff delivery work, which needs a claimed or assigned delivery. None of the four fixture shop orders reached through `/admin/shop/orders` render a `select`, at 768 or at 1440. The fixture can't reproduce the mobile server-run failure, so the server run will have to settle it.

## Part 2: smoke

Compared with build 42 (round 39):
- **Sweep:** 528 of 528 loads. 0 status errors, 0 overflow, 0 broken images, 0 raw keys, 0 page errors, 0 line-start "·", 0 CLS above 0.01. Only the known "Continue" × 2. The only text changes are 6-character fixture dates on two orders.
- **Section sweep:** 164 of 164 views clean.
- **Weights:** only the browser-default `strong` and `th` compute above 600.
- **Money:** 1,689 amounts, all champagne. The flags are identical to round 39.
- **Jade:** 0 in 104 loads.
- **AF2, moments and D7 (39 of 39):** unchanged.

## Notes

- The `/progress` → `/delivery` redirect (30–50 ms) for shop and account review links is accepted, as the brief says.
- The recorded follow-ups from rounds 28–39 still stand.

**AGREE:** AL1 is fixed on build 43, `#purchase-review` and route focus hold, and nothing regressed.
