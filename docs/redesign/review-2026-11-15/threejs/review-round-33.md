# threejs · review round 33 · build 36 (and the round-32 open items)

28 November 2026. Reviewer: threejs (Claude session). Read-only. All runs are layout runs: Chromium with the GPU disabled, on `threejs.localhost`. No GPU was used.

**Manifests verified:**
- storefront and moments: `manifest-4518ceb7` / `root-Bf1fyo_a`;
- admin: `manifest-991eb904` / `root-F4j2xstW`;
- booster: `manifest-57a257bc` / `root-C7oQplLL`.

Every script checks the served manifest on each page. Evidence is in `threejs/screenshots/r33/`:
- `p33.mjs`: the response heading;
- `p32.mjs`: order returns;
- `d15probe.mjs` and `d15nav.mjs`: the restore notice and the return race;
- `deliv.mjs`;
- the full sweep, class scan, `p28`, `p29` (CLS) and `p30` (D7).

## Part 1 · Re-check (build 36)

| Item | Verdict | Measured |
| --- | --- | --- |
| "PLAYORA response" look | **PASS** | On `/orders/f188c5f3…/progress` and `/orders/54cdc1db…/delivery`, at 390 and 1440: `h2.section-heading`, 16 px / 600 / 20.8 px line height / −0.4 px letter spacing, `--text`, with 16 px margins. That's the same type as the record's h3 headings beside it (16 / 600 / 20.8). axe heading-order and landmark-unique are clean. |

## Round-32 open items, on build 36

| # | Item | Verdict | Measured |
| --- | --- | --- | --- |
| 2 | Promoted headings look unchanged | **PASS** | The `/account/wallet` sweep captures are byte-identical to build 33 at 768 and 1024. At 390 and 1440 they differ only in encoding: the 1440 pair is visually identical, with "USD 10.00 spending credit" at the same position and size. B's look probe reports 305 headings with 0 differences. |
| 3 | One restore notice | **PASS when the return lands** | Whenever the sign-in return reaches the custom page (draft "Epic V ★2 → Mythic ★0" restored), exactly **one** notice shows: "We restored your last choices. Re-enter private details and consent before submitting." After clearing session storage and reloading, **0** notices: nothing is claimed. See F1 for the runs that don't land. |
| 4 | Sign-in returns to order sections | **PASS** | As maya: `/orders/{id}/help`, `/messages`, `/progress` and `/payment` return to that section with its tab active, and `?section=help` returns to `/help`. `/delivery` returns to Delivery on an order that has a Delivery tab (`54cdc1db…`). On the boost order (`f188c5f3…`), which has no Delivery tab, it falls back to Overview, which is correct. Disallowed returns (`/orders/{id}/admin`, `/admin/orders`, `//evil.example/x`) land on `/account`. |

## F1 · The custom-boost sign-in return is lost intermittently (P2, blocking)

Reported to the coordinator as soon as it reproduced.

- **Repro** (1440, signed out, storefront):
  1. Open `/games/mobile-legends/boosting/custom`.
  2. Set current Epic, goal Mythic and current stars 2; choose a server and 24/72 h.
  3. Press "Review order", then "Sign in to continue". Its href is correct: `/login?returnTo=/games/mobile-legends/boosting/custom?step=review`.
  4. Sign in as maya@playora.test (fixture code).
- **Result:** in **about 9 of 23 runs** the buyer lands on `/account` instead of the custom page.
- **Evidence:** in every failing run, the main-frame navigation log shows `/login?returnTo=…` immediately replaced by **`/login?step=details`** before the email request, so `returnTo` is gone. Passing runs never contain that entry. Logs: `d15nav` runs, `nav.jsonl`.
- **Cause:** `catalog/public.tsx`. When the review dialog closes, `reviewRoute.set(false)` and `decline()` call `setQuery(params with step=details, { replace: true })`. When that close happens because "Sign in to continue" has already navigated, `useSearchParams` writes onto the *current* location, which is `/login`, and replaces its query.
- **Fix:** skip the step write once the configurator's route is no longer current (guard on the pathname, or don't write from the dialog's close-on-unmount); or close the dialog before the sign-in navigation.
- **Acceptance:** 20 of 20 returns land on the custom page with one restore notice. Items 3 and 4 still hold.

D15 passed in round 31 because the race didn't trigger in my two runs then.

## Part 2 · Regression smoke (also closes round 32's)

- **Full sweep:** 3,012 of 3,012 planned visits at four viewports and three motion modes, with 0 flags.
- **Money and jade:** class scan totals are identical to build 34 on all 17 app and width lanes. Money is champagne, jade-on-state is 0, and the §6.6 badge colour is as in round 31.
- **AF2 plates:** identical to round 28.
- **Layout shift** on the changed routes: 0 at 390. Only the known header/wallet-chip shift appears at 1440 (0.0003–0.0007).
- **D7:** all 51 table views at 1280–1440 pass.

## Verdict

**OBJECT: F1 (P2).** The custom-boost sign-in return loses `returnTo` in about 40% of runs, because a late `?step=details` write lands on `/login`. The response heading, items 2–4 and the regression smoke all pass.
