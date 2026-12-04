# ui-ux-pro-max · Review round 32 · build 35 (partial)

28 November 2026. Build 35 on `uxpro.localhost`. Manifests match the brief: storefront `7659b739`, admin `d88608c4`, booster `918eec13`. Read-only; no GPU.

**Status: partial.** My usage limit ran out. Items 2–6 are checked; item 1 and Part 2 aren't analysed (see "Not finished").

## Part 1

| # | Verdict | What I saw |
|---|---|---|
| 1 · section headings | **Not run** | `focus/r32.mjs sections` is written but wasn't run. |
| 2 · wallet credit heading (my F-1) | **PASS** | `/account/wallet` at 1440 and 390: `h2.section-heading`, 18.4 px, line height 23.92, margins 8 / 8. These are the build-33 values. |
| 3 · one restore notice (my N-1) | **PASS** | After the real sign-in return with a saved draft, exactly one notice shows: "We restored your last choices. Re-enter private details and consent before submitting." The climb Epic V ★2 → Mythic ★0 is kept.<br>A fresh signed-in browser with nothing saved shows no restore notice at `/custom?step=review` or `/custom`, before or after a reload.<br>Reloading in the same browser right after the restore shows the notice again. |
| 4 · order-section returns (my N-3) | **PASS** | Signed in, `/login?returnTo=/orders/{id}/help`, `/messages`, `/progress` and `/payment` each return to that section. `/delivery` returns for shop and account orders (cdebd876, 54cdc1db, 2beb26da); a boost order, which has no delivery section, goes to its overview, the same as a direct visit.<br>`/orders/{id}/secret`, `…/../../admin`, external, `//`, `/admin` and `javascript:` all land on `/account`.<br>`/orders/{id}/overview` also lands on `/account`. That's harmless: the overview is `/orders/{id}`, which returns correctly. |
| 5 · `/admin/jobs?task=` (my F-2) | **PASS** | Three tasks, 5 cold loads each at 1440 and 1024: CLS 0 on all 30. |
| 6 · wallet activity | **PASS** (note N-1) | At 1440 and 768: one h1, "Wallet activity". Entries are `h2.section-heading` with `h3.subsection-heading` sources, the look is unchanged against a bare h3/h4, and axe `heading-order` and `landmark-unique` are clean. |

## Notes

- **N-1 · wallet activity eyebrow fallback.** Each fixture entry still shows a "Wallet activity" eyebrow. That's `activity.tsx:64`'s fallback `labels[entry.kind] ?? "Wallet activity"`: the fixture's generated kinds are unknown, so every entry falls back. Real entries show their kind label. A neutral fallback, or none, would avoid repeating the page title.

## Not finished

- **Item 1:** the axe sweep of every `?section=` tab and the promoted-heading look spot-check, via `focus/r32.mjs sections`.
- **Part 2:** the regression results. `p32`, `jade32`, `af2` and `d7` ran in the background into `review-round-32/runs-log/` and `focus/`, but I didn't analyse them.

**Verdict: provisional AGREE** on items 2–6. Treat it as **OBJECT, pending item 1 and Part 2** until those are checked.
