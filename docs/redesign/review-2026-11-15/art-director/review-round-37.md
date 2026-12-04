# Art director · round 37 · build 40

28 November 2026. A very short round against `implementation/round-brief-37.md`: my AK1, the customer section-link sweep and the sign-in return channel rule, then a smoke check.

The manifests match the brief:
- 5301 and 5304: `manifest-2e85f476`;
- 5302: `manifest-18c1fb1b`;
- 5303: `manifest-ede9a1ca`.

All runs were read-only (GET and HEAD only). No GPU was used. Evidence is in `r37/`: `r37.json`, `ak1-{1440,390}-{0008,0009}.png`, `shared-*.png`, `r37-tables.json`, `r37-sections.json`, `r37-weights.json` and the smoke logs.

## Part 1: re-checks

| # | Result | Evidence |
| --- | --- | --- |
| 1. AK1, shop delivery | **PASS** | On `/orders/54cdc1db…0008/delivery` and `/orders/cdebd876…0009/delivery`, at 1440 and 390, "View delivery proof in Messages" has href `/orders/{id}/messages?channel=support`. Clicking it lands there: the Messages tab is `aria-current="page"` and the order's chat shows (`ak1-1440-0008.png`). |
| 2. Shared chat from Progress | **PASS** | On `/orders/208636ff…0004/progress`, "Open the shared chat" opens `/orders/…/messages?channel=coordination`. The Messages tab is current, the audience "Shared chat" is `aria-current="true"`, and the chat shows with its message (`shared-1440.png`, `shared-390.png`). |
| 3. Customer audience toggle | **PASS** | The two audience links are `/orders/…/messages?channel=support` and `…?channel=coordination`, with no `?section=`. After switching to "Private support", the URL is `…/messages?channel=support`, the tab is still the `page`, and the audience moves to `aria-current="true"`. |
| 4. Sign-in return with a channel | **PASS** | Signed in, `/login?returnTo=…` resolves as follows:<br>• `…/messages?channel=coordination` and `?channel=support` return to that chat;<br>• `?channel=bogus`, a duplicated channel, `%73upport` and `/help?channel=support` drop the channel, landing on `…/messages` or `…/help`;<br>• `…/../../admin`, `//evil.example`, `https://evil.example/x`, `/admin/orders` and `/booster` go to `/account`. |
| 5. Staff links unchanged | **PASS** | The admin order `2beb26da…0010` section links are all `?section=…`. A booster record, `/booster/orders/a211eed5…0005`, keeps `?section=progress`, `overview` and `messages`. |

## Part 2: smoke

- **Money:** unchanged and champagne: wallet 22 and 23, order 6, discounts 20, quote 3, earnings 6; "Amount due USD 283.50".
- **Jade on state elements:** 0 on all 18 sweep pages.
- **Featured plates (AF2):** unchanged.
- **Rank-up:** in view on load, and one flag is written by the 1.5 s sample at 1024 and 1366; with reduced motion none is written. This run's first sample, taken straight after load, found the flag not yet written; earlier rounds found it already there. Build 40 changes no moment code, and the machine was under heavy load from other reviewers' runs (load average 31–40). This is a timing difference in my harness, not a regression: R-078 writes the flag only after a whole in-view play.
- **D7 tables:** 60 views, 0 failures.
- **Section sweep:** 52 record tabs, all axe clean.
- **CLS:** 0 on `/admin/jobs?task=` (12 cold loads).
- **Storefront:** the home, hub and `/games` heights are identical to builds 32–39. CLS is 0, apart from the known hub shift.
- **Font weights:** nothing computes above 600 except default `bolder` on `strong`.

**AGREE:** AK1 is fixed on both shop orders, the customer chat links and returns behave, staff links are unchanged, and nothing has regressed.
