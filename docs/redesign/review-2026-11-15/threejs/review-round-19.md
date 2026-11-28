# threejs · review round 19 · Y1–Y9 and whole-product pass (build 22)

24 November 2026. Reviewer: threejs (Claude session). Read-only review. Ponytail and the Three.js role skills.

**Build.** Build 22 on 5301–5304. The coordinator restarted it at 21:14 Tehran with fresh fixtures 8100/8101. Before the first run I confirmed the six listeners started at 21:14:18–19 and that each app serves the brief's manifest: storefront and moments `manifest-e4dd8120.js`, admin `manifest-38b1cd6f.js`, booster `manifest-8701ac0f.js`. Every layout script also checks the served manifest on each page (`R17_MANIFESTS=e4dd8120,38b1cd6f,8701ac0f`). All runs are mine, from 21:16 on, on `threejs.localhost`.

**Evidence** is in `threejs/screenshots/r19/`, using the round-18 harness copied unchanged plus:
- `y1b.mjs`: the corrected Y1 sampler;
- `y19.mjs`, `y4w.mjs`, `y4a.mjs`: Y3–Y9;
- `supcls.mjs`, `x2b.mjs`: Y2 and X2;
- `walletdlg.mjs`: the other money dialogs.

Layout runs use Chromium 153 with the GPU disabled. The GPU section carries its renderer string.

**Correction carried over from round 18.** My round-18 `y1.mjs` never sampled the package or shop totals: its selector misses their sticky-footer figure, so all 99 of those opens logged 0 money frames. The note is now in `review-round-18.md`. The same gap affects the "threejs's sampler, 45 of 45" line in `R19-B.md` for its package cells. B's own 240-cell matrix and impeccable's harness are separate evidence. `y1b.mjs` follows each money text node's own position, and every open below captured its total from the first visible frame.

## Part 1 · Y1–Y9

| # | Verdict | Evidence on build 22 |
|---|---|---|
| **Y1** | **PASS** | `y1b.mjs`, sampler armed before Review order:<ul><li>package (`legend_to_mythic`, `package_1`), custom boost, shop (quantity 0.5) and account reviews;</li><li>390, 768, 1024 and 1440;</li><li>default, device-reduced and Preferences-reduced motion;</li><li>5 opens per cell at 768, 3 elsewhere (1440 has one extra trial run).</li></ul>**215 opens, each with its total captured from the first visible frame** (at least 72 frames per open): package USD 20.00 / 50.00, custom USD 16.00, shop USD 1.10, account USD 100.00 + 5.00 = 105.00. **0 moves.** Every dialog opens at its final top (32 px at ≥ 768). Round 18's custom jump (y 272.4 → 232.6 at 768) is gone (`y1b-*/y1.jsonl`). |
| **Y2** | **PASS** | `/admin/shop/suppliers`, owner and administrator, 1440/1024/768/390, 5 cold loads each: **0 on all 40** (`supcls.txt`). At 390 X2 still holds: with every disclosure open there's no Manage, Save, Pause, Import or Refresh catalog now. 1440 keeps all five (`x2b-*`). |
| **Y3** | **PASS** | Shop review, quantity 1.5, at four widths, opened by pointer and by Enter, closed by Escape and by Close: 16 of 16 return a visible focus to "Review order" (`y19-XKkBlQ/Y3.jsonl`). The shop review is also still in Y1. |
| **Y4** | **PASS** | At 390 and 1440, keyboard retry after a 503:<ul><li>`/orders` and `/support` focus the first restored row;</li><li>wallet balance (`/wallet` and `/wallet/balance` failing) focuses the balance card;</li><li>wallet activity, via its "Refresh activity" retry inside the Recent balance activity disclosure, focuses the first restored receipt.</li></ul>Never `<body>` (`y19-XKkBlQ/Y4.jsonl`, `y4w-*`, `y4a-*`). |
| **Y5** | **PASS** | At 390, no line starts with "·" on 16 routes, checked by comparing each "·" with the characters before it on its rendered line:<ul><li>booster and admin earnings lists and records;</li><li>the three apps' sessions pages;</li><li>booster calendar, notifications, Today and orders;</li><li>suppliers;</li><li>customer orders and notifications;</li><li>admin notifications and orders.</li></ul> |
| **Y6** | **PASS** | At 768 and 1440, **at most one jade primary per view** on all 13 screens, and no destructive action is jade:<ul><li>article editor ("Save article draft"; Remove block 1–5 not jade);</li><li>suppliers, `/availability` and admin privacy: none;</li><li>customer privacy ("Download selected category");</li><li>review record ("Publish customer review"; Reject not jade);</li><li>order Work for `208636ff` ("Save progress") and `a211eed5` ("Start work");</li><li>Quote for `869e825c` and `7d8c169a` ("Preview quote");</li><li>Request ("Prepare quote"; Reject request not jade);</li><li>payment policy ("Save policy draft");</li><li>the account listing editor ("Save account listing"; Remove buttons not jade).</li></ul>**Reject customer review** by keyboard, after choosing a violation: the confirm "Reject this review? It won't be published." opens with focus inside, Tab cycles Keep reviewing → Reject, and Escape returns focus to Reject (`y4w-*`). |
| **Y7** | **PASS** | At 768 and 1440 the editor reads "Draft · Saved revision 1", "Block 1 · Paragraph", "Block 2 · Heading", "Block 3 · Quote", "Block 4 · Code" and "Block 5 · Link". No select option starts lower case. The only lower-case match was the phrase "paragraph block" inside a sentence. |
| **Y8** | **PASS** | Three seller requests at 390, 768, 1024 and 1440: every amount on the record (11–16 per page) is `rgb(232, 201, 138)`, and no percentage line is champagne (`y19-XKkBlQ/Y8.jsonl`). |
| **Y9** | **PASS** | At all four widths, `5eed215b` shows exactly one return, "Discounts" → `/admin/discounts?tab=requests`. That held on direct entry, on entry from the requests tab, in the 503 state ("This request didn't load" with Try again) and after recovery (`y19-XKkBlQ/Y9.jsonl`). |

