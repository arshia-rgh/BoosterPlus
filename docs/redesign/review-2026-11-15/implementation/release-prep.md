# Release preparation · redesign build 31

27 November 2026. The owner said: "when all checks done prepare for commit deploy and release". This file tracks that preparation. **Nothing is committed, pushed or deployed yet.**

Under the standing rules, deployment still needs the owner's exact go-ahead on a named signed commit after preflight.

## Where things stand

- **Review:** build 31 is agreed by all seven reviewers and implementer A (round 28). Implementer B's §4 run on build 31 is still in progress.
- **Production:** `ca30a47` at schema 60. `origin/main` is `e0574a2a`.
- **Local commits:** `main` has 5 local commits that were never pushed (`566c6921` to `427ba50f`), plus the working tree: about 460 modified and 160 untracked paths.
- **Schema:** no migration. `backend/migration/` is unchanged, so schema stays 60.
- **Backend changes, all uncommitted:**
  - the 15 November fields (order title, staff names, service name and rank route);
  - the 23 November package names and alert names;
  - the 27 November featured-offer plate fields.
  - All are optional, read-only additions to existing responses (`backend-fields.md`).

## What goes in the release

**In:**
- `frontend/**` (redesign source, tests, public assets, contracts, generated types, scripts, config);
- `backend/**` (the three backend items) and `backend/api/openapi.json`;
- `DESIGN.md`, `AGENTS.md`, `CLAUDE.md`;
- `docs/redesign/**` (review records);
- `docs/brand/playora/redesign-assets-2026-11-15/` (asset masters and approvals).

**Out** (other work, or local only):

| Path | Why |
|---|---|
| `cj.txt` | A local review cookie jar, not for the repository |
| `frontend/build-review-medallions/` | The retired OA-2 comparison build; deleting it is an owner decision |
| `.claude/launch.json`, `.claude/skills/i18n-localization/`, `.claude/skills/seo-translator/` | Local tool setup |
| `loadtest/**`, `production/*.md`, `docs/server-*.md` | The 17–19 November server cleanup and migration work: production IP and host-guard changes. Belongs in its own commit |
| `docs/brand/playora/social/**` | Instagram and social material from other work |

## Conditions before deployment

From `docs/redesign/10-release-readiness.md` §0 and §6, still open:
1. **The 23 browser specs that need the persisted backend** (checkout, wallet, orders, sign-in, staff and booster journeys) have never run on the redesigned UI. They run on the server's isolated qualification environment, never against live data.
2. **The backend-free browser suite has to be green.** The review loop ran its own acceptance and regression scripts, not the repository's Playwright suite, so the tests outdated by the redesign still need updating.
3. **No physical phone, Safari/WebKit, Firefox or screen-reader pass.** Only the owner can do this. Without it, the release goes out with that limitation stated.

## Release procedure (standing rules)

1. Finish B's §4 on build 31.
2. B brings the backend-free browser suite to green. Outdated tests are updated, never weakened, and failures are kept as evidence.
3. Run the persisted-backend journeys on the server (isolated fixture). Run the backend integration tests for the three backend items.
4. Stage only the "In" list. Review the staged diff, check for secrets, run `git diff --check`, then the normal tracked commit hook (mixed scope).
5. Push to `origin/main` (no force) and verify. Then exact CI, image build and scans, signatures, scanner controls and server preflight.
6. Ask the owner for the exact deployment decision, naming the signed commit and the recovery limits:
   - no pre-release backup, under the standing pause;
   - the state of the last good backup;
   - application rollback is unqualified;
   - never migrate down.
7. Activate, verify, run anonymous live read-only checks, and record the delivery in `AGENTS.md`.

## Open decisions for the owner

- **Server runs:** step 3 runs on the production host, which has about 9.7 GB RAM. Approve running the isolated qualification there, or name another host.
- **Commit split:** commit the migration and host-guard records (`loadtest/**`, `production/*.md`, `docs/server-*.md`) separately, or leave them out of this release.

## Server run log

