# CREDIT263: wallet credits and refunds, live (26 December 2026)

## Request

Two messages from the owner, both typed in the release session on 26 December 2026. Both are consumed.

1. "Yes, read the two row counts on the live server." and, for the preparation on the server:

   > I approve preparing 1e3a0e86ed2850ae85cf81eb1f9d0cb14f005748 on the server: copy the files, load the images and the SQL client, and run the checks. The site keeps running.
   > I accept, for this release only, the findings without a fix: CVE-2026-116587, CVE-2026-116585 and CVE-2026-116586 in the gateway, and CVE-2023-45853, CVE-2026-146838, CVE-2026-91094, CVE-2026-41992, CVE-2026-54369, CVE-2026-16742, CVE-2025-69720 and CVE-2026-9538 in the website's system packages.

2. "Activate now", to the question "Activate 1e3a0e86 now, with the backup of 25 December, 15:40 as the only way back?"

## What it carries

`main` `1e3a0e86ed2850ae85cf81eb1f9d0cb14f005748`, every change merged since DESIGN262 (`0dc33b8c`). Cards, with their pull requests:

- **Wallet:** #17 (PRs 1144, 1147), staff credit top-ups that did not match and take refunded ones back; #1076 with #1139 (1146), the owner approves pay for orders paid with granted credit.
- **Pages:** #1126 (1136), the way back on sign-in; #1125 (1132), no Pause buttons on moving pictures; #1114 (1140), the article page's promoted item without its picture; #1080 (1133), the privacy export shows order events like the order page.
- **Speed:** #1056 (1131), #1057 (1129), #1061 (1130).
- **Checks and tools:** #1033 (1135), #1034 (1053), #1036 (1102); #1149 (1150), `db migrate` waits up to 2 minutes instead of 10 seconds.
- **Database:** forward-only migrations 70 `notification_indexes` and 71 `wallet_topup_credits`.

## Release

| Item | Value |
|---|---|
| Live commit | `1e3a0e86ed2850ae85cf81eb1f9d0cb14f005748`, signed, schema 71 |
| Previous | `0dc33b8c` (DESIGN262), schema 69. It does not start at schema 71. |
| CI | File tree `6883bff4`. All jobs passed in run `51852494543`; the `main` run `51853452176` points to it. |
| Image build and scans | `51853754645` passed. No HIGH/CRITICAL finding that has a fix; the HIGH/CRITICAL findings without one are the nine among those the owner accepted. The scan was repeated on the day of the release. |
| Steps that passed | Signature verified (manifest `8c4163b8…`); all 22 staged files match; five images pulled, no credential persisted; the SQL client for a repair answered on the server; preflight and dry smoke at 01:42 Tehran; first-attempt activation 02:08 to 02:10 Tehran; release-state `deployed_verified` |
| Downtime | About 65 seconds, measured from outside: the first failed answer at 02:09:03 and the first good one at 02:10:08 Tehran |
| Row counts before | 996,178 `payment_observations`, 179 `notifications` |
| Migrations | 70 in 22.8 s, 71 in 2.4 s, container start included. Each ran as its own command. |
| Smoke | The release smoke, then `language_smoke` (200) |
| SQL position (#271) | `471397397870149632`, recorded just before the migrations. The SQL log backup has passed it. Restoring to such a position is not built yet. |
| Backup | The last scheduled backup finished on 25 December at 15:40 Tehran, while the version before DESIGN262 was live. No separate pre-release backup (standing pause). No current backup has been restored as a test. `BACKUP_JOB_RELEASE_COMMIT` is now `1e3a0e86`; both backup timers are active and their drop-ins are unchanged. |
| Rollback | None across the migrations; a forward fix may be required. Never migrate down. |

**Migration 70 was slow although the table is small.** Its two index builds took 22.8 s with 179 rows. The rehearsal saw one such slow build (33.8 s) for a reason that is not known. Plan for it in every release that adds an index.

## Terms

Before the release the owner had two sentences published, now live as `playora-terms-2026-12-26-overpaid-topups`: section 8 on refunded top-ups and section 9 on overpaid ones. The release scripts checked the section 8 sentence on the live page right before the stop.

## The first build was not used

A build of `61a1d1dd` (run `51842698774`) was signed but never went to the server. Its migration tool dropped every statement after 10 seconds, and migration 71 failed in the rehearsal at 3.2 million rows. #1149 fixed that, and everything was built and rehearsed again: 70 in 5.4 s on 248,000 rows and 71 in 25.9 s on 4,096,000 rows, plus the repair of both migrations when they stop halfway.

## Live check (headless Chromium and curl, read-only)

- The homepage answers 200 with a translated title in all seven languages. The games, accounts, reviews, shop and terms pages, the admin and Pro hosts, the health check and the sitemap answer 200.
- In-site navigation (games, Mobile Legends, shop) passes in English, Russian and Arabic, without a full page load.
- All six games' homepage views answer 200 with no page error.
- All services run and none restarted. The API, website, admin, gateway, scanner and database logged no error in the minutes after the start.
- The worker logs "outgoing discovery requires attention" every minute, as it has since October (#278).
- The one console error on storefront pages is a refused connection from this network, as before.

## Not covered

- Signed-in journeys on live, so the new staff wallet pages and the owner's pay approval were not opened there; the real NOWPayments service; a real sign-in code by email.
- Safari, Firefox, real devices, screen readers, native speakers, and any restore.
- The wide database run for #17 part 2 passed just before one constant was renamed. The query did not change, and the unit tests passed afterwards.

The kit is `.cache/credit263-release/`. The next kit starts from schema 71.