## Part 2 · whole-product pass

**Route sweep:** all **3,012** route × width × motion visits of the round-17 inventory ran, 753 per width:
- storefront 300, customer 672, moments 36, admin 1,668, booster 312, and 12 sign-in pages each for admin and booster;
- 2,448 Tab samples, 1,620 price samples and 136 representative screenshots.

**0 flags**: no overflow, broken images, missing h1, page errors, unexpected statuses, staff canvases or scene requests, or settled-price changes. Every tabbed element was visible with a ring. **No layout shift over 0.01 on any visit.** That includes the supplier page and the admin conversation routes, which now load on the corrected fixture (`coverage-summary.json`).

**Surfaces Y1–Y9 touched:**
- **Purchase reviews:** Y1, all four kinds, every width and motion mode.
- **Other money dialogs:** wallet Top up and Withdraw at four widths and three modes, 3 opens per cell at 768. Over 36 opens, the money was captured from the first frame, with 0 moves, and Escape returns focus to the opener (`walletdlg-*`).
- **Suppliers:** Y2 and X2. **Shop focus:** Y3. **Customer retries:** Y4. **"·" lines:** Y5. **Button emphasis:** Y6. **Article editor:** Y6 and Y7. **Seller discount request:** Y8 and Y9.

## Three.js, motion and money

The GPU window ran 23:06:53–23:15:10 Tehran. The coordinator confirmed every other session had paused and that the last sweep process had exited. It was a headless GPU run with the checks passing: renderer `ANGLE (Apple, ANGLE Metal Renderer: Apple M4 Pro, Unspecified Version)`, visible, rAF 121–122 in 2 s, `document.timeline` +1,000 ms, IntersectionObserver fired. That held at the start and the end, at every viewport, with 2 endpoint canvases at the three desktop viewports and none at 390 (`gpu/live-start.json`, `gpu/live-end.json`).
- **Shaders:** 5 programs linked, both endpoints ready. **Lifecycle:** admin has no canvas or scene code on 4 pages, booster none on 2. **Money:** "No motion near money: PASS" on 5301 and 5304, with 5304's completed moment playing.
- **Coin turn:** 10 selections at 1440 and 1024. Each turn takes 326–339 ms over 22–23 frames, with gaps of at most 20 ms. Only the changed endpoint draws, with 0 flat frames, 0 draws at rest, and the money text unchanged (`gpu/turn-*.json`). This matches builds 20 and 21.
- **X6 account review:** USD 105.00 at 390 holds 0 px over 34 frames from first visibility, in all three modes (`motion-modal-money-*`).
- **Moments on 5304:**
  - eligible payment plays its fill once, about 450 ms over 23 frames;
  - completed boost plays in about 730 ms over 40 frames;
  - with device reduced motion the payment settles in about 130 ms;
  - "Paid USD 48.00 from your wallet" is constant in every frame;
  - second visits show the settled state (`motion-payment-*`, `motion-completed-*`).
- **Ineligible controls on 5304:** the Weekly Pass, account and Diamonds delivery orders mount no canvas and run no animation. Only the shared slot-loader chunks are requested, as before (`gpu/inelig.txt`).

## FAILs

None on build 22.

## Notes (not FAILs)

- **N-1 · the round-18 sampler correction** above. It doesn't change any verdict: Y1 now passes on measured package and shop totals.
- **N-2 · admin focus after sign-in (pre-existing, round 18 N-2).** Not part of Y1–Y9 and not re-tested this round. On build 21, focus fell to `<body>` once the admin workspace rendered after sign-in. Build 20 did the same.
- **N-3 · money in ledger rows and sentences** (round 18 N-3) stays an owner/design call. Admin wallet activity rows, admin payment lines, the withdrawals list and booster "Final pay" lines are body text and match their reads.
- **Not covered:** physical devices, real touch and trackpad input, human assistive-technology use and live transactions. Layout evidence is headless Chromium 153 throughout. I made no WebKit run this round; WebKit 26.6 was covered for X1 in round 18.

**AGREE.** Y1–Y9 all pass on build 22, including Y1 with a corrected sampler that captured every total. The whole-product sweep has 0 flags and no layout shift, and the 3D, motion and money checks pass in a confirmed quiet GPU window. What remains are notes only.