- **Host:** the production host has 18 GB RAM, about 10.6 GB available before the run, 10 CPUs and 159 GB of free disk.
  - `AGENTS.md`'s "about 9.7 GB RAM" is out of date.
  - Live containers use about 7.3 GB.
- **Area:** `/srv/playora-qualification/redesign31/`. Helpers are in `.cache/redesign31/helpers/`.
  - **Fixtures:** labelled Docker containers for TiDB (4 GB cap), storage, scanner and mail, on their own internal network with a loopback proxy.
  - **Toolchain image:** `playora-redesign31-qual` (Playwright 1.63.0 plus Go 1.27.4). Nothing is installed on the host.
  - **Runner:** the unmodified `scripts/browser-tests.py` runs the complete suite for each project (desktop, then mobile), with no filters or retries.
- **Source:** snapshot `snapshot.tgz`, SHA-256 `05424c50…ab399`, 4,105 files.
  - It holds the working tree of `backend/`, `frontend/` and `scripts/` at HEAD `427ba50f`, plus uncommitted changes, without ignored files and without `build-review-medallions`.
- **Baseline attempt 1:** failed at fixture start (`FIXTURES-FAILED`). The clamav image wasn't on the new host, because the 17 November cleanup removed it. The partial fixtures were removed, the pinned clamav and mailpit digests pulled, and the run restarted. The log is kept as `matrix-attempt1.tsv`.
- **Baseline attempts 2–4** (setup only; no test ran):
  - **Attempt 2:** Node 24.20.0 in the image (the frontend needs at least 24.21.0) and no C compiler, which `-race` needs.
  - **Attempt 3:** the image now adds the same checksum-pinned Node 24.21.0 archive as `frontend/Dockerfile`, plus `gcc`. This attempt was stopped by hand while it still ran with the old image.
  - **Attempt 4:** macOS AppleDouble `._*` files in the archive. The migration loader refused `._000001_users.sql`. The 5,051 `._*` files were deleted from the extracted source on the server; source files are untouched. Future snapshots use `COPYFILE_DISABLE=1`.
- **Baseline attempt 5, desktop** (10:06–11:03 UTC, 57 min):
  - **Result:** 327 failed, 31 skipped, 426 passed (shards 1, 2 and policy).
  - **Spread:** the failures are in 55 specs, mostly the visual specs written before the redesign (immersive-cards, rank-goal, home and others). The persisted money journeys fail little: payments 1, shop-purchase 1, wallet221 4, wallet222 7.
  - **Records:** log `.cache/redesign31/baseline-desktop.log`, per-spec counts in `baseline-desktop-failures-by-spec.txt`.
  - **Next:** sent to B for triage.
  - **Server memory** stayed at about 7.8 GB available during the run.
- **Baseline attempt 5, mobile** (11:03–12:00 UTC): 301 failed, 130 skipped, 353 passed. The failures are in 56 specs, mostly the same as desktop. The mobile skips (130, against 31 on desktop) are under review for hidden failures. Log `.cache/redesign31/baseline-mobile.log`. Fixtures stay up for reruns.
- **Batch 2 server rerun** (12:29–12:37 UTC): 16 green-locally files, product code byte-identical to the baseline, only `frontend/tests` replaced (`tests-batch2.tgz`, d4b20ced…).
  - **Desktop:** 154 passed, 3 failed (catalog h1, discount-admin at 390, supplier-attention `.supplier-delivery`).
  - **Mobile:** 156 passed, 1 failed (catalog h1).
  - All four were sent to B for fixing against the persisted data.
