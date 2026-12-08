# Design assets and sourcing

The atlas reuses five existing PLAYORA assets for private local design review. Copies are local to `design/assets/` so this artifact is independent of the frontend dev server.

| Design asset | Existing source | Role |
| --- | --- | --- |
| `ascension.jpg` | `frontend/public/artwork/ascension-1536.jpg` | Cinematic hero and generic scene placeholder |
| `logo.svg` | `frontend/public/brand/playora-dark.svg` | Existing green-compatible PLAYORA wordmark |
| `miya.jpg` | `frontend/public/scenes/miya.jpg` | MLBB scene/layout reference |
| `illidan.jpg` | `frontend/public/scenes/illidan.jpg` | WoW scene/layout reference |
| `ahri.jpg` | `frontend/public/scenes/ahri.jpg` | League scene/layout reference |

No new bitmap generation or media extraction was necessary to establish this layout direction. Existing asset provenance/publication rights are not newly qualified by copying them into the design artifact. See the existing brand/media records before any public release.

VALORANT, Dota 2 and Wild Rift templates use a generic PLAYORA landscape or type-based card until suitable game-specific art is selected. They do not reuse Miya as a character from another game. Listing gallery areas are deliberately labeled composition placeholders, not evidence for real accounts.

Before implementation: select final per-game scene/background crops, approved rank emblems from the current catalog, sanitized account-listing fixture screenshots, empty-state icons and exact font files/licenses if self-hosting. Preserve readable text zones at desktop and phone crops. Supply alt text only when imagery conveys information; purely decorative atmosphere is silent.

Character movement, cameo animation, voice and punch audio need separate matching assets, provenance and human motion/audio review. Unfinished prior experiments remain paused and are not imported into this atlas. Still scenes here do not claim completed motion delivery.

The raw Stitch exports still reference remote Google-hosted imagery, Google fonts and Tailwind CDN. Preserve them as supplied references. Do not ship that export HTML or its unsupported public copy as application code. The new atlas has a restrictive CSP, no external runtime dependency and no network/API integrations.

## 23 September — game-specific hero/background revision

The earlier “no new generation” note describes the initial atlas only. The new selected assets replace generic game placeholders; each is shared by its game hero, card and backdrop. Original files are retained unchanged under `design/assets/`. CSS controls crop, contrast and motion. The manifest records byte counts, hashes and direct asset URLs.

| File | Identity and source |
| --- | --- |
| [`miya-wallpaper-1920x1080.jpg`](../brand/playora/game-art/mobile-legends/) (game art kit master) | Miya desktop wallpaper, Moonton's official hero Wallpaper gallery (1920 × 1080, sha256 `52ffa419…bc3bb`); [source page](https://www.mobilelegends.com/hero/detail?channelid=3309114&heroid=1). Replaced the generated picture on 8 December 2026 (card #476): cropped to 3:2 at x 300–1920, which also removes the corner logo. The hub banner and the Games-menu thumbnails are cut from the same file ([Asset 3 handover](../brand/playora/redesign-assets-2026-11-15/03-game-thumbnail/HANDOVER.md)) |
| `game-mlbb.png` | Superseded (card #476). Generated Miya / Mobile Legends fan illustration; [prompt record](GAME_ART_PROMPTS.md) |
| `game-wow.jpg` | World of Warcraft publisher homepage masthead, troll/temple scene; [source page](https://worldofwarcraft.blizzard.com/en-us/) |
| `game-lol.jpg` | Ahri splash, Riot Data Dragon; [source page](https://www.leagueoflegends.com/en-us/champions/ahri/) |
| `game-valorant.png` | Jett agent banner; [source page](https://playvalorant.com/en-us/agents/jett/) |
| `game-dota.jpg` | Juggernaut Bladeform Legacy masthead; [source page](https://www.dota2.com/bladeformlegacy) |
| `game-wildrift.jpg` | Jinx base splash served on Wild Rift’s champion page; [source page](https://wildrift.leagueoflegends.com/en-us/champions/jinx/) |

Publisher artwork is used as an attributed local design reference. Public commercial deployment rights have not been qualified by this design task; existing final-launch asset review remains held. No publisher affiliation is implied. MLBB likeness/art direction remains subject to owner visual acceptance. Old scene files are preserved for historical views.
