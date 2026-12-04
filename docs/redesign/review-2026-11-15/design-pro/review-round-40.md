# design-pro · review round 40 · build 43

28 November 2026. Read-only review of build 43. No GPU and no timing. The manifests match the brief: 5301/5304 `manifest-f48641f4`, 5302 `manifest-133662d7`, 5303 `manifest-c7d54f86`, with all three root stylesheets unchanged.

**Probes:**
- `p40b`: the wanted-accounts arrival (`r40/wanted.log`).
- `p40c`/`p40d`/`p40e`: the purchase-review landing, the fragment fallback and the triage spots (`r40/items.log`).
- `p40f`: the Action select.
- `p40g`: re-measuring the payment page.
- `p40a`: section sweep, 350 views.
- `capture40` + `scan40`: 232 captures.
- `p33af2`, `p27c2`, `p27w`, `p33d7` and `p28m`: AF2, the two moments, D7 and the jade sweep.

## Part 1 · Re-checks

| # | Result | Evidence |
|---|---|---|
| 1 · AL1, `#wanted-accounts` (my round-39 P3) | **PASS.** Cold loads of `/games/mobile-legends/accounts#wanted-accounts`, anonymous and signed in, 4 per width:<br>• at 1440 and 1024 the section lands at y 144, its heading at 229–266, clear of the 64 px header and 56 px game bar;<br>• at 390, y 136 and heading 221–248;<br>• focus is on `section#wanted-accounts`, with exactly one scroll;<br>• CLS 0 to 0.0006.<br>The hub has no link to the section. Arriving by a real click on the accounts page's own "#wanted-accounts" link lands in the same place, with focus on the section, at all three widths. In this setup the admin "View on site" link 404s on the admin host (no portal origin), as the brief says. | `r40/wanted.log`, `r40/wanted-cold-*.png` |
| 2 · `#purchase-review` unchanged | **PASS.** All four reviews, by click and as bookmarks, at 1440 and 390: boosts end on `/progress` and shop and account orders on `/delivery`, with the panel in view. Cold loads with the hash scroll **once** and focus "Your purchase review". | `r40/items.log` |
| 3 · Route focus elsewhere | **PASS.** Client navigations hub → Shop and hub → Accounts focus the page h1. A client navigation to `/games/mobile-legends/accounts#does-not-exist` falls back to the h1 ("Mobile Legends accounts"). A cold full load with a missing fragment leaves focus on body, the same as any cold load without a fragment. **Note:** a navigation by `popstate` (back/forward) to `…/accounts#wanted-accounts` focuses the h1 and doesn't scroll. That's consistent with restoring the history position rather than jumping to the fragment; real clicks and cold loads land on the section. | `p40e` |

## Part 2 · Smoke

| Check | Result |
|---|---|
| Section sweep | axe `heading-order`, `page-has-heading-one` and `landmark-unique`: **0 violations** on 350 views. Weights: only `<strong>` at the default `bolder`. |
| Captures | 232: 228 × 200 and 4 × 404 (the intended page). 0 overflow, 0 jade text, 0 money outside champagne, 0 shadows, 0 uppercase. **Against build 42:** one difference, the customer payment record `c-order-pay` at 768, which measured 2,547 against 2,472. **I couldn't reproduce it:** re-measured three times each at 768, 1024 and 390, it's 2,472, 2,180 and 2,234, identical to build 42, with the same section heights. Treat it as a one-off capture difference. |
| Jade, AF2, moments, D7 | Jade 0; 8/8 plates; rank-up and payment the same with motion on and reduced; 48/48 table views. |

**The two triage spots:**
- **Custom boost "Your goal" on phones:** present and visible at 320, 390 and 430. `section.game-panel` is named "Your goal", next to the Play mode, Where and when, and Price estimate regions. There's no sideways scroll. I see no fault.
- **Admin shop order "Action" select at 768:** not reachable in this fixture. None of the five shop deliveries in `/admin/shop/orders` is in an actionable state, so no record shows the combobox at 1440 either. In source, the phone lock is CSS-only (`shop/delivery.tsx:174–178`, `data-phone-only` on the `PhoneEditNote`), so the e2e test's 390 → 768 resize should reveal the select without a re-render. If the server run still fails, look first at timing after `setViewportSize`.

**AGREE:** AL1 lands `#wanted-accounts` in view with focus on the section, cold and by click, at three widths with CLS ≤ 0.0006. `#purchase-review` and route focus are unchanged, and nothing else moved against build 42.
