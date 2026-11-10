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

Not run yet:

- the persisted `TestPlatformFiguresCatalogScopeAndBindings` (it now also checks `service_floors` before and after the shop is paused); it needs the server's test database;
- the browser specs. `stats-recovery.spec.ts` and `home.spec.ts` were updated for the new elements but have not been executed;
- a production-build measurement of homepage transfer;
- WebKit or a real device.

The commit hook result is recorded with the commit. Nothing is deployed.
