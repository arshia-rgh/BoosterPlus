# NAV257: a click shows it is loading, and carries less (6 December 2026)

## Request

"Ok why when we click on something that it should go to that website we just, get stuck and nothing happens and suddenly that page will open ??? no browser loading and link change untill suddenly changes can you find why?"

After the diagnosis and three proposed fixes (a loading bar; stop re-sending translations on each click; load a link's data on hover), the owner replied "yes do all then deploy". That deployment authority is consumed.

## Cause

A link inside the site does not load a new document. The browser keeps the old page and the old address, fetches the next page's data (`/path.data`) and swaps the page when it arrives. Browsers show no loading for that fetch, and the site showed none either.

Every such click also asked the root route for its data again, which is the whole translation catalog of the next page plus the header navigation: about 90% of `/games.data` and most of the shop's (on the live site the shop's page data was 619 KB before compression, and is 105 KB without it). On a slow link to the server (about 480 ms per round trip from the owner's network) that is several silent seconds. The server itself answered in 0.3 to 0.7 s.

## What changed

Frontend only, in all three portals. No string, image, dependency, API or schema change.

- **Route-change bar.** A 2 px jade bar on the top edge while a navigation is pending: nothing for 300 ms, then it grows to 90% of the width; it is gone when the page arrives. It grows from the right in Arabic, appears at its resting width without growing under OS or account reduced motion, and is hidden from assistive technology. Its stylesheet loads after hydration, so the shared sheet stays at 9,210 of 9,216 bytes. `frontend/app/ui/navigation-progress.tsx` and `.css`; `DESIGN.md` §6.6 and §15.13.
- **Translations stay in the browser.** The root route has a client loader (`frontend/app/i18n/root-data.ts`). On a path change it keeps the root data the browser already has and loads only the catalogs the new page needs and does not have, from hashed static files (`/assets/locale-*.js`, cached for a year). The data request then names the page's own routes (`?_routes=…`) and no longer includes the root. The server is asked for root data again only when the language may have changed, when nothing is held yet, or when a catalog file fails to load.
- The route-to-catalog map moved to `frontend/app/i18n/route-namespaces.ts`, so the browser and the server use one map.
- Catalog chunks are named `assets/locale-*` (`frontend/vite.config.ts`), so the budget check still finds one home script.

## Not added: loading on hover

Tested and dropped. Page data is served `Cache-Control: no-store`, so the browser discards a preloaded copy and fetches it again on the click: the same URL went out twice. Making page data cacheable is a caching change with privacy consequences for signed-in pages and was not made.

## Side effect to know

The storefront build now publishes the interface catalogs of every route family as static files, including the wording of signed-in and staff screens. They hold interface text only: no customer data, prices or settings. The admin and booster builds do the same on their own hosts.

## Release

| Item | Value |
|---|---|
| Live commit | `c9edb897ab796a595736f199ad1b07d6a9749f0b`, signed, schema 60 unchanged, no migration |
| Previous | `e1ca8cc1` (FLOAT256), retained |
| Commit hook | The normal full hook passed in the clean clone: 473 files / 3,720 component tests, 26 server tests, Go and 121 deployment checks |
| CI | `47569283445` passed on attempt 1 |
| Image build and scans | `47573179602` passed |
| Steps that passed | Signatures, image pulls, preflight, dry smoke against live, first-attempt activation (22:01:40 to 22:02:42 UTC on 5 December, 01:31 to 01:32 Tehran on 6 December), release-state `deployed_verified` |
| Smoke | The shipped-title override, with the proxied name pinned to the origin |

## Failures kept

- The local CI watcher stopped on a network reset while CI was still running; `build.py` then refused to dispatch, as it should. Nothing had been dispatched. The wait was repeated with retries.
- Live check run 1, started about 45 seconds after activation, stopped when one click had not changed the address within 20 seconds. The script did not record which click. A single-click trace right after it, and runs 2 and 3 of the full check, passed. The cause is not established. `.cache/nav257-release/live-attempt1/`.
- During development: the hover preload (above), and a first build that failed the home budget check because catalog chunks were named `home-*.js`.

## Live check (headless Chromium, read-only, from the owner's network)

Three clicks in a row (Games, Mobile Legends, Shop) in English at 1440 px, Russian at 1440 px and Arabic at 390 px, before and after the release. One run before and two after (runs 2 and 3), so the times are an indication, not a benchmark; each includes a fixed 0.8 s settle.

| | Before | After |
|---|---|---|
| Bar | none | shows on every click |
| Data request | whole page including root | page routes only (`?_routes=…`, no root) |
| Shop page data, English, uncompressed | 619,233 bytes | 104,824 bytes |
| English clicks | 4.5 s, 1.9 s, 4.8 s | 3.3 to 3.8 s, 1.4 to 1.6 s, 2.4 to 3.6 s |
| Russian clicks | 4.6 s, 2.4 s, 4.4 s | 3.4 to 3.6 s, 1.6 s, 2.1 to 3.8 s |
| Arabic clicks (phone width) | 5.4 s, 6.3 s, 7.6 s | 3.3 to 3.7 s, 1.3 to 1.5 s, 2.1 to 2.6 s |

- After the three clicks, each language's shop page reads the same as a fresh server render of it (title and main text).
- Catalog files answer 200 with `public, max-age=31536000, immutable`, and Cloudflare serves them from its cache after the first request.
- Focus lands on the new page's h1 as before. The Arabic bar grows from the right.
- The admin and Pro sign-in pages load the bar with no console error.
- Eight application services are healthy.
- The one console error on every page is the Cloudflare analytics script being refused from this network, as before.

## What is still slow

The first click to a page family still waits for that page's own data, its code and, once, its catalogs, over a link that costs about half a second per round trip. In one trace the data for `/games` arrived 0.9 s after the click and the page changed later; where the rest goes (the page's code and stylesheet are the likely part) was not measured. This release removes the repeated translations and shows that work is in progress; it does not make the network faster.

## Not covered

- No designer reviewed the bar.
- The admin and booster apps signed in: only their sign-in pages were opened live; their navigation was checked by the build, types and unit tests.
- Safari, Firefox, real devices and screen readers.
- French, Indonesian, Japanese and Chinese on the live site; signed-in storefront journeys; the `tests/e2e` journeys.
- A navigation while offline or across a new release, beyond the unit test of the fallback to the server.
- No pre-release backup was taken, under the standing pause. The last scheduled backup finished at 20:53 UTC on 5 December, of `e1ca8cc1`; its restore is untested. Rollback is unqualified. Never migrate down.
