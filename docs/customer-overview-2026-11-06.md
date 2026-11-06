# Customer overview redesign, 6 November 2026

The owner said the customer overview at `/account` was messy with bad UX, and asked: "a senior ui/ux designer should decide how to change, you implement and with many round trip review as needed untill pass then deploy".

## What changed

The old page led with a large wallet figure, so the work a customer had to act on sat far down the page. It now shows, in order:

1. A payment review notice, when the wallet is frozen.
2. Needs your attention, with each row leading with the action, such as "Review your quote".
3. Unread messages, only when there are any.
4. Upcoming sessions.
5. Active orders, with reported progress where the server has it. If there is no work, "No active orders" and "Browse games" replace these sections.
6. The wallet: a card beside the work when the page has room for two columns, otherwise below it.

Removed: the intro line, "Refresh overview", the ↗ marks, the empty Messages card, the "My account" eyebrow on this page and unused styles. The page reloads its work when the customer returns to it.

Other details:

- The wallet figure is smaller, and plain rather than champagne at zero. Held funds and spending credit appear only when not zero. The full credit terms sit behind "Credit details".
- Top up and Withdraw now match on this page.
- Each failure has one surface. A retry says "Trying again…" or "Refreshing balance…" on the same focused button and ignores further clicks.
- Layout uses container queries, so 200% text falls back to one column.
- The page has its own class, `.customer-overview`. The booster home shares `.account-overview` and is unchanged.

No backend or schema change.

## Reviews

A senior designer decided the changes and reviewed the renders over three rounds: FAIL, FAIL, PASS. Rounds were reviewed on the real built storefront with mocked read-only data, across states at 320 to 1440 pixels. Round 1 wrongly passed the booster and profile pages; the designer caught it in round 2. Those four captures now match the old code byte for byte, for the same mocked data only.

An independent engineer reviewed the release helpers, which failed twice before passing: on weak commit hook evidence, then on a stale scanner source check.

## Release

Signed `fb44c8067e2fa6a5bc00588eece1333eba370cd8`, schema 60, no migration. It contains `02f5add` (this redesign) and `fb44c80` (the zlib image fix below).

- Server commit hooks `delivery1` and `delivery2` passed: 292 files, 1,588 component tests.
- Exact CI `42191728312` and image build and scans `42194332075` passed, as did signatures, scanner controls and preflight.
- Activation took about two minutes. Final verification passed with all services up.
- Ten anonymous read-only live page checks passed at 390 and 1440 pixels. The storefront serves the new overview code.

Retained failures:

- CI `42149444377` attempts 1 and 2 were refused by GitHub billing before any step ran. Attempt 3 passed.
- Image build `42188154462` stopped on CVE-2026-85091 in zlib in the scanner image. A scan found the same in the gateway image. Both now install exact `zlib=1.3.2-r1`. The finding is fixed, not accepted. This commit was not named in the owner's instruction.
- `release-attempt1` retains the helpers for `02f5add`.
- Three local network failures reaching GitHub stopped helper scripts before any build or signature.
- The first round 1 render never ran, because my archive command failed and the wait had no limit, which lost about 4 hours 45 minutes. The wait is now bounded.

## Not verified

- No one signed in on the live site, so the signed-in overview has been seen only on fixtures.
- Persisted browser journeys did not run. `browser1` stopped at setup because its local test services were absent. Ten browser specs had their expected wording changed, and those changes have not been run against a real backend.
- No Safari or WebKit capture. A quick check on a real phone is worthwhile.
- The full suite did not run, under the standing pause.

## Recovery

No pre-release backup was taken, under the standing pause. The last good recovery point is 12:32 Tehran on 6 November, and its restore is untested. Previous signed `cffd68a` is retained; application rollback remains unqualified and a forward fix may be required. Never migrate down.

The daily backup retention job failed at 08:51 Tehran on 6 November, and skipped on 5 November with `backup_storage_unavailable`. This release did not cause that; it needs separate attention.

## Follow-ups, none blocking

- The header wallet pill shows "Unavailable" and "USD 0.00" in champagne on every page.
- The "Orders & support" launcher can cover row text when text is enlarged or the layout is one column.
- Top up and Withdraw still differ on the customer profile and probably `/account/wallet`.
- A customer whose wallet is frozen can still top up, but cannot spend that money until the review ends. Unchanged by this work; from a read of the code, not a live test.
- Nothing checks zlib in the signed gateway image beyond the exact pin and the image scan.

Private evidence: `.cache/overview229/` and `/srv/playora-qualification/overview229/`.
