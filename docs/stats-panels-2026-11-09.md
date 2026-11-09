# Homepage and game stats panels — 9 November 2026 (STATS233)

## Owner request

"The stats details are very bad now, that regions count is bad, the count of service types is very bad also, maybe just +X offers plus 24/7(i am not sure)
also dont forget each game page stats also"

The owner asked that a senior UI/UX designer and a senior product manager decide, review in round trips until all pass, then deploy.

## Decision

Both panels show only two facts a buyer cares about and that we can prove:

- **Offers to explore**: the existing published-offer milestone (for example "100+"), shown only from 10 upward, so a panel never reads "1+" or "5+".
- **24/7 Support**: shown only when the published terms state round-the-clock support (`support_24_7`). It is never hard-coded.

What was removed and what stayed:

- **Removed everywhere:** shop region counts and examples, service-type counts, "Around the platform", the "The catalog" chip, all captions and the date lines.
- **Game strip:** loses its "Game snapshot" kicker.
- **Homepage:** keeps the "Across PLAYORA" kicker, the "PLAYORA in numbers." heading, the owner-chosen Moonlit rain Illidan artwork (now one band), "Explore games →", and the policy-gated customer activity row.

Edge cases:

- **Fewer than 10 offers, but 24/7 is published:** the homepage shows "Explore the catalog" in place of the offers figure, beside 24/7.
- **No figure qualifies:** the game strip is not rendered at all. The homepage section is not rendered either, unless published customer activity exists.
- **Loading, unavailable, and stale with Refresh:** unchanged copy. Refresh now sits inside the card. The phone card and the game strip keep their ready height while loading.

The server now computes `support_24_7` for game responses too, from the same published terms. No schema change, no migration, and the offer-floor calculation is unchanged. No per-service counts and no count of games: five of the six published games are coming soon.

The designer and the product manager disagreed on two points. The product manager accepted both resolutions:

- **Date line:** the product manager asked for "As of 9 Nov 2026"; it is dropped.
- **Captions:** the product manager asked for short captions under the figures; there are none.

The stale state already withdraws old figures, and the owner keeps asking for less text.

## Reviews

- **Product manager:** round 1 FAIL on 2 of 10 items: the backend test did not check that a game reads no 24/7 before publication, and an empty homepage panel was still shown. Round 2 PASS on all 10, on condition that the persisted figures tests pass on the server.
- **Designer:** round 1 FAIL on 3 of 11 items:
  - px font sizes did not grow with 200% text;
  - Refresh sat outside the card;
  - loading heights differed from ready.

  Round 2 PASS on all 11. The designer agreed to omit the empty homepage section. The designer's optional note, right-aligning the game strip's loading message on desktop, is applied.

Captures are in `.cache/stats233/`: `before/`, `r1`, `r1b` and `r2`. They come from the local build with read-only live public data, with only the figures responses replaced by fixtures.

## Checks

The component tests in `frontend/app/catalog/catalog-snapshot.test.tsx` cover:

- no region or service text;
- offer floors 1, 5 and 10;
- support true and false;
- the omitted game strip;
- the omitted homepage panel, which is kept when activity is published.

All 239 catalog component tests pass. The persisted test `backend/internal/integration/platform_figures_test.go` checks a game with no 24/7 before the terms are published and with 24/7 after. Server results are recorded below.

## Delivery, 9 November 2026

Signed `a340c50482a75aacf83fd586e5722b6c2ce9d7c6` went live at 17:58 Tehran at unchanged **schema 60**, with no migration.

**Authority.** The owner gave a standing instruction before this commit existed: "…until pass then deploy". That authority is consumed.

**Checks that passed**
- **Commit hook:** the normal hook, full staged-change scope because the backend changed, in the Mac main checkout with the real `TMPDIR`. It ran 307 files and 1,956 component tests, plus Go race tests, lint, gosec, govulncheck and builds.
- **CI, image and signing:** exact CI `42627331976` passed on its first attempt. Image build and scans `42629698221` passed for all five images, followed by the signatures and signed scanner controls.
- **Release:** preflight passed at 17:55, then activation and final verification. Eight services are healthy and public policy is unchanged.
- **Server, isolated fixtures:**
  - persisted `TestPlatformFiguresCatalogScopeAndBindings` and `TestPlatformFiguresActivityThresholds` passed;
  - browser specs stats-recovery, placeholder-games, mlbb-catalog and discount-customer passed on desktop and mobile, and media202-review passed on desktop.
- **Live, anonymous and read-only:** 16 of 16 pages passed at 390 and 1440 pixels. The served storefront code contains `snapshot-figures` and `snapshot-band-body`. The site and the Mobile Legends figures responses both report `support_24_7: true` and `offer_floor: 100`. Live screenshots are in `.cache/stats233/live/`.

**The homepage browser spec**
- **"Game discovery keeps the hero":** it failed because its fixture game has two offers and no published 24/7 terms, so the strip is now correctly omitted. The test-only commit `561bae8` changes it to expect no strip, and it passed on desktop and mobile. That commit is not in the images.
- **"No-JS and failed artwork" and the homepage transfer budget:** both fail identically on the unchanged live base `b49f624` with the same fixtures, so they were already failing.
  - Desktop homepage transfer is 1,649,784 bytes against 1,624,722 on the base, about 25 KB (1.5%) more, from the full-width artwork band.
  - Mobile is 1,216,552 against 1,220,024.
  - Both were already over the 1 MiB lab budget.

**Failures, kept as evidence**
- **Server attempt 1:** stopped in setup. The Go temp directory was missing; logs are in `logs-attempt1-setup`.
- **Helper review:** round 1 FAIL (stale live-check markers), round 2 PASS.
- **`download-sign.py`:** stopped before signing because it still pinned the FLOW231 base bundle hash. The unsigned download is kept in `download-attempt1/`; round 3 PASS after the fix.
- **Candidate staging:** stopped before creating anything because a local path used the server folder name. The logs are kept in `candidate-attempt1/`; round 4 PASS after the fix.
- **Base reproduction:** the first attempt was queued with wrong arguments and stopped before it ran.

**Not covered**
- No one signed in.
- No WebKit or real device was tested.
- No live payment, mail or message test ran.

**Release files**
- Active manifest: `/srv/playora/releases/a340c50/deployment.env`.
- Next-release baseline: `/srv/playora/releases/a340c50/release-state.json`.
- The previous signed `b49f624` is retained. Application rollback remains unqualified, and a forward fix may be required. Never migrate down.

**Backups**
- No pre-release backup was taken, under the standing pause.
- The latest scheduled backup succeeded at 16:34 Tehran on 9 November.
- Its restore is untested.

Private evidence: `.cache/stats233/` and `/srv/playora-qualification/stats233/` and `stats233-rel/`.
