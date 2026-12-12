# RANK261: closed games' ranks shown greyed (12 December 2026)

## Request

The owner told the coordinating session "let the releaser do the release now" for `main` `5f0d5546`, and that session relayed it. The release session's permission check would not activate production on a relayed instruction, so the owner approved the activation directly in the release session: "Approve activation". Both are consumed.

HERO260's backup acceptance ("Release now") covered that activation only. It was not carried forward and not asked for again: this release changes no schema and no data.

## What it carries

`main` `5f0d5546389084e5e647b875bbbc805979f82168`, every change merged since HERO260 (`d847b4b7`):

| Card | PR | Change |
|---|---|---|
| #548 | #551 | The five games that are not open yet show their rank choosers greyed and disabled on the homepage, with no price and no order path. LoL, Dota 2, VALORANT and Wild Rift draw a price-free ladder from their shipped rank art (`home/tool-view.ts` `ladderView`, `home/slot.tsx` `GreyedTool`). Wild Rift's greyed tier row is an even grid that no longer scrolls or takes focus. Greyed controls show `cursor: not-allowed`. No new strings. |
| — | #547 | The HERO260 release record (`AGENTS.md`, `docs/`). |

**Owner decisions carried (card #548):** the VALORANT greyed badges and the LoL phone readout show the ladder's two ends as still decoration (`DESIGN.md` §10.3). The owner approved the preview: "approved, yes to 3 and 4, and 1 and 2 is ok no need extra work".

Frontend only. Schema 64 is unchanged, with no migration since HERO260.

## Release

| Item | Value |
|---|---|
| Live commit | `5f0d5546389084e5e647b875bbbc805979f82168`, signed, schema 64 unchanged, no migration |
| Previous | `d847b4b7` (HERO260), retained |
| CI | File tree `1be6bd6e`, `main` run `49014597694` passed; branch run `48982261896` on `5094494a` passed |
| Image build and scans | `49015292931` passed. All five images scan at 0 HIGH/CRITICAL (Trivy 0.74.0). |
| Steps that passed | Signature verified (manifest `6dac7209…`, base HERO260 manifest `d50fd0fc…`); all five images pulled with no credential persisted; preflight at 19:27 UTC (candidate config, readiness and dependencies, plus the live binary's own dependency probe); dry smoke against live, pinned to the origin with the shipped titles; first-attempt activation 19:28:17 to 19:29:09 UTC (22:58 to 22:59 Tehran); release-state `deployed_verified`; runtime verification |
| Smoke | The release smoke, then `language_smoke` (200) |
| Backup | No pre-release backup (standing pause, 3 November 2026). See below. `BACKUP_JOB_RELEASE_COMMIT` is now `5f0d5546` in both env files, the media pointer is `5f0d5546`, and the serialization drop-in is unchanged (next run 20:30 UTC). |
| Rollback | Unqualified; a forward fix may be required. Never migrate down. |

The kit is `.cache/rank261-release/`, derived from HERO260's. The migration steps were switched back to the unchanged-schema form AUDIT259 used, now at schema 64: an empty-plan check in place of `migrate up`, and candidate readiness and dependencies probed in the preflight. Nothing else changed beyond rebinding to this target.

## Backups are still broken

- Every scheduled backup since 11 December 00:45 UTC has failed: **11 runs**, the latest at 16:45:03 UTC on 12 December. The backup-job status file reads `failed`, with code `backup_job_failed`.
- Retention also failed at 05:08 UTC on 12 December.
- The last good backup is 10 December 20:34:37 UTC of `9e3a1f63`, and its restore is untested.
- **Correction:** the HERO260 record says 11 failures by 08:45 UTC. The server journal shows 9 by then: 6 on 11 December and 3 on 12 December up to 08:45.
- #542's server steps are not done, and the card stays open.

## Live check (headless Chromium and curl, read-only)

- **#548 (`greyed-check.mjs`):** checked for Valorant, League of Legends, Dota 2, Wild Rift and World of Warcraft, in English at 1440 and 390 px and in Arabic at 390 px. Every one answers 200.
  - Every greyed region has `grayscale(1)`, and every control inside it is `:disabled`: 3, 16, 11, 13 and 2 controls.
  - No element in a greyed region scrolls or shows a hand cursor, and no page overflows sideways.
  - Under HERO260, the same pages showed hand cursors in the greyed tools (18, 10 and 1, in League of Legends, Dota 2 and World of Warcraft). The first "enabled control" count in that baseline read the element's own `disabled` property, which ignores a disabled `fieldset`. It was replaced by `:disabled` and is not used as evidence.
  - The default stage (Mobile Legends) has no greyed region.
  - In Arabic at 390 px, Wild Rift's ten tiers sit in a two-column grid with the RTL text in place.
- **Compression:** `/`, `/ar` and `/games/mobile-legends` answer 200 through Cloudflare with gzip and with zstd.
- **Navigation:** the navigation check passes in English, Russian and Arabic. The admin and Pro sign-in pages answer 200 with no console error. The one console error on storefront pages is the Cloudflare analytics script, refused from this network, as before.
- **Services:** 13 are running. admin, api, gateway, mailserver, scanner, storefront, webmail and worker are healthy, and the data tier is running. The running storefront digest matches the signed manifest.
- **Other containers:** the server also runs older `playora-redesign31-*` containers, 2 weeks up, whose scanner is unhealthy. They are not part of the production project and this release did not touch them.

## Not covered

Real catalog data for the closed games, Safari, Firefox, real devices, screen readers, forced colours, "Animated scenes: Off" and the account Reduce motion setting signed in, signed-in live journeys, and any restore.
