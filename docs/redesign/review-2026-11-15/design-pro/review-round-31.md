# design-pro · review round 31 · build 34

27 November 2026. Read-only review of build 34. No GPU and no timing. The manifests match the brief: 5301/5304 `manifest-47abc5c5`, 5302 `manifest-c9d8176f`, 5303 `manifest-46b94d92`, and the root CSS is unchanged.

**Probes:**
- `p31a`: discount badges.
- `p31b`/`p31c`: seller chip (not reachable in the fixture).
- `p31d`: D16, D17 and axe.
- `p31e`/`p31f`/`p31g`: D17 on more wallets.
- `p31h`: cold-load CLS.
- `p31i`/`p31j`: axe on the review record sections.
- `p31d7`: D7 again.
- `p30af2`, `p27c2`, `p27w` and `p28m`: AF2, the two moments and the jade sweep.
- `capture31` + `scan31`: 232 captures, diffed against build 33.

Logs and screenshots are in `r31/`.

## Part 1 · The fixes

| ID | Result | Evidence |
|---|---|---|
| Discount badge (§6.6) | **PASS.** Every percentage tag rendered in the fixture is champagne text on `--surface-3` (`rgb(26 48 39)`), 4 px radius (`--radius-xs`), 13 px (`--fs-micro`), with no border and no champagne fill: order rows ("10% off", `.ui-price-off`), admin accounts and admin shop ("40% off", `.ui-offer-tag`), at 390 and 1440. The storefront lists, package tiles and shop prices currently show struck prices rather than a percentage tag, so none rendered there. | `r31/badge.log` |
| Seller-discount chip | **PASS in source** (the fixture has no listing that opens the request panel). `seller-discount.css`: the pressed chip is `border-color: var(--action)`, `background: var(--surface-3)`, `color: var(--text)`. The champagne fill (`--offer-fill`, `--money-soft`) is gone. The focus ring uses `--accent`, which maps to the jade action token. **Note:** the chip keeps its pre-existing legacy 999 px pill and weight 700, which §5.1 and §2.2 don't allow; that's for the M13 legacy cleanup, not this build. | source |
| D15 | **PASS in source.** The customer return allow-list (`identity/portal.ts:27`) now accepts `/games/{slug}/boosting(/{id})`, so `/games/mobile-legends/boosting/custom?step=review` is a valid return. The admin and booster lists are unchanged, and the path checks (encoding, dot segments, control characters) stay ahead of the list. The "Sign in to continue" link (`orders/submit.tsx`) builds the return with `step=review`. Signing in itself can't run in the fixture. | source |
| D16 | **PASS.** At 320×450, 100% and 200%, the pay footer is `static` and scrolls with the dialog. The consent checkbox scrolls into view and is the element under its own centre (not covered). At 320×800/200% and 390×844, the footer is still `sticky` (D8 holds). | `r31/d15-d17-axe.log`, `r31/d16-*.png` |
| D17 | **PASS for customers.** At 768 and 1440, the header line reads "Customer wallet · {email} · Manage access" on all six wallets checked. It opens `/admin/customers?…&access={id}` with the access dialog open (200, at 768). The fixture has no booster wallet, so the booster form is unverified. | same, `p31g` |
| D2 misses | **PASS.** `/admin/jobs` and `/admin/content`: axe `heading-order` and `landmark-unique` are clean at 390 and 1440. | same |
| Five axe hits | **FAIL (P3), partial.** These are clean: `/account/wallet`, `/sell/{id}` (both records), `/admin/finance/wallet-activity`, and the overview section of `/reviews/{id}` and `/admin/reviews/{id}`. **But the other two sections of both review records still fail `heading-order`** (h1 → h3), on both reviews at 1440 and on admin history at 390:<br>• `?section=policy`: "Accepted publication policy" is an `<h3>` (`reviews/pages.tsx:831`);<br>• `?section=history`: "Review revision history" is an `<h3>` (`reviews/pages.tsx:360`).<br>**Fix:** make both `h2.section-heading`, as the overview section's headings already are. | `p31d`, `p31i`, `p31j` |

## Part 2 · Regression smoke

| Check | Result |
|---|---|
| Captures | 232: 228 × 200 and 4 × 404 (the intended page). 0 overflow, 0 jade text, 0 money outside champagne, 0 shadows, 0 uppercase. **Against build 33:** the only differences are admin shop at 390 and 768, 3–4 px taller, from the restyled discount tag. |
| Money | Unchanged and champagne, including the new tags. |
| Jade sweep | 0. |
| AF2 and moments | AF2 is unchanged at all eight views. Rank-up and payment behave as in rounds 27–30, motion on and reduced. |
| D7 | All 48 table views at 1280, 1366 and 1440 still pass. |
| Cold-load CLS | 0 in 3 of 3 loads at 390 and 1440 on `/orders`, `/account/wallet`, `/sell/{id}`, `/reviews/{id}`, the admin person wallet, `/admin/discounts` and `/admin/content`. |

**OBJECT: the "five axe hits" fix is partial (P3).** On both `/reviews/{id}` and `/admin/reviews/{id}`, the policy and history sections still put an h3 directly under the h1 (`reviews/pages.tsx:831` and `:360`). Everything else in build 34 passes. I'll agree once those two headings are `h2.section-heading`.
