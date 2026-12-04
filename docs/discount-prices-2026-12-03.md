# PRICE245: readable discounted prices (3 December 2026)

## Request

The owner said: "when we add discount to boost package or any other product, the texts will be unreadable and bad, please check yourself, troubleshoot then fix then final complete review and then commit, push and deploy". They then sent a screenshot of the fixed-package price box. In it, "USD 29.00", "You save USD 11.60" and "Discount ends 15 Dec, 23:59" were squeezed into illegible text.

## Cause

`.experience .package-price` sets `letter-spacing: -0.05em` at a font size of about 51 px. Letter-spacing in em is computed to pixels on the parent and then inherited as pixels. Every small line inside the shared `DiscountedPrice` unit therefore drew its 14–16 px text at −2.56 px spacing.

On package, shop and account cards there was a smaller problem. The new-price box kept the legacy 32 px card size while its digits were set to 20 px, so the row did not line up.

## Fix

The fix touches three CSS files:

- `ui/price.css`: `.ui-price` and `.ui-price-lines` set `letter-spacing: normal`, so a parent's spacing no longer reaches them.
- `ui/price-range.css`: `.ui-price-range` does the same.
- `ui/immersive-card.css`: `.ui-price-now` joins the card price rule (`--fs-h3`), so the box matches its digits.

No colour, copy or component changed.

## Required release remediations

The gates found new advisories. Each was fixed; none was accepted.

**Dependency audit (frontend, npm):**

- react-router and `@react-router/*` 8.3.1 → 8.5.3: GHSA-2rq8-3rm6-2w8f and GHSA-qhgm-jj2j-75wj (high), GHSA-mjj8-rxh9-q8f5 (moderate).
- typescript-eslint 8.70.0 → 8.73.0: minimatch GHSA-c859-jr93-m5j4 (moderate). Version 8.74.0 brought eight new lint findings in unrelated files, so 8.73.0, which is also outside the advisory range, is used.
- cross-spawn 7.0.6 → 7.1.2 in the lockfile: GHSA-ghv9-86vm-4v8m (critical; Windows only).
- The minimatch advisory GHSA-g3hv-75wg-m249, accepted by the owner on 31 October, is no longer reported. As that acceptance required, its entry is removed from `frontend/security/audit-acceptance.json`.

**Code changes these updates required:**

- react-router 8.5 moved `loaderData` from `UNSAFE_DataRouterStateContext` to `UNSAFE_DataRouterDataContext`. The two readers (`account/overview.tsx`, `orders/list.tsx`) now use the new context.
- `Link`'s `viewTransition` prop is now marked deprecated in favour of React's `<ViewTransition>`. Stable React 19.2 does not ship that component, so the prop stays, with an inline, commented suppression.
- `scenes/world/objects.ts` uses the structural material cast that the method above it already uses. This satisfies the new `no-unsafe-class-instance-assignment` rule.

**Image scan (release build 47184704537 for `0f33574` stopped on the first finding):**

- Storefront: CVE-2026-85091 in Debian `zlib1g`. Pinned `zlib1g=1:1.2.13.dfsg-1+deb12u1`.
- Scanner and gateway: before the next attempt, a local linux/amd64 build and scan found that Alpine had withdrawn OpenSSL `3.5.9-r1`, and found CVE-2026-140044 in BusyBox.
  - Pinned `libcrypto3`/`libssl3` `3.5.10-r0` in both images.
  - Pinned `busybox`, `busybox-binsh` and `ssl_client` at `1.37.0-r32` (scanner) and `1.37.0-r31` (gateway).

## Review and checks

**Reproduction.** A review-only fixture switch, `MOCK_DISCOUNTS=1` in the untracked mock API, served a 10% discount on every package, shop item and account. The bug was measured as −2.56 px spacing, then shown fixed at 1280 px and 375 px.

**Independent designer review: PASS.**

- Hierarchy holds: the champagne new price is the largest figure, the struck original is secondary, and the badge follows §6.6.
- No overflow at 375 px.
- No new colours.
- Out of scope, for the owner: the badge copy reads "10% off", while §6.6 and §6.8 specify the form "−20%". This copy predates the fix.

**Router upgrade, checked on fixtures:**

- Account overview and its "Start with a game" list.
- The empty orders page, which reads "Browse Mobile Legends".
- Client-side navigation from a game card.
- The admin overview and the booster "Today" page.

**Gates:**

- Commit `0f335746`: the normal full hook ran locally (vuln.go.dev answered 200 from the Mac), including govulncheck "No vulnerabilities found". CI 47181458802 passed.
- Image commit `c9ef58d4`: the normal full hook passed; CI 47189147975 passed; image build 47192363440 passed with all five images scanned clean.
- Signature, server preflight (configuration valid, live binary dependency probe passed) and activation passed on the first attempt.

**Not run:** the full repository suite, Safari, real devices and screen readers.

## Release

- Signed `c9ef58d4f00ad3e2be3468b9e031159c4d01bcdb` has been live since about 20:14 UTC on 3 December 2026 (23:44 Tehran). Schema 60 is unchanged and no migration ran.
- Deployment was under the owner's request above; that approval is consumed.
- Live checks: eight application services are healthy. On `/games/mobile-legends/packages/package_1` the box reads "USD 17.40 · ~~USD 29.00~~ · 40% off / You save USD 11.60 / Discount ends 15 Dec, 23:59", and every line computes `letter-spacing: normal`. All seven discounted package cards on the boosting page also compute normal spacing.
- No pre-release backup was taken, under the standing pause. Rollback is unqualified; never migrate down.
- Kit and evidence:
  - Mac: `.cache/price245-release/`. The failed first build is kept in `attempt1/`.
  - Server: `/srv/playora-qualification/price245/release/`.
  - Manifest: `/srv/playora/releases/c9ef58d/deployment.env`.
