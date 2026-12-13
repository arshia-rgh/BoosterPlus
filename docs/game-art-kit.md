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
| Portal master | When the homepage picture is not cut from the landscape master: a shape it cannot give (a tall 4:5 or 1:2 picture, a 3:1 band or a 3.5:1 panorama) or its own picture (card #525). Its own file, at least as wide as its larger export at the portal ratio (`portal` in its `game-art-masters.json` entry). |
| Source | Per master. Publisher games: the publisher's press kit page only (Mobile Legends, card #476: Moonton's official hero Wallpaper gallery, which the owner's card named; Moonton publishes no press kit there. Dota 2, card #461: Valve's "bladeform legacy" background on Valve's CDN, which the owner chose; Valve publishes no press kit. League of Legends, card #462: Riot's official Universe champion page for the master and the Riot Developer Portal's ranked-emblems archive for the rank sheet, under the owner's 11 December 2026 words). Generated art is never used for a publisher's game; a generator and job are recorded only for PLAYORA's own art. **Exception (owner, 12 December 2026, card #525: "yes to both, allow the exception and accept the licence"):** the homepage pictures of Dota 2, League of Legends, VALORANT, Wild Rift and World of Warcraft are Krea output (see "Homepage pictures (card #525)" below). The exception covers those five pictures only. |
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
| League of Legends | 16:9, after the hero (O12) | 1920 × 1080 (its 1920 export; card #525) |
| VALORANT | 3:1 band, cropped to 16:9 on a phone by CSS | 1920 × 640; the homepage master is `plaza-krea-6144x2048.png` (card #525). The 5120 × 1772 Jett master is the landscape master (game bar and hub) |
| Wild Rift | 9:16 window, 1:2 picture (card #525) | 960 × 1920 at 1:2, so the camera has room to rise. The 972 × 1728 Jinx upscale (card #464) is superseded and no longer exported |
| World of Warcraft | 21:9 window, 3.5:1 panorama (card #465) | 3150 × 900 |

## Exports

| Export | Files | Ceiling (bytes) |
|---|---|---|
| Thumbnail, 16:9 | `public/artwork/game-thumbs/<name>-thumb-160x90` and `-320x180`, `.avif` and `.webp` | 10,000 and 25,000 |
| Hub banner, 21:9 | `app/catalog/banners/<name>-banner-640`, `-960`, `-1920`, `.avif` and `.webp` | 60,000, 90,000, 180,000 |
| Homepage picture | `public/artwork/portal/<name>-480` and `-960` (width), at the game's own ratio, `.avif` and `.webp` | 90,000 and 180,000 |
| Homepage picture, other widths (card #525) | The record's `portal.widths`: League of Legends and VALORANT 960 and 1920 (16:9 after the hero; the full-width 3:1 band), World of Warcraft 800 and 1600 (its 3.5:1 panorama is 150% of the 21:9 window) | The smaller file 90,000 and the larger 180,000: lol-1920, valorant-1920 and wow-1600 180,000; lol-960, valorant-960 and wow-800 90,000. Approved by the owner on 12 December 2026 ("approve all four, go with your recommendations", card #525 preview, relayed by the coordinating session), as card #462 required |

- The record says which exports exist (`thumbnail`, `banner`, and `portal`
  with its `[width, height]` ratio and, when they are not 480 and 960, its
  two `widths`). Absent exports are simply not shown. A unit test checks that
  each game's aperture asks for exactly its record's files.
- VALORANT's phone view is a 16:9 crop of the band, drawn by CSS from the
  same files (card #525); it has no files of its own.
- **Share card (1200 × 630): none.** The share image is brand-only (#456,
  card 01); no game art goes into it.
- Heights from a ratio may round by one pixel (1920 × 823 halves to 412).
- **Thumbnails.** Every game's thumbnail, Mobile Legends' included since card
  #476, is a plain 16:9 crop of its landscape master around the focal point,
  with no emblem.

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

## Homepage pictures (card #525)

On 11 December 2026 the owner generated two candidates per game with Krea
(model `google/nano-banana-3`, text to image, the owner's paid workspace),
from the prompts the hero cards wrote (#461–#465), and chose: "for valorant
and wild rift go with 2, for other go with 1". Each is the game's `portal`
master. None shows a Riot, Valve or Blizzard character, logo or mark; the
figures in the Dota 2, VALORANT and Wild Rift pictures are original.

| Game | Master | Exports | Known misses the owner saw |
|---|---|---|---|
| Dota 2 | `dota-2/ascent-krea-1816x2270.png` | 480 × 600, 960 × 1200 | none |
| League of Legends | `league-of-legends/ascent-krea-2720x1530.png` | 960 × 540, 1920 × 1080 | the summit sits at about 62% across, 12% down |
| VALORANT | `valorant/plaza-krea-6144x2048.png` | 960 × 320, 1920 × 640 | mid-grey daylight, not dark; the feet reach 93% of the height |
| Wild Rift | `wild-rift/climb-krea-1360x2720.png` (replaces the 9:16 Jinx upscale) | 480 × 960, 960 × 1920 | the figure faces sideways |
| World of Warcraft | `world-of-warcraft/flight-krea-3584x1024.png` | 800 × 229, 1600 × 457 | lighter than asked; the sun is near white before the grade |

Each master's handover (`HANDOVER.md` beside it) records the Krea job, the
crop, its sha256 and the export settings. Grade O7 with the codec knee
(below); AVIF libavif 1.4.2 `-q 70 -s 2 -y 444 -d 8`, WebP Chromium 0.86.
World of Warcraft's picture alone is mirrored in Arabic (its tool's CSS,
card #465), because its prompt was written for it.

The owner approved the preview on 12 December 2026: "approve all four, go with your recommendations" (relayed by the coordinating session; it covers the preview and the byte ceilings above).

**Owner decisions (12 December 2026, card #525):** "yes to both, allow the exception and accept the licence", typed in the
coordinating Claude session and relayed verbatim. They answer two questions:

1. **The exception.** These five pictures may be used, although "Generated art is
   never used for a publisher's game". It covers these five pictures only.
2. **The licence.** Krea's Terms of Use (krea.ai/terms, read 11 December 2026,
   no date shown) give the user a non-exclusive licence to generated content.
   They let Krea allow commercial use "dependent on" the plan, and they put
   the infringement risk on the user. Google's Gemini API Additional Terms
   (effective 23 March 2026) say Google claims no ownership of generated
   content and may generate similar content for others. Google's Prohibited
   Use Policy forbids passing generated content off as solely human-made. The
   owner accepts these terms for using the five pictures on playoragames.com.

The licence lets PLAYORA use the art; it does not approve a file. Each game
stays at `art_approved = false` until its master is supplied, its files pass
the acceptance test, and its picture is approved.

## Canvas pictures (card #556)

On 13 December 2026 the owner made the Claude Design canvas the source of
truth for the product and asked that the images match it exactly. Besides the
kit exports above (banners, thumbnails, rank sheets), which the canvas already
uses byte for byte, the canvas shows 22 publisher pictures. They ship as
exports, not as kit records, so they are outside the two gates above until an
area card places them.

- **Files.** `frontend/app/catalog/pictures/<picture>-<width>.avif` and
  `.webp`. Nothing imports them yet; the area card that places a picture
  imports it, so the build hashes it. `game-pictures.json` is the
  app's record: the game, the frame's ratio, the widths and the canvas
  `object-position` (the framing every board uses with `object-fit: cover`).
  Each picture's master, source, sha256, licence and crop are in its game's
  `pictures` entry in `game-art-masters.json`; the masters are committed
  unchanged under `docs/brand/playora/game-art/<game>/pictures/`.
- **Sizes attribute.** With `object-fit: cover` a picture is drawn at
  `max(box width, box height × ratio[0] / ratio[1])`, not at the box width.
  The page's `sizes` must give that drawn width, or a tall box gets a file
  that is too small (card #556 review).
- **Frames.** Each export is the whole master, or for the Mobile Legends
  wallpapers the band y 118–1078, below the MOBILE LEGENDS corner logo, as the
  canvas crops them. The page frames it with the recorded position, so the
  same file fits every board at 1440, 768 and 390.
- **Widths.** 480, 960, 1440 and 1920, never above the frame (the Yasuo
  splash is 1215 wide, so its largest export is 1215; the canvas showed it
  upscaled to 1920). Ceilings: 40,000 bytes at 480, 90,000 at 960, 140,000 at
  1440 (and 1215) and 180,000 at 1920, checked by `check-home-budget.mjs`.
- **Phone bands (owner, 13 December 2026: "approve 556, go with all
  recommendations").** The sign-in and 404 backgrounds also ship a 2:3 band,
  `<picture>-portrait-<width>.avif` and `.webp`, recorded as `portrait` in
  `game-pictures.json` and, in master pixels, in the picture's masters
  entry. The band is the frame's full height, cut at the canvas's own x
  position (left = frame left + position x × (frame width − band width)),
  so with the same `object-position` it shows exactly the canvas framing
  in any box no wider than 2:3: the phone sign-in (about 390 × 900) and
  the phone 404 (about 390 × 640). Wider boxes, a portrait tablet
  included, use the landscape files: for these full-screen backgrounds,
  switch with `<source media="(max-aspect-ratio: 2/3)">`. `sizes` is the
  drawn width, `max(box width, box height × 2 / 3)`. Widths 480, 960 and
  1440, never above the band; same ceilings by width; same encoding and
  step-down rules (the Wild Rift 480 WebP needed 0.70). Bands:
  `mlbb-gusion-night-owl`: x 883–1523, y 118–1078 (640 × 960); 480 AVIF q 58
  / WebP 0.74; 640 AVIF q 68 / WebP 0.84; `dota-moonlit-dolmen-landscape`: x
  1080–2520, y 0–2160 (1440 × 2160); 480 AVIF q 70 / WebP 0.86; 960 AVIF q
  70 / WebP 0.86; 1440 AVIF q 70 / WebP 0.86;
  `lol-summoners-rift-infernal-drake-pit`: x 1139–3238, y 0–3149 (2099 ×
  3149); 480 AVIF q 68 / WebP 0.86; 960 AVIF q 70 / WebP 0.86; 1440 AVIF q
  66 / WebP 0.84; `valorant-icebox`: x 793–1515, y 0–1083 (722 × 1083); 480
  AVIF q 70 / WebP 0.86; 722 AVIF q 70 / WebP 0.86;
  `wildrift-elemental-dragons-river`: x 540–1260, y 0–1080 (720 × 1080); 480
  AVIF q 56 / WebP 0.70; 720 AVIF q 56 / WebP 0.76;
  `wow-midnight-eclipse-city`: x 555–1455, y 0–1350 (900 × 1350); 480 AVIF q
  66 / WebP 0.84; 900 AVIF q 62 / WebP 0.82.
- **Grade.** None: the canvas shows these pictures in their own colours, so
  they are not O7-graded (owner, 13 December 2026: "approve 556, go with all
  recommendations").
- **Encoding.** ffmpeg `format=rgb24`, an exact `crop`, then `scale` with
  `lanczos+accurate_rnd+full_chroma_int`; AVIF libavif 1.4.2
  `-q 70 -s 2 -y 444 -d 8`; WebP Chromium 0.86. A file over its ceiling is
  encoded again at the highest quality that fits (WebP in steps of 0.02,
  AVIF in steps of 2), and an AVIF that is not at least 5% smaller than its
  WebP is stepped down the same way, since browsers pick AVIF first. These
  files were stepped down: dota-moonlit-dolmen-landscape 960 AVIF q 68;
  lol-classic-champions-key-art 960 AVIF q 66 and WebP 0.82, 1440 AVIF q 64
  and WebP 0.80, 1920 AVIF q 58 and WebP 0.76;
  lol-summoners-rift-infernal-drake-pit 480 AVIF q 66, 960 AVIF q 68, 1440
  AVIF q 66; mlbb-gusion-night-owl 1920 AVIF q 66 and WebP 0.84;
  mlbb-ling-serene-plume 1920 AVIF q 66 and WebP 0.84;
  mlbb-lunox-divine-goddess 1920 AVIF q 64 and WebP 0.82;
  wildrift-elemental-dragons-river 960 AVIF q 66 and WebP 0.84, 1440 AVIF q
  62 and WebP 0.80, 1920 AVIF q 54 and WebP 0.74; wildrift-kayn-skin 1920
  AVIF q 66 and WebP 0.82; wow-echoes-of-the-worldcore-key-art 1440 AVIF q
  66 and WebP 0.84, 1920 AVIF q 64 and WebP 0.82;
  wow-kaelthas-kiljaeden-sunwell 1440 AVIF q 68, 1920 AVIF q 66;
  wow-midnight-eclipse-city 480 AVIF q 68. Every other file uses the
  settings above.
- **Content.** No PLAYORA export adds words. In-world details stay as the
  publisher painted them: VALORANT Icebox's container signage, Hush's HUD
  lines and Veto's large "X" are part of the art.
- **Licence.** The owner, in the coordinator session's chat, during the
  canvas work (date not confirmed): "find original
  images of those games from internet and it is ok to use i approve". Each
  file comes from the publisher's own site or CDN; no affiliation is implied.

| Picture | Master | Crop | Position | Widths | Boards |
|---|---|---|---|---|---|
| `dota-muerta` | 3840 × 2160 | whole | 52% 27% | 480, 960, 1440, 1920 | Configurator, Games, Main |
| `dota-kez` | 3840 × 2160 | whole | 50% 18% | 480, 960, 1440, 1920 | Main |
| `dota-moonlit-dolmen-landscape` | 3840 × 2160 | whole | 45% 60% | 480, 960, 1440, 1920 | SignIn |
| `lol-classic-champions-key-art` | 7000 × 4124 | whole | 50% 45% | 480, 960, 1440, 1920 | Configurator, Games, Main |
| `lol-genesis-nightbringer-yasuo` | 1215 × 717 | whole | 47% 12% | 480, 960, 1215 | Main |
| `lol-summoners-rift-infernal-drake-pit` | 4946 × 3149 | whole | 40% 48% | 480, 960, 1440, 1920 | SignIn |
| `mlbb-granger-legend` | 1920 × 1080 | y 118–1078 | 70% 10% | 480, 960, 1440, 1920 | GameAccounts, GameBoosting, GameHub, GameReviews, News, Shop |
| `mlbb-kagura-official-wallpaper` | 1920 × 1080 | y 118–1078 | 40% 28% | 480, 960, 1440, 1920 | AccountDetail, GameAccounts, Main, News |
| `mlbb-gusion-night-owl` | 1920 × 1080 | y 118–1078 | 69% 6% | 480, 960, 1440, 1920 | AccountDetail, GameAccounts, GameHub, Main, News, SignIn |
| `mlbb-lunox-divine-goddess` | 1920 × 1080 | y 118–1078 | 46% 12% | 480, 960, 1440, 1920 | GameBoosting, GameHub, Games, Main, News |
| `mlbb-pharsa-empress-phoenix` | 1920 × 1080 | y 118–1078 | 53% 7% | 480, 960, 1440, 1920 | GameHub, Main, News |
| `mlbb-ling-serene-plume` | 1920 × 1080 | y 118–1078 | 53% 9% | 480, 960, 1440, 1920 | Article, GameAccounts, GameHub, Main, News |
| `mlbb-alucard-dark-armour` | 1920 × 1080 | y 118–1078 | 50% 17% | 480, 960, 1440, 1920 | AccountDetail, Configurator, GameAccounts, Main, Selling |
| `valorant-hush` | 1920 × 1080 | whole | 47% 27% | 480, 960, 1440, 1920 | Configurator, Games, Main |
| `valorant-veto` | 1920 × 1080 | whole | 56% 20% | 480, 960, 1440, 1920 | Main |
| `valorant-icebox` | 1980 × 1083 | whole | 63% 55% | 480, 960, 1440, 1920 | SignIn |
| `wildrift-kayn-skin` | 3000 × 1386 | whole | 55% 22% | 480, 960, 1440, 1920 | Configurator, Games, Main |
| `wildrift-syndra-skin` | 8000 × 3600 | whole | 47% 22% | 480, 960, 1440, 1920 | Main |
| `wildrift-elemental-dragons-river` | 1920 × 1080 | whole | 45% 60% | 480, 960, 1440, 1920 | SignIn |
| `wow-kaelthas-kiljaeden-sunwell` | 2400 × 1350 | whole | 27% 45% | 480, 960, 1440, 1920 | Configurator, Games, Main |
| `wow-echoes-of-the-worldcore-key-art` | 1920 × 1080 | whole | 45% 27% | 480, 960, 1440, 1920 | Main |
| `wow-midnight-eclipse-city` | 2400 × 1350 | whole | 37% 45% | 480, 960, 1440, 1920 | NotFound, SignIn |