- **Batch 3 server rerun** (13:06–13:15 UTC): 8 files (`tests-batch3.tgz`, 18cf48bd…), product code byte-identical to the baseline. Desktop and mobile each 145 passed, 4 failed: wallet221 D5, wallet222 D6 ×2 (both expected until build 32), and catalog h1 (not yet fixed). discount-admin and supplier-attention now pass. Defects D5 (top-up terms review dialog never opens) and D6 (grant credit hidden on phones without the J2 note) approved for build 32; the game FAQ only on hub and boosting is F-05 (round 23), intended.
- **Batch 4 server rerun** (13:33–13:36 UTC): 4 files (`tests-batch4.tgz`, 912a5911…), product code unchanged. Desktop 62 passed, 9 failed; mobile 63 passed, 6 failed, 2 skipped (the declared desktop-width skips). All failures are approved defects: D2 heading-order, D7 table overflow, D8 enlarged purchase review.
- **Batch 5 server rerun** (14:12–14:19 UTC): selling-flow, media202-review, the two immersive specs and catalog (`tests-batch5.tgz`, f00f0e74…), product code unchanged. Desktop 208 passed, 13 failed, 31 skipped; mobile 115 passed, 9 failed, 128 skipped. media202 and the immersive specs have 0 failures. selling-flow fails only on D2 and D9. catalog fails because the persisted fixture has Shop and News off and the test hard-codes four links; sent back to B (derive the list exactly from the published services).
- **Batch 6 server rerun** (14:20–14:23 UTC): A's rank-goal and mlbb-catalog (`tests-batch6.tgz`, 8a5f0f84…) on the snapshot product code, without the D10 fix. Desktop and mobile each 35 passed, 1 failed (rank-goal:1017 "unavailable service … at 1280", the D10 case, expected until build 32).
- **Batch 6 server rerun** (14:20–14:23 UTC): A's rank-goal and mlbb-catalog (`tests-batch6.tgz`, 8a5f0f84…) on the snapshot product code, without the D10 fix. Desktop and mobile each 35 passed, 1 failed (rank-goal:1017 "unavailable service … at 1280", the D10 case, expected until build 32).
- **Batch 7 server rerun** (14:31–14:36 UTC): persisted specs (account, catalog-admin, identity, operations, catalog-refinement, game-artwork, game-configuration, game-shell, catalog; `tests-batch7.tgz`, 720e067a…). Attempt 1 failed at argument parsing (two helper `.ts` filenames passed as specs). Desktop and mobile each 15 passed, 17 failed. These specs were edited from error text without a signed-in backend, so a second round was expected. game-artwork ×6 is a non-exact heading match against the FAQ's "How do I choose a service?" (not a defect). 34 page snapshots sent to B.
- **Build 32 full server run** (15:54–17:02 UTC, snapshot32.tgz 44b056ee…):
  - **Desktop:** 43 failed, 721 passed, 31 skipped.
  - **Mobile:** 43 failed, 622 passed, 130 skipped (declared bindings).
  - **Against build 31:** 327 and 301 failures.
  - **Where the 43 are:** all in the files still being rewritten (home 20, media-playback 4, scene-switching 2, identity 2, and one each in 15 sign-in specs).
- **home.spec on build 33** (server, 18:20–18:22 UTC, snapshot33.tgz f56611a3…): desktop 20/20, mobile 20/20 (build 32: 20 failures each). Batch 10 started (account, payments, shop-purchase, stats-recovery, scene-switching, shop-promotion, motion-recording; tests-batch10.tgz c2067eed…).
- **Batch 10 on the server** (18:24–18:32 UTC): desktop and mobile each 5 passed, 3 failed (the same 3). Account, stats-recovery, scene-switching and motion-recording pass. Failures: payments "Help" strict mode, shop-promotion return link, shop-purchase capture check. Sent to B with the snapshots.
- **Build 34 full server run** (19:18–20:11 UTC, snapshot34.tgz b32c02aa…):
  - **Desktop:** 12 failed, 764 passed, 31 skipped.
  - **Mobile:** 15 failed, 653 passed, 139 skipped.
  - **Against build 32:** 43 failures each.
  - **Where:** the remaining failures are in retargeted sign-in specs, plus home:393 (mobile budgets) and media-playback (mobile).
  - **Records:** logs, error contexts and traces sent to B for triage and build 35.
