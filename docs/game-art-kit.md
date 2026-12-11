# Game art kit (card #374)

What each game must supply before its art can appear anywhere on the
storefront, how the art is approved, and the test it must pass. The homepage
per-game heroes (#461–#465) and the switcher (#456) consume this kit.

## Two gates

A game shows art only when both hold:

1. **The files ship.** The game has a record in
   `frontend/app/catalog/game-art.json` and every export it names is in the
   build. Its masters (file, size, source, licence, focal point) are recorded
   beside it in `game-art-masters.json`, which the app never imports, so no
   visitor downloads them (card #460: the order page's first-load budget). Files arrive through a reviewed card, like any code.
2. **Staff approved it.** `games.art_approved` (migration 62) is on. Staff
   set it in the catalog editor, under **Game art**, beside the homepage
   position. It applies at once, without a publish, and every change is in
   the staff audit (`catalog.art`, old and new value).

Mobile Legends starts approved (owner, 19 November 2026; its art is the official
Miya wallpaper since card #476, 8 December 2026). Every other
game starts with the flag off, so it shows no picture anywhere: no thumbnail
on `/games` or in the Games menu, no hub banner, no homepage picture. The
catalog's own `asset` (`/catalog-assets/game-*-1536.*`) is not kit art and is
not shown on these surfaces.

## What a game supplies

| Item | Rule |
|---|---|
| Landscape master | Committed under `docs/brand/playora/game-art/<slug>/`. The thumbnail and the hub banner are cut from it, so it is at least 1920 × 823 with a banner, or 320 × 180 with a thumbnail only. No export is ever upscaled. Two exceptions, each covering that image only: Dota 2's master, upscaled once with Krea from Valve's 1600 × 947 original (owner, 11 December 2026: "Approve all three as recommended", card #461); and Wild Rift's banner, which has its own master (`banner` in its masters entry), Riot's 1280 × 720 image upscaled with Krea (owner, 11 December 2026: "(a) Upscale it", card #464). |
| Portal master | Only when the homepage picture's shape cannot be cut from the landscape master (a tall 4:5 or 9:16 picture). Its own file, at least 960 wide at the portal ratio (`portal` in its `game-art-masters.json` entry). |
| Source | Per master. Publisher games: the publisher's press kit page only (Mobile Legends, card #476: Moonton's official hero Wallpaper gallery, which the owner's card named; Moonton publishes no press kit there. Dota 2, card #461: Valve's "bladeform legacy" background on Valve's CDN, which the owner chose; Valve publishes no press kit. League of Legends, card #462: Riot's official Universe champion page for the master and the Riot Developer Portal's ranked-emblems archive for the rank sheet, under the owner's 11 December 2026 words). Generated art is never used for a publisher's game; a generator and job are recorded only for PLAYORA's own art. |
| Licence | Per master: the owner's recorded decision for this use, with its date and words. |
| Focal point | Per master: `x`, `y` in percent, the subject's centre, kept inside every crop cut from it. |
| Grade | `o7` for publisher art (below). `asset-3` was Mobile Legends' generated picture until card #476; no record uses it now. |
| Exports | The ones the game uses, from the list below. |

**Content rule.** No export may carry words, logos, wordmarks, age ratings,
game UI, watermarks or press-kit credits. The page sets the game's name in
type beside the picture. A person looks at every export at full size before
the card's review; the acceptance test cannot see content.

Masters per aperture (owner decision O8, 8 December 2026):

| Game | Homepage picture (portal) | Minimum master |
|---|---|---|
| Dota 2 | 4:5 | 960 × 1200 (the figure may face away in Arabic, accepted for v1) |
| League of Legends | 16:9, after the hero (O12) | 1280 × 720 |
| VALORANT | 3:1, plus a 16:9 phone crop | the recorded 5120 × 1772 master |
| Wild Rift | 9:16 | 960 × 1707, distinct from LoL's splash style. O8 named 608 × 1080, which is too small for the 960 export, so the kit keeps both exports. The 972 × 1728 portal master (card #464) is Riot's Jinx art, its 9:16 crop upscaled with Krea under the owner's 8 December delegation (#374 preview approval) |
| World of Warcraft | 21:9 | 1500 × 643 |

## Exports

| Export | Files | Ceiling (bytes) |
|---|---|---|
| Thumbnail, 16:9 | `public/artwork/game-thumbs/<name>-thumb-160x90` and `-320x180`, `.avif` and `.webp` | 10,000 and 25,000 |
| Hub banner, 21:9 | `app/catalog/banners/<name>-banner-640`, `-960`, `-1920`, `.avif` and `.webp` | 60,000, 90,000, 180,000 |
| Homepage picture | `public/artwork/portal/<name>-480` and `-960` (width), at the game's own ratio, `.avif` and `.webp` | 90,000 and 180,000 |
| Homepage picture, League of Legends 16:9 (card #462) | `public/artwork/portal/<name>-960` and `-1920` (it spans grid columns 1–8, up to 867 px) | 180,000 for 960; the 1920 ceiling is set, with the owner's approval, when the picture arrives |

- The record says which exports exist (`thumbnail`, `banner`, and `portal`
  with its `[width, height]` ratio). Absent exports are simply not shown.
- VALORANT's 16:9 phone crop is added by its own card (#463) when its master
  arrives, with its own file names and a ceiling line.
- **Share card (1200 × 630): none.** The share image is brand-only (#456,
  card 01); no game art goes into it.
- Heights from a ratio may round by one pixel (1920 × 823 halves to 412).
- **Thumbnails.** Every game's thumbnail, Mobile Legends' included since card
  #476, is a plain 16:9 crop of its landscape master around the focal point,
  with no emblem.
- No page draws a kit portal yet. The card that adds the first `portal`
  record also wires the homepage to it, so the editor never lists a picture
  visitors cannot see.
- `DESIGN.md` §5.5 still draws the portal as a square. The per-game ratios
  above (O8) need that section amended by the switcher card (#456) before any
  portal export ships.

## Exception: World of Warcraft's rank icons (card #465)

On 11 December 2026 the owner approved upscaling seven Blizzard icons with Krea, in the words "Approve all three as recommended". The icons are the six rated PvP tier badges and the Mythic+ keystone. Blizzard publishes them only at 56 px, and they were upscaled to 256 px. This is a one-time exception to "No export is ever upscaled". It covers these seven files only, which are rank-sheet art, not kit exports. Every other export still fits inside its master. The originals, the upscales, the model and settings, the job ids and a side-by-side comparison are in `docs/brand/playora/game-art/world-of-warcraft/ranks/`.

## The grade (O7)

Publisher art keeps its own colours and is never hue-rotated. On export, halve
each channel's excess above 72: `v' = v ≤ 72 ? v : 72 + (v − 72) / 2`. Every
channel then ends at or below 163.5. The −35° hue turn of `DESIGN.md` §15.10
is for the Mobile Legends climb picture only. If a press kit forbids any
change, the game shows the typographic face instead of art.

## Never mirrored

In right-to-left pages only the homepage climb picture (PLAYORA's own, marked
`data-climb` in `frontend/app/home/portal.tsx`) and its rim gap flip
(`frontend/app/i18n/locale-scripts.css`). Publisher art, thumbnails, banners,
emblems and coins never do.

## Acceptance test

`frontend/tests/e2e/game-art-kit.spec.ts` decodes every file in Chromium, so
it needs no image library:

1. Every record has a source, a licence, a focal point inside 0–100 and a
   known grade; its master is in the repository at the recorded size.
2. Every named export exists at its exact size (±1 px on ratio heights) and
   fits inside the master.
3. Every `o7` export has no channel above 168 (163.5 plus codec headroom).
4. The homepage climb keeps the jade Goal ring at 3:1 or more against the
   95th-percentile luminance of the picture around it (§15.10). It is the
   only picture the pair stands on; publisher apertures carry only the jade
   rim, which has its own dark band (`--rim-aperture`). If a later card puts
   the pair on publisher art, it extends this check to that picture.
5. In an Arabic page, the climb picture and its rim gap are mirrored and the
   banner, thumbnails and any other portal are not.

`frontend/scripts/check-home-budget.mjs` (`make -C frontend budget-home`)
checks every kit file against its ceiling, approved or not, after a build.

## Adding a game's art

1. The owner records the licence decision (card comment, with the owner's
   words). Without it, nothing below starts.
2. Commit the master under `docs/brand/playora/game-art/<slug>/` with a short
   handover: source, licence, crops, grade, encoder settings.
3. Export the files, add the game's record to `game-art.json` and its
   masters to `game-art-masters.json`, and run the acceptance test and the
   budget check.
4. Look at every export at full size against the content rule.
5. After the release with the files, staff turn on **Approve art** for the
   game in the catalog editor. The button stays shut until the build has the
   game's files, and it asks for a recent verification factor, like publish.

Not checked by the test: mean brightness across games. O7 caps the
highlights; if two games still look unequal side by side, the reviewer says
so and the card adjusts the export.

## Licence decisions recorded

| Game | Rank images | Hero master art |
|---|---|---|
| Mobile Legends | O6 | Official Moonton Miya wallpaper (owner, 8 December 2026, card #476: "i want replaced both"); replaced asset 3, approved 19 November 2026 |
| Dota 2 | O6. Valve's medals from the Dota 2 wiki on Fandom, a third-party host of Valve's art (owner, 11 December 2026, card #461) | Valve's Juggernaut "bladeform legacy" background, upscaled once (owner, 11 December 2026: "Approve all three as recommended", card #461); rights per decision 2 on #375 |
| League of Legends | O6; Riot's official ranked emblems since card #462 (11 December 2026) | Riot's official Ahri base splash, 1920 × 1080 from the Universe page (card #462, owner 11 December 2026: "for each we have one image that should be main image of that game in header and hub both"), under decision 2 on #375 |
| VALORANT | O6; Riot's rank chart on Riot Support, one badge per tier (owner, 11 December 2026, card #463: "Approve all three as recommended") | The official Jett master, chosen as the main image for the header and the hub (same decision; licence: Decision 2 on #375) |
| Wild Rift | O6. Riot's official tier emblems from its Wild Rift ranked-overview page (card #464; sources and hashes in game-art-manifest.json) | Riot's Jinx game art (card #464), decision 2 on #375 (owner, 8 December 2026, comment 7495588796); its banner master is a Krea upscale (owner, 11 December 2026: "(a) Upscale it") |
| WoW | O6 (owner, 8 December 2026: "you can use the each game rank image and use it it is ok, exactly like we did for mlbb"; #456 decisions comment) | Decision 2 on #375 (owner, 8 December 2026, comment 7495588796): the owner holds rights or press-kit permission for these games' art, and each picture is still approved through this kit. The masters are still to be supplied (O8). |

The licence lets PLAYORA use the art; it does not approve a file. Each game
stays at `art_approved = false` until its master is supplied, its files pass
the acceptance test, and its picture is approved.
