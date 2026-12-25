# DESIGN262: the redesign, live (25 December 2026)

## Request

Two messages from the owner, both typed in the release session. Both are consumed.

1. About 14:28 Tehran, for the build, the preparation on the server and the checks:

   > I approve the release of 0dc33b8c9263a297352fd9c30b7f9e1207d40e20: build it, prepare it on the server and run the checks.
   > I accept, for this release only, the findings without a fix: CVE-2026-116587, CVE-2026-116585 and CVE-2026-116586 in the gateway, and CVE-2023-45853, CVE-2026-146838, CVE-2026-91094, CVE-2026-41992, CVE-2026-54369, CVE-2026-16742, CVE-2025-69720 and CVE-2026-9538 in the website's system packages.
   > Database restart for #626 during this release: yes.

2. About 16:14 Tehran, "Activate now", to the question "Activate 0dc33b8c now, with the backup of 25 December, 15:40 Tehran, as the only way back?"

## What it carries

`main` `0dc33b8c9263a297352fd9c30b7f9e1207d40e20`, every change merged since RANK261 (`5f0d5546`): 171 pull requests for 168 cards. The full card list is in the comment of 25 December on card #1067.

- **The redesign** to the approved canvas (#554 to #574 and their follow-ups): storefront, customer account, booster and staff pages.
- **Database:** forward-only migrations 65 `account_preferences`, 66 `wallet_settings_updated_at`, 67 `session_device`, 68 `ownership_statement`, 69 `availability_matches`.
- **Backup and restore scripts** that stay below the storage provider's request limit (#931).
- **Request handling** between the gateway, the website and the API (#1122), and newer Caddy and Node versions.
- **TiDB cache limit** of 128 MB (#626), installed while the applications were stopped.

## Release

| Item | Value |
|---|---|
| Live commit | `0dc33b8c9263a297352fd9c30b7f9e1207d40e20`, signed, schema 69 |
| Previous | `5f0d5546` (RANK261), schema 64. It does not start at schema 69. |
| CI | File tree `8773320d`. All jobs passed in run `51765061566`; the `main` run `51767396720` points to it. |
| Image build and scans | `51774227572` passed. No HIGH/CRITICAL finding that has a fix; the HIGH/CRITICAL findings without one are all among those the owner accepted. |
| Steps that passed | Signature verified (manifest `1126954b…`); all 22 staged files match; five images pulled, no credential persisted; an early preflight and dry smoke at 14:38, repeated after the backup at 15:41 Tehran; first-attempt activation 16:15 to 16:16 Tehran; release-state `deployed_verified` |
| Downtime | Applications stopped at 12:45:22 UTC and the new gateway started at 12:46:05 UTC: about 45 seconds, the database restart included. Measured from the server's records, not from outside. |
| Migrations | 65 to 69 applied in 1.2 s |
| Smoke | The release smoke, then `language_smoke` (200) |
| SQL position (#271) | `471388060887285760`, recorded just before the migrations. The SQL log backup has passed it. Restoring to such a position is not built yet. |
| Backup | The scheduled backup of 15:00 Tehran finished at 15:40 (12:10:32 UTC) without errors and holds the data as of 15:36. No separate pre-release backup (standing pause). No current backup has been restored as a test. `BACKUP_JOB_RELEASE_COMMIT` is now `0dc33b8c`. |
| Rollback | None across the migrations; a forward fix may be required. Never migrate down. |

## Gateway file on the server

A release does not replace the mounted gateway file `/srv/playora/releases/99f60bd/source/production/gateway/Caddyfile`. Since 13:23 Tehran on 25 December, with the owner's own yes, it is the file of this commit: sha256 `350c4c1d…`, no longer the 99f60bd version (`e6f94562…`). The kit checks this file and what the running gateway sees, before and after the start. The next kit must keep that check and take the new checksum if the file changes.

## Live check (headless Chromium and curl, read-only)

- The homepage answers 200 with a translated title in all seven languages. The games, accounts and reviews pages, the admin and Pro hosts, the health check and the sitemap answer 200.
- In-site navigation (games, Mobile Legends, shop) passes in English, Russian and Arabic, without a full page load.
- All six games' homepage views answer 200 with no page error. Only Mobile Legends shows its picture: the other five have no approved art yet (staff approve it per game in the admin).
- All services run and none restarted. The API, website, admin, gateway and database logged no error in the minutes after the start.
- The worker logs "outgoing discovery requires attention" every minute, as it has since October (#278). That code did not change.
- The one console error on storefront pages is the Cloudflare analytics script, refused from this network, as before.

## Shop terms after the release (#171)

At 17:44 Tehran on 25 December the live shop's old refund and fee texts were replaced, following `docs/shop-update-terms-2026-12-24.md`. The owner saw the full list and the new texts, then answered in the release session: "Yes, change the refund, fee and review texts on exactly these 139 products." This approval is consumed.

- Report before: 139 published Mobile Legends products to change, templates 86 Diamonds, Twilight Pass and Weekly Diamond Pass (all Global) among them; nothing skipped, unsupported or with other wording. The list was the same right before the run.
- Run (operator `owner-design262-shop-terms-2026-12-25`): 139 changed, 0 skipped. All 139 got the new refund and fee texts, and 134 also a review text; five already had it.
- Report after: 0 left to change.
- Public shop, all pages before and after: the same 139 products with the approved texts. Only the three texts, the version and the publication ID differ; prices and availability are unchanged.
- Not checked: that a new automated product copies the new texts (next automation run), and an older order's terms on live. Integration tests cover both.

## Not covered

Signed-in journeys on live, a real sign-in code by email, Safari, Firefox, real devices, screen readers, and any restore. The list of known failing browser tests is on #412.

The kit is `.cache/design262-release/`. The next kit starts from schema 69.
