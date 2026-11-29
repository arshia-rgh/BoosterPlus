# REDESIGN43 release (29 November 2026)

The Portal redesign, build 43, is live: signed `64f61975ea220a1e15763ecdf6fcbb3d18cae89e`, on top of SCANNER238 `95134a46f1629b5d85ed5969a75d151a8067c195`, at unchanged schema 60 with no migration.

## Authority

The owner replied "Yes, deploy 64f61975" to the exact release decision with these recovery limits: no pre-release backup (standing pause), application rollback unqualified, forward fix may be required, never migrate down. The approval is consumed. The first preflight (21:53 UTC, 28 November) had expired when the reply arrived; it was archived unchanged and a fresh preflight against the same signed bundle passed at 03:19 UTC before the authorization was recorded.

## Checks that passed

- Exact CI 46191576288 on `64f61975`, image build, scans and signatures.
- Server preflight: candidate dependencies, live binary dependency probe, isolated configuration validation.
- Activation and runtime verification (`deployed_verified` at 03:24:51 UTC): schema 60 unchanged, readiness and dependency checks, eight application services healthy, scheduler manifest and media pointer on `64f6197`.
- Public pages through Cloudflare: `/`, `/games`, `/games/mobile-legends`, admin and Pro sign-in all 200 with the redesigned titles; the live homepage renders the Portal hero with no broken images or 4xx resources.

## Failure kept as evidence

Activation attempt 1 failed its release smoke at `/games` (status 200, expected text missing). The redesign changed three texts the stable smoke checks for: "Find your game." (now "Games — PLAYORA"), "Admin sign-in" (now "Sign in to PLAYORA Admin") and "Booster sign-in" (now "Sign in to PLAYORA Pro"). The release procedure stopped the apps after the failure.

- The candidate apps were started by hand with the candidate manifest to restore the site.
- A dry run of the corrected smoke passed against the live site.
- `activate.py` was amended to pass a smoke with the new page text and otherwise identical checks (status, no-store, nonce CSP, HSTS, forged-proxy 401, portal smoke); `activate-amendment.json` binds its before/after hashes to the preflight.
- The same signed bundle resumed from its `starting` receipt and completed.

Downtime: about 3 to 4 minutes in total, roughly 03:20 to 03:22 UTC and again for under a minute around 03:24 UTC.

**Follow-up:** `production/deploy/smoke.py` in the repository and the stable copy at `/srv/playora/releases/99f60bd/source/production/deploy/smoke.py` still expect the old text. Fix them before the next release, or override the smoke in that release's helper.

## Backups and recovery

No pre-release backup was taken, under the standing pause. The last good backup is 00:42 UTC on 29 November, of `95134a4`; its restore is untested. `95134a4` is retained. Application rollback is unqualified; never migrate down.

## Not covered

Safari, real phones and screen readers; signed-in live journeys; live payments, mail or messages. ClamAV daily definitions are still 28194 (25 November); the 7-day limit leaves about 3 more days before uploads fail closed again.

Evidence: `/srv/playora-qualification/redesign43/release/` (including `activate-attempt1/`, `preflight-attempt1-expired/`, `activate-amendment.json`) and `/srv/playora/releases/64f6197/`; local kit `.cache/redesign-release/`.
