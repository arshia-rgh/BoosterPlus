# HERO260: homepage game heroes, schema 64 (12 December 2026)

## Request

Three owner instructions, typed in the coordinating Claude session and relayed to the release manager. Each covered one release:

1. "ok let the releaser do a release now", for `main` `1a4c6057`. It was used up when image build `48928241865` failed its storefront scan (10 HIGH in util-linux and glibc; card #539).
2. "after merge, release do realease", for `b17dd5dc` after #539 merged. It was used up when image build `48935283352` failed its gateway scan (`klauspost/compress` v1.18.7 in Caddy, CVE-2026-116591; card #541).
3. "let the releaser do the release now", for `d847b4b7`. This is the release that went live.

Backups had been failing since 11 December (see Backup below), so the coordinating session held activation and asked the owner: "Fix backups first, or release now and accept the 10 December restore point?" It explained that a restore after failed migrations could lose orders and wallet activity since 10 December. **The owner's answer: "Release now".** That acceptance covers only this HERO260 activation of `d847b4b7`, with the 10 December 20:34 UTC backup as the only verified restore point. It is recorded in the server's `deployment-authorization.json`, whose hash is in the release decision file.

The release manager's session then refused to activate on a relayed instruction alone. The owner approved the activation directly in that session ("Approve activation"). All four instructions are consumed.

## What it carries

`main` `d847b4b78da8686b86680f82c560be305ec21c1c`, with all 33 cards merged since AUDIT259 (`9e3a1f63`):

| Card | PR | Change |
|---|---|---|
| #14 | #451 | The dev server shows language-prefixed pages; seven-language journeys |
| #115 | #479 | News list: newest first, no hole beside the lead story, covers fill their cards |
| #150 | #534 | Staff tables: server-side sorting, a waiting-time column, names without UUIDs (migration 64) |
| #318 | #441 | Every API 500, panic and webhook rejection is logged with its route and cause |
| #320 | #446 | A few job loops in the one worker, so sign-in mail never waits |
| #344 | #443 | Staff, supplier and booster code kept out of customer bundles |
| #370 | #454 | One game-availability classifier for home, `/games` and the Games menu |
| #371 | #455 | Owner-set game order and the live game state in the catalog editor (migration 61) |
| #372 | #452 | Game availability wording and homepage copy in seven languages |
| #374 | #475 | Game art identity kit, with art approval stored as catalog data (migration 62) |
| #384 | #495 | Home shows real prices, published promises and an ending below the hero |
| #421 | #439 | The 13 red integration tests fixed |
| #422 | #448 | Forward-only migration rollbacks refused in Go before the journal write |
| #444 | #447 | Unpaid shared supplier-routing checkouts expire |
| #456 | #481 | Homepage game switcher: shell, tool slot, greyed tool and header rule |
| #457 | #477 | Configurator ladder: ranks, art and divisions per game |
| #458 | #492 | Catalog: numeric climbs and numeric-difference pricing |
| #459 | #472 | The game bar lists only a game's open services |
| #460 | #494 | Mobile Legends hero: refined climb and its greyed state |
| #461 | #517 | Dota 2 hero: the medal board |
| #462 | #515 | League of Legends hero: the ranked column |
| #463 | #516 | VALORANT hero: rank and RR |
| #464 | #513 | Wild Rift hero: the thumb climb |
| #465 | #518 | World of Warcraft hero: the content board |
| #466 | #490 | Homepage game-key use counted per game on the server (migration 63) |
| #476 | #484 | Mobile Legends catalog picture replaced with official game art |
| #511 | #512 | Go 1.27.5 |
| #525 | #533 | The chosen homepage pictures for five games |
| #526 | #531 | Staff chat shows who sent each message |
| #527 | #532 | Staff customer profile page |
| #539 | #540 | Storefront image: util-linux `2.38.1-5+deb12u4` and glibc `2.36-9+deb12u15` pinned |
| #541 | #544 | Gateway image: `klauspost/compress` v1.20.2 in the Caddy build |
| #542 | #545 | Backup timeouts in the repository only (full snapshot 45 min, `TimeoutStartSec` 110 min, alert at 110 min). **Its server steps are not done, and the card stays open.** |

Schema 60 to 64, through four forward-only migrations: `000061_game_display_order`, `000062_game_art_approved`, `000063_home_game_views`, `000064_state_changed_at`. Each Down refuses to run.

## Owner decisions carried by this release

- **Game hero art and motion (11 December 2026, `DESIGN.md` §15.15).** Each game hero uses one main image (current publisher art) for the header and the hub, and the publisher's original rank images. Each may have its own motion and pointer reaction, chosen by a designer, within the hard rules: nothing moves near money, reduced motion is honoured, anything longer than 5 seconds has a Pause. Each game's homepage picture is separate, written as a prompt by its card and supplied by the owner.
- **#525: Krea exception and licence (12 December 2026).** "yes to both, allow the exception and accept the licence". The five Krea pictures (model `google/nano-banana-3`) are an exception to "Generated art is never used for a publisher's game", for these five only. Krea's Terms of Use and Google's Gemini API terms are accepted for use on playoragames.com. The byte ceilings are on card #525 and in `docs/game-art-kit.md`: lol-1920, valorant-1920 and wow-1600 at 180,000 bytes; lol-960, valorant-960 and wow-800 at 90,000.
- **League of Legends tool budget (12 December 2026).** "go with 4,352". `tool-league-of-legends` may be up to 4,352 bytes gzip, a per-file override of the 4,096-byte homepage budget in `check-home-budget.mjs`. Follow-up card #536 (open) removes the fragility.

## Release

| Item | Value |
|---|---|
| Live commit | `d847b4b78da8686b86680f82c560be305ec21c1c`, signed, schema 64 (migrations 61–64 applied) |
| Previous | `9e3a1f63` (AUDIT259), retained |
| CI | File tree `1c2cb0ce`. The build picked `main` run `48949758152`, which skipped on a tree match; PR #544's head run `48948348167` (`8d541fe0`) ran the tree, repository, backend and frontend areas in full. |
| Image build and scans | `48950325798` passed: all five images at 0 HIGH/CRITICAL. Failed builds kept as evidence: `48928241865` (storefront, `1a4c6057`) and `48935283352` (gateway, `b17dd5dc`). |
| Signature | Verified against the trusted key; manifest sha256 `d50fd0fc1db88ac44e62ce6a06fac51c6d108e158d75a1573dfc97aba2f639a4` |
| Migration plan | Identical to files 61–64 (each Up plus its refusing Down); no `DROP`. Its hash was bound in preflight and checked again before `migrate up`. |
| Preflight | Passed at 10:30 UTC: isolated config validation, candidate "supported schema: 64", live at 60 with exactly 61–64 pending, live dependency probe. Two earlier passes expired or were set aside (below). |
| Dry smoke | Passed against live at 08:47 UTC, with the proxied name pinned to the origin and the shipped titles |
| Activation | First attempt, 10:30:56 to 10:32:18 UTC (14:00 to 14:02 Tehran): `migrate up` 61–64, schema 64 verified, readiness, release smoke, `language_smoke` (200). Release state `deployed_verified`. |
| Rollback | Unqualified; a forward fix may be required. Never migrate down. |

Kit: `.cache/hero260-release/`, derived from AUDIT259's. Changes:
- `kit/common.py` checks schema 60 → 64 and the pending plan.
- `preflight.py` runs the candidate's readiness checks after migration only, because `database.Ready` refuses schema 60.
- `activate.py` checks the plan hash before `migrate up`, then schema 64 and readiness.

Kit faults found during this run and fixed in the kit only:
- `pull-image.py` still asserted schema 60.
- The plan check expected `ADD COLUMN state_changed_at` once, but 000064 adds it to both `orders` and `conversations`.

Other stops on the way, all kept as evidence:
- The first image pulls failed because the Mac's `gh` login had lost `read:packages`; the owner refreshed it.
- The 08:45 preflight passed but expired (one hour) while activation waited for approval.

## Backup

- **Before the release:** no pre-release backup was taken (standing pause, 3 November 2026).
- **Scheduled backups have failed since 11 December.**
  - `playora-backup.service` has failed on every run from 11 December 00:45 UTC to 12 December 08:45 UTC: 11 runs in a row, each `backup_job_failed`.
  - The last good backup was uploaded on 10 December at 20:34 UTC, taken on `9e3a1f63`. Its restore is untested.
  - `playora-backup-retention.service` also fails daily: `backup_storage_unavailable` on 10 December, then "Skip retention while recent backups are missing".
- **This release does not fix the backups.**
  - Production backups run from the 1 November tooling copy, not from the release.
  - Card #542's repository change is live, but its server steps have not run.
- **Unchanged by the release:** `BACKUP_JOB_RELEASE_COMMIT` is now `d847b4b7` and the media pointer follows it. The timer and its serialization drop-in are unchanged; the next run is 12:30 UTC.
- **Risk:** the owner accepted the 10 December restore point for this activation ("Release now"). Until backups work, any restore loses everything since then.

## Live check (read-only: headless Chromium, curl)

- **Services:**
  - 13 services are running, and every service with a healthcheck is healthy (admin, api, gateway, mailserver, scanner, storefront, webmail, worker).
  - The data tier is running.
  - The gateway runs the signed digest `d420b84b…`.
- **Gateway compression (#541):**
  - Before activation, the candidate gateway image ran in an isolated container on the server, natively on amd64 with no network. gzip and zstd responses decompressed byte-for-byte to the 7,490-byte test body.
  - After activation, through Cloudflare: `/`, `/ar` and `/games/mobile-legends` return 200 with `content-encoding: gzip` or `zstd`, and both decompress to HTML.
  - After activation, pinned to the origin: the 345,455-byte game page arrives as 104,656 bytes gzip and 101,626 bytes zstd, and both decompress to the full length.
- **Homepage:**
  - The default stage (Mobile Legends) shows its approved art.
  - VALORANT, League of Legends, Dota 2, Wild Rift and World of Warcraft answer 200 with their own heading and no page error, and show the type-only fallback with no hero picture. This is expected: migration 62 approves art for Mobile Legends only, so the other games' art appears once staff turn on art approval in the catalog editor.
- **Custom boost:** from the Arabic home (1440 and 390 px) and the English home, the hero's custom-boost link opens the configurator (`lang="ar"`, `dir="rtl"` in Arabic) with no redirect loop.
- **Navigation:** the NAV257 navigation check passes in English, Russian and Arabic. The admin and Pro sign-in pages answer 200 with no console error.
- **Console:** the one console error on storefront pages is the Cloudflare analytics script refused from this network, as before.

## Maintenance note from #539's review

The storefront and admin images now pin exact Debian package versions (util-linux, glibc, and the earlier PAM, zstd, zlib and perl pins). When Debian publishes newer versions, the old ones leave the mirror and the image build fails until the pins are raised. A failed release build on `apt-get install` therefore needs a pin-raise card first.

## Not covered

- **Not exercised on live:**
  - The staff tables (#150), staff chat sender (#526) and customer profile (#527), signed in.
  - Game order and art approval in the catalog editor, signed in.
  - The homepage game-key counts (#466) read back.
  - Numeric pricing (#458) on a live order.
- **Hero art and motion:** the other five games' hero art on live, which waits for staff art approval, and their pointer motion on live.
- **Restore:** a restore of any backup.
- **#542:** its server steps.
- **Browsers and devices:** Safari, Firefox, real devices, screen readers.
