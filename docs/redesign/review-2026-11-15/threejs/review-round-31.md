# threejs · review round 31 · build 34

27 November 2026. Reviewer: threejs (Claude session). Read-only. All runs are layout runs: Chromium with the GPU disabled, on `threejs.localhost`. No GPU was used.

**Manifests verified:**
- storefront and moments: `manifest-47abc5c5` / `root-Bf1fyo_a`;
- admin: `manifest-c9d8176f` / `root-F4j2xstW`;
- booster: `manifest-46b94d92` / `root-C7oQplLL`.

Every script checks the served manifest on each page. Evidence is in `threejs/screenshots/r31/`:
- `p31.mjs`: D16, D17, the badge and the chip;
- `d15probe.mjs` and `p31b.mjs`: D15;
- `jobs.mjs`: the jobs task detail;
- the full sweep, class scan, `p28`, `p29` (CLS and axe) and `p30` (D7).

## Part 1 · The fixes

| ID | Verdict | Measured |
| --- | --- | --- |
| **D15** | **PASS** | I signed in signed-out at 1440 and built a full custom climb: Epic V ★2 → Mythic ★0, server and completion hours, then "Review order". "Sign in to continue" links to `/login?returnTo=/games/mobile-legends/boosting/custom?step=review`. After a real email sign-in (fixture code), the browser lands on `/games/mobile-legends/boosting/custom` with the draft intact ("From Epic V ★2 / To Mythic ★0") and the notice "We restored your last choices. Re-enter private details and consent before submitting." It reopens at step 1, not the review dialog, because private details and consent are deliberately not saved. **Restricted returns:** `returnTo=/admin` and `//evil.example/x` both land on `/account`; `/games/mobile-legends/boosting` is honoured. |
| **D16** | **PASS** | Purchase review on the Legend → Mythic package. At 320×450 (100% and 200% text) the pay footer is `static` (123 / 260 px) and scrolls with the dialog. The consent checkbox scrolls fully into view, the element at its centre is the checkbox or its label, it isn't covered, and it checks. At 320×800/200% the footer is `sticky` (260 px), so D8 holds; at 390×844 it's sticky (69 px). At 1024×600 it's static and the whole dialog scrolls, as before. |
| **D17** | **PASS** | At 768 and 1440 the header reads "Customer wallet · camila.duarte@example.test · **Manage access**". The link goes to `/admin/customers?search=…&access=c0ffee00…` and opens the "Access" record. |
| **D2 misses** | **PASS** | `/admin/jobs` task detail (opened from the list at 768 and 1440) shows h1 Jobs → `h2.section-heading`, and axe heading-order, landmark-unique and empty-heading are clean. `/admin/content` is clean in the all-route axe run. The fixture task showed no attempt headings, so the attempts h3 wasn't exercised. |
| **Five axe hits** | **PASS** | All five pages are now clean in the all-route run (329 pages; storefront and customer at 1440 and 390, admin and booster at 1440), with **0 violations** across heading-order, document-title, landmark-unique, page-has-heading-one and empty-heading. |
| **Discount badge (§6.6)** | **PASS** | Every `.badge[data-kind=discount]` found renders `rgb(232, 201, 138)` text (`--money`) on `rgb(26, 48, 39)` (`--surface-3`), with a 4 px radius (`--radius-xs`) and 13 px text (`--fs-micro`). That covers customer `/orders` "10% off", admin `/admin/accounts` "40% off", and the admin shop and discount records in the class scan. No element anywhere has a champagne background fill. The fixture's storefront cards, package tiles and shop prices show no discount badge, so those placements weren't exercised. |
| **Seller-discount chip** | **PASS (source)** | No fixture sale offers "Request a discount": the one with a discount card has a pending request. So the chips couldn't be rendered. Source (`submissions/seller-discount.css`): pressed is `border-color: var(--action)`, `background: var(--surface-3)`, `color: var(--text)`, with no champagne. That matches the brief. |

## Part 2 · Regression smoke

- **Full sweep:** 3,012 of 3,012 planned visits at four viewports and three motion modes, with 0 flags.
- **Money and jade:**
  - Money totals are unchanged, and jade is identical on every lane: jade-on-state finds 0.
  - The class scan's "champagne on non-money" count rose (admin 12 → 16–18 per width, customer 0 → 1). Every new hit is a §6.6 discount badge ("40% off", "10% off", and "15" / "% off" on the discount record). The badges were champagne fills before, which my scan didn't count. Now they're `--money` text, exactly as the brief specifies, so this is the intended change.
  - Booster, storefront and moments are identical to build 33.
- **AF2 plates:** identical to round 28 at all four widths.
- **Layout shift** on the changed routes (3 cold loads each at 390 and 1440): 0 at 390. The only non-zero values are the known header/wallet-chip shift at 1440 (0.0003–0.0007).
- **D7:** all 51 table views at 1280–1440 still pass, with no page scroll, spill, mid-word break or visible "Buyer pays" prefix.

## Notes, not FAILs

1. **The header after a real sign-in as a brand-new customer.** After D15's sign-in with a new email, the session is valid (`/api/v1/auth/session` returns the customer), but the storefront header still shows "Sign in" on `/` and the hub, even after a reload. The same real sign-in as the fixture's maya shows her wallet chip ("USD 65.61"), so it's specific to the fixture's dynamically created customers. It probably comes from the fixture: their wallet or profile reads aren't seeded. I haven't traced it. If the product header ever falls back to "Sign in" when a signed-in customer's wallet read fails, that would be worth a look. Not counted.
2. **D15's landing URL drops `?step=review`.** It reopens step 1 with the restore notice, which fits "private details and consent are never saved". I'm treating it as the intended behaviour, not a defect.
3. **Not exercised by the fixture:** the attempts subsection heading, the seller-discount chip's rendered state, and discount badges on storefront cards, tiles and shop prices. B's suite covers them.

## Verdict

**AGREE.** D15, D16, D17, the D2 misses, the five axe hits, the §6.6 badge and the chip (from source) pass. The regression smoke found no new problems; the only scan differences are the intended badge colour.
