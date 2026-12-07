# AUDIT259: the first release under the card workflow (7 December 2026)

## Request

The owner said "do release now". The release manager named the `main` commit and its cards, and the owner answered "Yes, release 9e3a1f63". That deployment authority is consumed.

## What it carries

`main` `9e3a1f63e020afb3722bf2f9f78876d8746a21bf`, every card merged since NAV257 (`c9edb897`):

| Card | PR | Change |
|---|---|---|
| #13 | #426 | The custom boost no longer redirects to itself in the six prefixed languages, and order links no longer double the prefix (`routePath` in `app/i18n/locale.ts`; four loaders). `smoke.py` gains `language_smoke`. |
| #145 | #427 | Coupons are held to the staff discount limits (administrators up to 50%, the owner up to 90%) in the API, the admin coupon screen and the CLI; new strings in all seven catalogs. |
| #236 | #433 | Renewal tooling for the private data TLS leaves and the mail certificate (`tls_renewal.py`, `tls_rehearsal.py`, `provision.py`, `monitor.py`). **No certificate was renewed by this release;** the card stays open for the production renewal. |
| #1 | #2 | Card workflow: hooks refuse `main`, CI on branches, release build binds CI by file tree. |
| #429 | #434 | CI runs areas in parallel, on `main` too, and skips areas and trees that already passed. |
| #430 | #431 | A PR merges on green CI without syncing `main`; `main` is qualified once before release. |

Schema 60 is unchanged, with no migration since NAV257.

## Release

| Item | Value |
|---|---|
| Live commit | `9e3a1f63e020afb3722bf2f9f78876d8746a21bf`, signed, schema 60 unchanged, no migration |
| Previous | `c9edb897` (NAV257), retained |
| CI | File tree `743ce1e7`. The build picked `main` run `47722021017`, which skipped every check because branch run `47719334951` (`c91e2ab0`, same tree) had passed with the frontend, backend and repository areas run in full. |
| Image build and scans | `47801180279` passed |
| Steps that passed | Signatures, image pulls, preflight, dry smoke against live, first-attempt activation (10:46:26 to 10:47:34 UTC, 14:16 to 14:17 Tehran), release-state `deployed_verified`, runtime verification |
| Smoke | The shipped-title override with the proxied name pinned to the origin, then `language_smoke` after activation only (`/ar/games/mobile-legends/boosting/custom` answered 200). It cannot run before activation, because the previous release still self-redirects. |
| Backup | No pre-release backup (standing pause, 3 November 2026). The last good scheduled backup is the 08:30 UTC run of `c9edb897`, finished 09:03 UTC, with its restore untested. `BACKUP_JOB_RELEASE_COMMIT` is now `9e3a1f63`; the timer and its serialization drop-in are unchanged (next run 12:30 UTC). |
| Rollback | Unqualified; a forward fix may be required. Never migrate down. |

The kit is `.cache/audit259-release/`, derived from NAV257's. Changes: `build.py` and `download-sign.py` find the CI run by file tree and read `quality_run` from the built manifest; `build.py` reads `origin/main`, not the shared checkout's local `main`; `activate.py` runs a copy of the target's `language_smoke` after `release.execute`, because the server's stable 99f60bd `smoke.py` has no such function.

## Live check (headless Chromium and curl, read-only)

- The custom boost answers 200 in all seven languages through Cloudflare. `/zh-Hans/…` gives one 301 to `/zh-hans/…`, the canonical prefix, as before.
- From the Arabic home (1440 and 390 px) and the English home, the hero's custom-boost link opens the configurator (`lang="ar"`, `dir="rtl"` in Arabic) with no redirect.
- **The click makes two identical `.data` requests, both 200, in Arabic and English.** It is not a loop, but card #13 asks for one, so that box stays unticked and the card stays open.
- The NAV257 navigation check (Games, Mobile Legends, Shop in English, Russian and Arabic) passes: the bar shows, page data carries no root data, and each shop page reads the same as its server render. The admin and Pro sign-in pages answer 200 with no console error.
- The one console error on storefront pages is the Cloudflare analytics script refused from this network, as in NAV257.
- Eight application services are healthy, and the data tier is running.
- The Arabic configurator's h1 and lead ("Custom rank boost") are authored service content in English, an open item since I18N248.

## Not covered

The coupon limits signed in as an administrator or the owner (#145) on live; #236's production renewal, schedule and mail certificate; #429's `main` area markers; the admin and booster apps signed in; Safari, Firefox, real devices, screen readers, signed-in live journeys.
