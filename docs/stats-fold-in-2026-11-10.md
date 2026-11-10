# Stats folded into the hero and the service cards — 10 November 2026 (STATS234)

## Owner request

"Please see the stats in each game page and also the homepage, i think they are and the stats showing is not good, please redesign and see and let senior ui/ux designer and reasearcher decide with search and benchmarks and see if we maybe complete remove it, or maybe keep the homepage and remove each gama page? maybe for each game page be stats for services(like more than X accounts, X shops boosts ...) i dont know what to do really, please see proposal to me so i accept then we do implement and after implement should go many round trips with the the senior until it pass"

The owner was shown a proposal with two options and replied **"Option 1, fold in"**.

## Why the STATS233 panels were dropped

A senior designer and a senior researcher reviewed the panels separately and both said to delete them.

- **Two facts do not make a section.** The homepage spent a heading, a large artwork band and a link on "100+" and "24/7".
- **The game strip repeated the homepage** directly above service cards that already show what is on offer.
- **"Offers to explore" was vague.** Under it, "Limited offer" means a promotion.
- **Competitors do not lead with catalog size.** The researcher loaded boosting.pro, Boosteria, Eldorado, G2G, igitems and Codashop; nine other sites blocked the fetch. All six prove trust with ratings, orders completed and delivery time. Catalog counts appear only as small labels on tiles.
- **Small numbers can backfire** (Nielsen Norman Group, "Social Proof in the User Experience").

The owner's per-service idea was checked against the live Mobile Legends inventory on 10 November: the shop has 100+ products; boosting has 8 (1 custom, 7 packages), accounts 2 and news 1. A strip of all four would advertise three thin shelves beside one full one, so the count lives on the service card and only from 10 upward.

## Decision

**Homepage**

- The "PLAYORA in numbers" section is not shown. The service explorer follows the hero.
- One line in the hero, after the description: **100+ products · 24/7 support**.
  - "N+ products" shows when the offer milestone is 10 or more.
  - "24/7 support" shows when the published terms state it (`support_24_7`).
  - One part alone is fine. With neither, the line is empty.
- The line keeps its height while empty, so the hero does not move.
- Loading, failed and stale figures show nothing: no message and no Refresh button. Automatic renewal is unchanged.
- The Moonlit rain Illidan band returns, with the activity row, only while customer activity (orders or customers) is published and fresh. The hero line is empty while the band shows. The artwork files stay in the repository.

**Game page**

- The "{Game} at a glance" strip is removed in every state.
- In "Choose a service", the sentence "Everything available for {game}, in one place." is replaced by a **24/7 support →** link to `/support`, shown only when `support_24_7` is true. It sits on the heading row on desktop and on its own reserved line under the heading at 700 px and below.
- An active service card shows a small count beside its title only when that service's own milestone is 10 or more: Shop "N+ items", Boosting "N+ options", Accounts "N+ accounts". News never has a count. A paused card has none.

**Rule change.** STATS233 said "Never show … per-service counts". That is replaced by: a per-service count may appear only on that service's card, and only from 10 upward. Still never show a count of games, a region count, a service-type count, or any figure below 10.

**Server.** The figures response adds `service_floors {boost, shop, accounts}`, the same milestone function applied to each active service's own offers. No schema change and no migration.

