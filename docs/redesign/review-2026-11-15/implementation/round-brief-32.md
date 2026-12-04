# Round 32 brief · build 35

27 November 2026. A short round. Build 35 is build 34 plus the round-31 findings. Every reviewer except design-pro agreed on build 34; design-pro objected only to the review-record headings. Record: `R28-B-build35.md` and `R28-B/e2e/changes.md` ("Round 31 for build 35", "Round 31 additions", "Build 34 server run triage").

## Build

The review servers were restarted on build 35 and verified.

| Server | Manifest | Root CSS |
|---|---|---|
| 5301 storefront (8100), 5304 moments (8101) | `manifest-7659b739` | `root-Bf1fyo_a` |
| 5302 admin | `manifest-d88608c4` | `root-F4j2xstW` |
| 5303 booster | `manifest-918eec13` | `root-C7oQplLL` |

## Part 1 · Re-checks

1. **Record section headings:**
   - `/reviews/{id}` and `/admin/reviews/{id}`, `?section=policy` and `?section=history`: axe `heading-order` is clean.
   - Shop editor `?section=routing` and the news editor `?section=preview`: also clean.
   - Run axe on every `?section=` tab you can reach.
2. **Promoted headings look unchanged:** the `/account/wallet` "spending credit" heading is back to its build-33 size and margins. Spot-check other promoted headings against build 33.
3. **One restore notice:** after a sign-in return to the custom boost with a saved draft, one restore notice shows. A reload with nothing saved claims no restore.
4. **Sign-in from order sections:** `/login?returnTo=/orders/{id}/help` (and messages, progress, delivery, payment) returns to that section. Disallowed returns still go to `/account`.
5. **`/admin/jobs?task=`:** no footer shift on cold load at 1024 and 1440.
6. **`/admin/finance/wallet-activity`:** "Wallet activity" appears once, as the h1. The entry headings are h2 with the same look, and axe is clean.

## Part 2 · Regression smoke

Short: money unchanged and champagne, jade-on-state 0, AF2 and the moments unchanged, D7 tables pass, CLS 0 on the changed routes.

## Known, don't fail

The recorded follow-ups from rounds 28–31, and the fixture limits: new fixture customers, the seller-discount chip, and the paused service.

## Where to write

Write `<your folder>/review-round-32.md`, ending AGREE or OBJECT, then message the coordinator. Read-only, and no GPU.
