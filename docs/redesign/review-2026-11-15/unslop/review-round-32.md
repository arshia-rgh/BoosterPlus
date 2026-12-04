# Unslop · round 32 · build 35

**Build:** I checked the served manifests at the start, and all match the brief:
- Storefront and moments: `manifest-7659b739` / `root-Bf1fyo_a`.
- Admin: `manifest-d88608c4` / `root-F4j2xstW`.
- Booster: `manifest-918eec13` / `root-C7oQplLL`.

**Setup:** scripts `r32.mjs` and `r32b.mjs` are in my scratchpad. axe ran with CSP bypassed in my own browser only. No GPU, and nothing was written to the fixtures.

## Part 1: re-checks

| # | Check | Verdict | Evidence |
|---|---|---|---|
| 1 | Record section headings | **PASS** | I ran axe heading-order, landmark-unique and page-has-heading-one on every reachable section tab, at 1440 and 768: **164 views, 0 violations.** That covers 15 records:<br>• customer review, three orders and two sell records;<br>• the admin review, shop editor, news editor, accounts editor and discount editor;<br>• two admin orders and an admin submission;<br>• a booster order. |
| 2 | Wallet heading look | **PASS** (from measurements) | `/account/wallet` at 1440 and 390: h2 `.section-heading` "USD 10.00 spending credit" at 18.4 px / 600 / 23.92 px, margins 8 / 8. I have no build-33 capture of this heading. These are the shared section-heading values, and B's record lists 267 headings with 0 differences. |
| 3 | One restore notice | **PASS** | **After a sign-in return with a saved draft:** one restore notice, "We restored your last choices. Re-enter private details and consent before submitting…", with Start over. The old page-level notice is gone. (My probe matched the notice's text on two nested elements, but they're one notice.)<br>**Reload of `?step=details` with nothing saved:** no restore claim. |
| 4 | Sign-in from order sections | **PASS** | `/login?returnTo=/orders/{id}/help`, `/messages`, `/progress` and `/payment` each return to that section. `/delivery` returns to `/delivery` on an order that has one (2beb26da). On an order without one (1b7f17f9), opening `/delivery` directly also lands on the order root.<br>**Disallowed returns all go to `/account`:** `/admin`, `https://evil.example/x`, `//evil.example`, `/orders/{id}/../../admin`, `/orders/{id}/secret` and `/booster/orders`. |
| 5 | `/admin/jobs?task=` cold load | **PASS** | CLS 0 on 10 of 10 cold loads at 1440 and 10 of 10 at 1024. |
| 6 | Wallet activity title | **PASS** | At 1440 and 768, "Wallet activity" appears once, as the h1. Entries are `h2.section-heading` (16 px / 600) with `h3.subsection-heading` subheads. axe is clean. |

## Part 2: regression smoke

**Not run this round.** I hit my usage limit after Part 1, so the money, jade, AF2, moments and D7 sweeps were not repeated on build 35. Round 31's results on build 34 were clean. Build 35 changes only headings, the restore notice, return routing, the jobs placeholder and the wallet-activity title. Everything I touched in Part 1 was clean, but this isn't a full regression proof.

## Notes

- The recorded follow-ups from rounds 28–31 still stand.
- If the coordinator needs Part 2 on build 35, I can run it in the next round.

**AGREE:** every round-31 finding is fixed on build 35. Part 2 was not rerun (see above).