**Left for later** (the researcher's judgement, not tested thresholds): per-product ratings from about 5 verified reviews, a site-wide rating from about 50, orders completed from about 1,000, and a measured delivery time as soon as real orders allow it.

## Where the two reviewers differed

- **Homepage replacement.** The researcher preferred a short row of assurances (support, payment, refund, delivery). The designer rejected it for now: only 24/7 can be proven automatically, and the rest would be hand-written claims and more text.
- **Shop card count.** The researcher advised against any count but accepted the Shop card label as the only tolerable form.

The owner chose the designer's version.

## Design review

The same senior designer reviewed the build against a 13-item checklist.

- **Round 1: FAIL.** The homepage hero line and the card counts passed as built. Three items failed, all on the game page's "Choose a service" heading row:
  - the support link sat about 8 px above the heading's baseline;
  - the heading was too close to the cards on desktop;
  - the link's accessible name ("Support 24 hours a day…") did not contain its visible label.
- **Round 2: PASS** on 11 of 13 items. The link now shares the heading's baseline, the row has the grid's gap below it, and the link's name is "24/7 support". Items 11 (persisted server test) and 12 (browser specs and homepage transfer) are not reviewable until those run.

The designer also asked for, and accepted, four pieces of evidence: the hero line at 200% text, a featured offer directly under the game hero, the activity row on phones, and keyboard focus on the support link.

Accepted deviations from the designer's first memo:

- the hero separator is written locally instead of importing the shared `Segments` component, to keep list-row styles out of the homepage;
- the support link has no underline at rest;
- the band returns on "activity published" instead of "three or more figures".

Captures are in `.cache/stats234/`: `r1` and `r2`, with the harness in `harness/`. They come from the local build with read-only live public data; only the figures responses, and one featured offer, are fixtures.

## Checks

Passed on the Mac, 10 November:

- **Component tests:** 308 files, 1,958 tests. The new `service-chooser.test.tsx` covers the count gate, paused cards, news, unreadable figures, a mismatched release and a game with no active service. `catalog-snapshot.test.tsx` covers the hero line gates at 1, 5 and 10, the empty states, and the band with activity.
- **Types, lint and formatting** on the changed frontend files; `go vet` and the unit tests for `platformstats`.
- **Measured in the captures** at 320, 390, 820 and 1440 px:
  - no horizontal overflow, including at 200% text;
  - the hero is the same height in every state (644.5 px at 1440, 520 px at 390);
  - the game heading block and the card grid do not move between loading, failed and ready;
  - the support link's baseline equals the heading's at 820 and 1440, with a 44 px target;
  - none of "offers to explore", "at a glance", "in one place", "snapshot" or "Refresh" appears in any state.

The persisted server test, the browser specs and the transfer measurement ran before release and are recorded under Delivery.

## Delivery, 10 November 2026

Signed `1bc934f1a626d799f9e6c4f7b101d3c6e903813a` went live at 23:32 Tehran at unchanged **schema 60**, with no migration.

**Authority.** The owner replied "Yes, deploy it" to "Deploy 1bc934f (stats fold-in) to the live site?". That approval is consumed.

**Checks that passed**

- **Commit hook:** the normal hook, full staged-change scope because the backend changed, in the Mac main checkout with the real `TMPDIR`, on its first attempt. It ran 308 files and 1,958 component tests, plus Go race tests, lint, gosec, govulncheck and builds. One file and ten tests came from the untracked cameo folder in that checkout; the tracked suite was 307 files and 1,948 tests.
- **CI, image and signing:** exact CI `42824396540` passed on attempt 2. Image build and scans `42832446081` passed for all five images on the first attempt, followed by the signatures and signed scanner controls.
- **Helper review:** an independent read-only review of the release helpers passed on its first round.
- **Release:** the fresh preflight passed at 23:29, then activation and final verification. Eight services are healthy and public policy is unchanged.
- **Server, isolated fixtures on the exact commit:**
  - persisted `TestPlatformFiguresCatalogScopeAndBindings` (now also checking `service_floors`) and `TestPlatformFiguresActivityThresholds` passed;
  - browser specs stats-recovery, placeholder-games, mlbb-catalog, game-artwork, game-retry and scene-switching passed on desktop and mobile.
- **Live, anonymous and read-only:** 16 of 16 pages passed at 390 and 1440 pixels. The served storefront code contains `hero-figures`, `game-service-count` and `game-services-support`. The site and the Mobile Legends figures responses both report `support_24_7: true`, `offer_floor: 100` and `service_floors` of boost 5, shop 100, accounts 1. A look at the live pages showed "100+ products · 24/7 support" in the hero, "100+ items" on the Shop card only, and the "24/7 support →" link.

**The homepage browser spec**

- 18 of 20 cases pass on each width.
- "No-JS and failed artwork" (30-second timeout) and the homepage transfer budget fail the same way as on base `a340c50`.
- Transfer went down: desktop is 1,590,591 bytes against 1,649,784 on STATS233 and 1,624,722 before it; mobile is 1,157,359 against 1,216,552. Both are still over the 1 MiB lab budget.

This settles the designer's two open checklist items (11 and 12). Nothing rendered changed after round 2, so no further design round was needed, as the designer had said.

**Failures, kept as evidence**

- **CI attempt 1:** GitHub did not start the job ("recent account payments have failed or your spending limit needs to be increased"). Attempt 2 of the same run passed.
- **Source upload:** uploading the full 78 MB archive to the server ran at about 20 KB/s and was stopped. A 21 KB bundle of the three new commits was sent instead, and the server rebuilt the identical archive from the retained live source.
- **Preflight attempt 1:** passed at 17:57 Tehran and expired while the working session was suspended. It was archived in `preflight-attempt1`, never authorized or activated.
- **One live 500:** the first `/api/v1/site/figures` read from a browser, about two minutes after the restart, returned 500. The next 13 reads returned 200 in 0.6 to 2.1 seconds. The API log has no entry for it, so the cause is not established. The page showed an empty hero line and retried on its own.

**Not covered**

- No one signed in.
- No WebKit or real device was tested.
- No live payment, mail or message test ran.

**Open, not fixed.** At about 1024 pixels wide the four service cards on the game page are wider than their columns (a fixed 400 px minimum height with a 1.27 aspect ratio makes them 508 px in 451 px columns), so they overlap and the page scrolls sideways by 6 pixels. The previous release did the same; the live checks run at 390 and 1440 pixels and do not see it.

**Release files**

- Active manifest: `/srv/playora/releases/1bc934f/deployment.env`.
- Next-release baseline: `/srv/playora/releases/1bc934f/release-state.json`.
- The previous signed `a340c50` is retained. Application rollback remains unqualified, and a forward fix may be required. Never migrate down.

**Backups**

- No pre-release backup was taken, under the standing pause.
- The latest scheduled backup succeeded at 20:53 Tehran on 10 November, 53 minutes into its 55-minute limit.
- Its restore is untested.

Private evidence: `.cache/stats234/`, `/srv/playora-qualification/stats234/` and `stats234-rel/`.