- **Build 35 and build 36 full server runs:** build 36 (snapshot36.tgz d345c8bd…, 22:52–00:05 UTC 27–28 Nov): desktop 8 failed / 772 passed / 31 skipped; mobile 9 failed / 663 passed / 139 skipped. Failing specs: catalog-admin:63, fulfillment:18, orders:42, payments:7, shop-promotion:24, support:17, admin-policy:95, shop-purchase:97, and on mobile also shop:12. Logs `build36-{desktop,mobile}.log`, contexts `build36-context/`. Sent to B for triage into build 37, together with the round-33 fixes (D15 race, weights, wallet eyebrow).
- **Build 37 full server run** (snapshot37.tgz c4f383e5…, from 00:43 UTC 28 Nov): desktop 5 failed / 774 passed / 31 skipped. B's triage (held for build 38): fulfillment:18 a product defect (RankUp dropped the completed-boost status card when the order makes no climb; fixed with a regression); orders:42 and shop-purchase:97 outdated tests (R-077 product h1; K7 tiles removed); payments:7 outdated test whose browser-route screenshot injection never reached the server-rendered account page — **reduced coverage: the persisted journey no longer checks the account gallery; the fixture spec media202-review still does**; support:17 environment (first admin session GET returned 502, same proxy family as builds 34 and 36; to be rerun alone). Mobile running.
- **Build 37 mobile** (to 01:32 UTC): 5 failed / 666 passed / 139 skipped, the same five specs and first errors as desktop (already triaged for build 38). Logs and contexts copied and verified. A support.spec-only rerun started to separate the recurring first-request 502 from a real fault. B cleared to write build 38.
- **support.spec alone on snapshot37** (01:35–01:38 UTC): attempt 1 passed a path instead of the bare spec filename and ran no tests (exit 2, kept as evidence). Attempt 2 (`support37b`): no 502, but it fails on both projects at support.spec:289. The customer should see two "New support reply · Unread" links and sees none. The recurring first-request 502 had been hiding this later failure. Sent to B for triage.
- **Build 38 full server run** started on snapshot38.tgz (167ac368…, 4,109 files).
- **Build 38 desktop** (to 02:07 UTC): 5 failed / 775 passed / 31 skipped. Each spec now gets further. fulfillment:146 ("Withdrawn · 1/5"), media-playback:271 (new: "Publish saved revision now" stays disabled for 300 s; it passed on builds 36 and 37), orders:366 ("Filter orders" button), payments:530 (300 s stall) and support:89 (old spec, sign-in field). Sent to B.
- **Build 38 mobile** (to 02:32 UTC): 4 failed / 666 passed / 139 skipped: fulfillment:146, orders:349, payments:530 and support:89. media-playback passed on mobile, which points to a test race on desktop rather than a product defect, though that isn't decided yet. Contexts copied to `build38-context/` and verified.
- **State at the pause (28 Nov ~02:35 UTC):** round 35 closed with all seven reviewers and A agreeing on build 38. B triaged part of the server run before its usage limit: orders and fulfillment are outdated tests, fixed privately; support:89 is the admin-session 502 again; and B's R-016 support.spec fix is still to be run alone. Still open: payments:530 (stalls at `View form` `.last()`, resale-journey.ts:453) and media-playback:271 desktop (Publish disabled because `previewed !== saved.revision_id`, news/editor.tsx:684). B's spec edits haven't been through typecheck, lint or Vitest. After these: a rerun of the affected specs on the server, then the commit (owner approval), push, CI, images and preflight.
- **Build 38 triage, coordinator part (while B was rate-limited):**
  - **media-playback:271 is a test race.** The spec left Preview before the saved preview loaded, so Publish correctly stayed disabled. The spec now waits for the preview and asserts the "preview checked" line; this is a test-only edit, not yet run.
  - **payments:530 is a product defect.** The buyer's "View account access in chat" linked to `/orders/{id}/delivery?section=messages`, which kept the buyer on Delivery. B's `sectionLocation` change fixes it. delivery.test.tsx now uses real section paths, so it fails on the old code.
  - Handed back to B to finish; the affected specs are to be rerun on the server before build 39.
