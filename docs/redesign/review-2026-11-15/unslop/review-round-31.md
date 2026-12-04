# Unslop · round 31 · build 34

**Build:** I checked the served manifests at the start, and all match the brief:
- Storefront and moments: `manifest-47abc5c5` / `root-Bf1fyo_a`.
- Admin: `manifest-c9d8176f` / `root-F4j2xstW`.
- Booster: `manifest-46b94d92` / `root-C7oQplLL`.

**Setup:**
- Host `unslop.localhost`. Screenshots are in `screenshots/r31/`.
- Scripts are in my scratchpad:
  - `r31`, `r31b`, `r31c`: badges, chip, D17, axe, D16;
  - `d15*`: sign-in return;
  - `sweep31`, `ab31`, `jade31`, `done31`, `af2r31`, `d7r31`: regression.
- axe ran with CSP bypassed in my own browser only. No GPU. Nothing was written to the fixtures.

## Part 1: the fixes

| ID | Verdict | Evidence |
|---|---|---|
| D15 sign-in return | **PASS** (fixture-limited) | From the custom boost's purchase review (Epic → Mythic, stars, "Where you play", hours), "Sign in to continue" links to `/login?returnTo=%2Fgames%2Fmobile-legends%2Fboosting%2Fcustom%3Fstep%3Dreview`. Pressing it saves `playora.configuration` to sessionStorage.<br>**After sign-in**, the return restores the draft: ladder Epic → Mythic, current stars 2.<br>**Other returns** all land on `/account`: `/admin`, `/booster`, `https://evil.example/x` and `//evil.example/x`.<br>**Fixture limits:**<br>• The fixture's `/login` bounces straight back, so I signed in through the review endpoint, then followed the return.<br>• The form then replaces `?step=review` with the bare custom URL and shows the Goal step. That matches the repository spec's "returns to the form, not the review", though the final URL has no `?step=review`. |
| D16 short phones | **PASS** | **320×450:** the pay footer is `static` (it scrolls with the dialog). At both 100% and 200%, the consent checkbox scrolls into view, is the element under its own point (not covered), and can be checked.<br>**320×800:** the footer is `sticky` at both 100% and 200%, so D8 holds. |
| D17 wallet header | **PASS** | At 768, both wallet records read "Customer wallet · {email} · Manage access". The link opens `/admin/customers?search=…&access={id}` with the "Access" dialog, with no page scroll (`d17-access-*-768.png`).<br>The fixture's boosters list links to the same two people, so I have no separate booster wallet to check. |
| D2 misses | **PASS** | axe heading-order, landmark-unique and page-has-heading-one are clean at 1440 and 768 on:<br>• `/admin/jobs?task=…` (h1 Jobs → h2 task) and its Attempts view;<br>• `/admin/content`. |
| Five axe hits | **PASS** | Same three rules, clean on:<br>• `/account/wallet` (1440, 390);<br>• `/reviews/{id}` (1440, 390);<br>• `/admin/reviews/{id}` (1440, 768);<br>• `/sell/{id}` overview (1440, 390);<br>• `/admin/finance/wallet-activity` (1440, 768).<br>The `/sell` discount card can't render in the fixture; see the chip row. |
| Discount badge §6.6 | **PASS** | Every `.badge[data-kind="discount"]` the fixture renders matches at 1440 and 390: `--money` text (`rgb(232,201,138)`) on `--surface-3` (`rgb(26,48,39)`), 4 px radius, 13 px, no champagne fill. That covers:<br>• `ui-price-off` "10% off" on the customer order row;<br>• `ui-offer-tag` "40% off" on admin accounts and admin shop.<br>The fixture has no discounted public listing, package tile or shop price, so those weren't rendered. |
| Seller-discount chip | **PASS on source** (not rendered) | The fixture has no listed consignment sale, so the price card returns `null` on all seven `/sell` records. `seller-discount.css` sets `[aria-pressed="true"]` to `--action` border on `--surface-3` with `--text` and weight 700, with no champagne. That matches the brief. |

## Part 2: regression

- **Sweep** (`sweep31`): all four apps at four widths, against round 30.
  - 0 status errors, 0 overflow, 0 broken images, 0 raw keys, 0 page errors, 0 line-start "·", 0 CLS above 0.01.
  - Only the known "Continue" × 2.
  - **Text changes:** only the two admin wallet pages, +16 characters each ("· Manage access", D17).
  - The h1s are unchanged.
- **Money** (`ab31`): 1,689 amounts over 232 loads, all champagne, the same count as round 30.
  - The 8 new flags are the discount badges, now `--money` text on a non-amount ("10% off", "40% off"). That is the §6.6 spec, so it isn't a finding (see note 1).
  - All other flags are identical to round 30.
- **Jade:** 0 in 104 loads.
- **AF2 plates:** unchanged at four widths on home and the hub, with 0 CLS from the grid.
- **Moments:** the completed order plays and flags once; the in-progress order shows no moment and writes no flag.
- **D7:** all 13 tables at 1280, 1366 and 1440 still fit their region, keep a sticky header and have no mid-word breaks (39 of 39).

## Notes (non-blocking)

1. **A note for DESIGN.md's record:**
   - §6.6 now puts a discount percentage in champagne text.
   - The seller chip's own CSS comment says "a percentage is not money, so the figure stays body text".
   - Both follow their specs, but the two percentage rules read differently. If the owner reviews the money rule, they may want one sentence saying a discount badge is the one place a percentage takes `--money`.
2. **D15 return URL:** the return lands on the custom form without `?step=review`, at the Goal step with the draft intact. This matches the repository spec's intent, but not the brief's literal URL.
3. The recorded follow-ups from rounds 28–30 still stand.

**AGREE:** build 34's fixes are correct where the fixture can render them, and nothing regressed.
