# LANG249: header language control and language in the storefront path, live (4 December 2026)

## Request

"need to have it at the header, also shouldnt be like playoragames.com/en or playoragames.com/ru or ....", designed through ui-ux-pro-max and design-taste-frontend and reviewed by impeccable and unslop (both PASS in round 3). The owner then replied "Yes, deploy it" to "Deploy 341bed3f to the live site?"; that approval is consumed.

The request was read as asking for path prefixes. If the owner meant no prefixes, revert the URL part only.

## Release

| Item | Value |
|---|---|
| Live commit | `341bed3f3ca88e3b48891c34ca34a7f78eeeecaa`, signed, schema 60 unchanged, no migration |
| Previous | `6ab73b7d` (I18N248), retained |
| CI | `47315408594` passed |
| Image build and scans | `47320632804` passed |
| Steps that passed | Signatures, image pulls, preflight, first-attempt activation, release-state `deployed_verified` |
| Smoke | The shipped-title override from I18N248, with the proxied name pinned to the origin |
| Gateway | Unchanged: the customer host already proxies every path to the storefront |

`d404cfe9` (portal browser test only, not in the images) was pushed after the build was dispatched.

## Live check

- Origin-pinned `/games` is `lang="en"`; `/ru`, `/ar` (`rtl`), `/zh-hans` and `/ja` serve their own `lang`.
- `/games?lang=ar` and `/AR/games` 301 to `/ar/games`; `/ar/` 301s to `/ar`.
- `/en/games` 302s to `/games` with `Set-Cookie: playora_locale=en` (one year, Secure, Lax) and `private, no-store`.
- With a saved Russian cookie, a page request from outside the site (`Sec-Fetch-Site: none`) 302s to `/ru/games`; a same-origin request stays at 200.
- hreflang links list all seven languages plus `x-default`.
- Through Cloudflare: `/ru/games` 200 with a Russian title, `?lang=fr` 301s to `/fr/games`, admin `?lang=ja` serves Japanese, and the admin and pro sign-in pages return 200.
- In the browser, the header globe on `/ru/games` opens the seven-language list with Русский checked.
- The eight application services are healthy.

## Left open

- Native-speaker review of the four new strings in six languages.
- The Arabic native name is drawn in a fallback face on English pages.
- The booster workspace header wraps at 480–599 px (older than this change).

## Not covered

- Safari, real devices and screen readers.
- Signed-in live journeys.
- No pre-release backup was taken, under the standing pause. Rollback is unqualified. Never migrate down.