- **Five-spec rerun on B's build-38 triage** (snapshot38b 71372f3d…, 04:19–04:27 UTC): desktop and mobile each 5 passed / 3 failed. Payments passes in full (the delivery-link fix holds) and media-playback passes 4/4. Still failing further along: fulfillment:176 ("Open authorized conversation"), orders:367 (order link by raw ID) and support:293 (customer unread rows, no 502 this time). Sent to B.
- **Three-spec reruns** (fulfillment, orders, support; test-only changes on snapshot38b product code). rerun38c was stopped by the coordinator because orders.spec changed after upload (logged, exit 137). rerun38d (04:29–04:35 UTC): desktop and mobile each 3 failed, each further along: a fulfillment "proposed" heading, orders "Request clarification", and a support 120 s stall. B has been asked to sweep all three specs end to end for retired redesign patterns before the next rerun, instead of fixing one step per run.
- **rerun38e** (B's end-to-end spec audit; test-only, on snapshot38b product code; 04:39–04:45 UTC): support.spec passes on both projects. fulfillment:641 fails on a strict-mode match of two "Confirmed" headings (h4 and h3), and orders:705 times out after "Refresh order" following "Request clarification". Sent to B.
- **rerun38f** (fulfillment and orders, test fixes on snapshot38b product code; 04:47–04:51 UTC): both fail on both projects, further along, and each is a possible product accessibility defect:
  - fulfillment: two section-nav links marked `aria-current="page"` on the admin order's messages section;
  - orders:504: focus doesn't move to the customer "Payment" section heading.
  Sent to B to decide between product and test.
- **rerun38f result: two product defects, fixed by B with regressions.**
  - On the admin order messages section, the audience toggle marked its shown channel `aria-current="page"` beside the section tab. It is now `"true"`.
  - "Accept quote" and the shop purchase flows sent customers to `?section=payment`. The path redirect dropped the focus state, so the Payment heading was never focused. They now navigate straight to the payment path with the state.
- **rerun38g** started on snapshot38c (eadcfaa9…, B's full current source) with ten specs through the changed code: fulfillment, orders, payments, payment-hosted, shop-purchase, shop-promotion, shop, supplier-shop, supplier-routing and supplier-delivery-categories.
- **rerun38g** (snapshot38c, ten specs, 04:57–05:08 UTC): desktop and mobile each 71 passed / 3 failed. Fulfillment, payments, payment-hosted, shop-purchase, shop-promotion, shop, supplier-routing and supplier-delivery-categories pass.
  - supplier-shop ×2: a fixture gap; its stand-in route didn't cover the new `/orders/{id}/payment`.
  - orders:519: a product defect, two regions both named "Accepted agreement" when the disclosure is open (landmark-unique). B fixed it with a regression.
- **rerun38h** started on snapshot38d (fff9ae3c…) for orders and supplier-shop. node_modules was reused from snapshot38c; package-lock.json is byte-identical.
- **rerun38h** (snapshot38d, orders and supplier-shop, 05:10–05:15 UTC): desktop and mobile each 29 passed / 1 failed. supplier-shop passes completely. orders fails later, at :603: the package step's "Selection summary" complementary is not found. Sent to B. One SSH copy attempt timed out and was retried; the copied contexts are verified.
- **rerun38i/38j** (orders alone): 38i failed on an unscoped `getByRole("status")`, which also matched the site-wide toast announcer (intended), so the test was outdated. **38j passes on desktop and mobile** (05:21–05:23 UTC). Every build-38 server failure is resolved. Product defects found and fixed along the way, each with a regression:
  - the buyer's delivery-section links (including "View account access in chat") left the buyer on Delivery;
  - two `aria-current="page"` links on the admin messages section;
  - the Payment heading never got focus after accepting a quote or buying from the shop;
  - two regions named "Accepted agreement".
  Everything else was outdated tests. B is cleared to write build 39; then round 36 and a full server run on build 39.
- **Build 39 full server run, desktop** (snapshot39 c7505691…, 05:26–05:47 UTC): **1 failed / 779 passed / 31 skipped.** The single failure is home.spec:393, whose full-scroll transfer capture was incomplete. Its evidence records one `429` on a discovery read for a persisted fixture game; the qualification backend has accumulated many games and hits its rate limit. This is the same environmental cause as build 34's mobile home:393, not a product failure. Measured document and resource transfer was 430,500 bytes. Follow-up, not blocking: the homepage makes one discovery request per game, so a catalogue with many games will meet the same limit.
- **Build 39 full server run, mobile** (to 06:07 UTC): **1 failed / 671 passed / 139 skipped.** The single failure is home.spec:393, from the same discovery-read `429` as desktop (environmental). Build 39 is the first full run whose only failure on both projects is that rate-limited fixture read; every product journey passed. B's build-40 changes (AK1 and the customer ?section= sweep, the stricter return-channel allowlist) are not in this run and need a targeted rerun.
- **rerun40 blocked by stale scanner definitions** (08:05 UTC 28 Nov, snapshot40 8217d4e2…). `TestScannerFixtureReadiness` refused after three bounded reloads with "scanner definitions stale", before any browser test ran.
  - freshclam (08:12 UTC) reports the databases up to date at daily 28194, built 25 Nov 06:26 UTC. Public DNS `current.cvd.clamav.net` confirms 28194 is still the current upstream daily.
  - The application refuses scans when definitions are older than 72 h (`internal/media/scanner.go`), and the age is now about 74 h. So this is an upstream ClamAV publishing gap, not our fixture or code. The freshness check must not be relaxed.
  - **Possible live impact:** production gets its definitions from the same source, so live upload scans (seller screenshots and videos, staff media, proofs) are probably being refused now. A read-only check of the production scanner container was blocked by the session's permission policy and was not attempted another way. The owner needs to decide.
- **Live scanner check** (owner approved "Yes, check it"; read-only, 09:17 UTC 28 Nov):
  - The production scanner reports `ClamAV 1.5.3/28194/Wed Nov 25 06:26:59 2026`, so its definitions are about 75 h old.
  - The application's 72 h limit was crossed at about 06:27 UTC today. Since then every live upload scan returns "scanner definitions stale" and the upload is refused, failing closed.
  - The api and worker logs for the last 24 h contain no "scanner definitions stale" line. Either no upload has been tried since 06:27 UTC, or that error isn't logged verbatim. Actual customer impact is not established.
  - The scanner container itself is healthy, and freshclam reports up to date. The cause is the upstream ClamAV publishing gap (current daily still 28194). Nothing was changed on production.
- **Scanner limit raised (owner: "raise the 72 hour limit", 28 Nov):** `media.MaxDefinitionAge` is 7 days (`backend/internal/media/scanner.go`), with a new test case showing 4-day-old definitions are accepted while older than the limit is still refused. The deployment doc `production/config/data-services.md` is updated. Local `go vet` (including integration tags) and `go test -race ./internal/media` pass. golangci-lint was not run locally: the installed binary is too old for Go 1.27.4, so the server and CI run it. The change is in the working tree for the redesign release and in rerun40b on the server.
  - **Not live.** Production is `ca30a47`. Local `main` has 6 unpushed redesign commits, so a hotfix commit on `main` would push the redesign with it. A standalone hotfix needs a separate checkout from `origin/main` (e0574a2a). The rules allow that only with the owner's say-so. It then needs the normal hook, CI, signed images, preflight and an exact deployment approval.
- **rerun40b** (snapshot40 plus the 7-day scanner limit, the same eight specs, 09:31–09:43 UTC): **desktop 40 passed / 0 failed; mobile 40 passed / 0 failed.** Scanner readiness passes. Every spec touching build 40's changes (shop-purchase, shop, supplier-shop, fulfillment, orders, support, identity, payments) passes on both projects.
- **SCANNER238 hotfix delivered** (28 Nov, live since 12:31 UTC): signed `95134a46` replaces `ca30a47`. It raises the scanner definition limit to 7 days and pins patched base packages in four images. Records were pushed as `a52934f`. **`origin/main` is now `a52934f`, so local `main` (the 6 unpushed redesign commits plus the working tree) must be rebased onto it before the redesign commit.** The working tree already has the identical scanner change; the frontend, scanner and gateway image pins must come in through the rebase. There were about 3 minutes of downtime (12:28–12:31 UTC) from a Cloudflare-blocked release smoke; see `docs/scanner-definition-age-2026-11-28.md` on main.
- **Rebase check** (28 Nov): local `main` 427ba50f against `origin/main` a52934f6 (merge-base e0574a2a). Only `AGENTS.md` overlaps; keep both entries. The four scanner-limit files in the working tree are byte-identical to the hotfix. The three Dockerfiles (with the PAM/zstd, OpenSSL and libxml2 pins) and two docs are untouched by the redesign and apply cleanly.
- **Build 41 full server run, desktop** (snapshot41 dc1d8b62…, 15:09–15:32 UTC): **780 passed / 0 failed / 31 skipped**, the first full desktop run with no browser failure (home:393 passed too). The exit code 1 comes from the Go harness teardown `TestBrowserEnvironment: browser tests did not stop environment`, which has appeared in every full run since build 34 (1–2 per run). It is a harness timeout on this host, not a browser test. The scanner readiness passed on the fixture's 3-day-old definitions with the 7-day limit. Mobile running.
- **Build 41 full server run, mobile** (to 15:53 UTC): **672 passed / 0 failed / 139 skipped**. The exit code again comes only from the known harness teardown. Build 41 is the first fully clean full run on both projects (780 + 672).
- **Build 42 full server run, desktop** (snapshot42 3d5164f4…, 15:56–16:18 UTC): **780 passed / 0 failed / 31 skipped**. The exit code comes only from the known harness teardown. Mobile running. Build 43 (AL1, shared route-focus) will get the final full run.
- **Network outage (28 Nov evening):** five reviewer sessions ended with API errors and were asked to resume round 40. The first snapshot43 upload was truncated (32.9 MB, hash mismatch) and the run never started; the server source was untouched. A resumable rsync then delivered snapshot43 (f1f7b20c…, hash verified), and the **build 43 full server run** started (compiled 19:21 UTC).
- **Build 42 mobile failures resolved as environment.** Both came from the test host's network dropping in-flight requests (`net::ERR_NETWORK_CHANGED`, about 9 minutes apart). rank-goal:905: the fixture app never mounted (102/261 requests failed). shop-purchase:97: the record's lazy route module failed, React Router reloaded the list, and `toBeHidden` passed on the wrong page. Neither reached build 42's changed code; rank-goal passes 10/10 on private build 43. Test-only strengthening requested: assert the record URL after the click.
- **Build 43 full server run, desktop** (snapshot43 f1f7b20c…, 19:21–19:43 UTC): **780 passed / 0 failed / 31 skipped**. The exit code comes only from the known harness teardown. Mobile running.
- **Build 43 full server run, mobile** (to 20:05 UTC): 670 passed / 2 failed / 139 skipped. Both match known environment patterns:
  - home:393: one 429 on a fixture discovery read, as in builds 34 and 39;
  - support:17: 11× 502 from the loopback proxy on one admin conversation GET, with no backend panic logged. It passes on build-43 desktop and on build-41/42 mobile, and build 43 doesn't touch that code.
  rerun43 started: B's four tightened specs (shop-purchase, submissions, account, identity) plus support and home, alone on build 43's product code (tests-rerun43 55922ce8…).
- **rerun43** (20:06–20:12 UTC): **desktop 29/29 and mobile 29/29 pass.** This covers B's four tightened specs plus support and home, alone on build 43's product code.
- **Qualification complete for build 43.**
  - Round 40 is unanimous: A and all seven reviewers AGREE.
  - Full persisted server run: desktop 780/0. Mobile's two environment failures both pass when rerun alone.
- **Next, needs the owner:**
  1. Rebase local `main` onto `origin/main` a52934f6. `AGENTS.md` needs a hand merge; everything else applies cleanly.
  2. Commit only the "In" list through the normal hook.
  3. Push, exact CI, signed images and preflight, using the release-helper pitfalls in memory.
  4. The exact deployment decision.
  Open choice: commit the out-of-scope server records (`loadtest/**`, `production/*.md`, `docs/server-*.md`) separately, or leave them out.
