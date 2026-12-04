# HOME252/253: the home link after a language change, live (4–5 December 2026)

## Request

"when we are at any page, and change the language, after that if we click at the playora icon to go to home, ar first we got 500, and need a refresh to be ok, please find and fix it and deploy". That deployment authority is consumed.

## Cause

On a language page such as `/ru/games`, the logo (and every other home link) navigates in the browser to `/ru`. React Router then fetches the page's data from `/ru.data`. Two places read the language from the path, and both expected the language to be followed by `/` or nothing:

1. **Server** (`frontend/server.mjs`, `serveCustomer`): `/ru.data` was not recognised as Russian. It went to the English handler, which has no route for it and answered 404. The page showed "Error 500" until a reload.
2. **App** (`frontend/app/i18n/locale.ts`, `pathLocale`): once the request reached the Russian handler, the language was read from the first segment, `ru.data`, and the data came back in English. The page then showed the home page in English at `/ru`.

A full page load of `/ru` was never affected, which is why a refresh fixed it. Links to deeper pages (`/ru/games.data`) were never affected.

## Fix

- `04702478`: a language prefix may also be followed by `.data` (`/en.data` stays unprefixed). Server test: `/ru.data` is 200, and `/RU.data` moves to `/ru.data`.
- `49cfe7d7`: `pathLocale` recognises the same form. Unit test (`/ru.data`, `/zh-hans.data`, `/ru/games.data`) and a server test that `/ru.data` carries `"locale","ru"`.
- Both new checks fail on the old code and pass with the fix.

The first fix was released before the second was found, during the live check of HOME252.

## Releases

| Item | HOME252 | HOME253 |
|---|---|---|
| Commit | `047024784d325918c4db04a120678f242c62d663` | `49cfe7d718e3a28fa9fd958b6e096c00d6266693` |
| Commit hook | Full gate: 3,710 component tests, 26 server tests, backend and deployment checks | Same |
| CI | `47411951489` passed | `47425340826` passed |
| Image build and scans | `47417443636` passed | `47433029570` passed |
| Preflight | Attempt 1 stopped before any change: the 20:30 UTC scheduled backup held its lock past 15 minutes. It was archived in `/srv/playora-qualification/home252/preflight-attempt1/`; the backup succeeded at 20:52 UTC and attempt 2 passed | Passed first time |
| Activation | First attempt, with the dry smoke against live first | Same |

Schema 60 is unchanged and no migration ran. The previous release `fbf62c64` (RANK251) is retained.

## Live check

- `/ru.data`, `/ar.data`, `/fr.data`, `/id.data`, `/ja.data` and `/zh-hans.data` answer 200 in their own language; `/_.data` (English home) answers 200.
- In the browser: on `/games`, the language menu moved to `/id/games`; clicking the logo opened `/id` in Indonesian with no error.
- Eight application services are healthy.

## Not covered

- Safari, real devices and screen readers.
- Signed-in pages were not checked.
- No pre-release backup was taken, under the standing pause. Rollback is unqualified. Never migrate down.
