# Asset 3, game thumbnail (Mobile Legends: Bang Bang): handover

Produced 19 November 2026 by a Claude Code side session using the owner's Krea account (Individual Pro plan, OAuth MCP connection). Spec: `docs/redesign/review-2026-11-15/asset-prompts.md` §3 for the outputs, self-check and handover. The input and rules follow the owner's later decisions, recorded at the end of `owner-answers.md`.

## Owner decisions

- **Producer change:** "Let krea session generate those that i told you i will supply it ... the krea is responsible of those too". The thumbnail is generated, not cropped from supplied key art. `game-mlbb-1536.jpg` is not used.
- **MLBB recognition:** "It should be obvious that it is for mlbb." The picture says MLBB through the owner's **licensed rank emblem** (asset 1), composited unchanged, over an **original** generated battleground: three lanes, a blue base facing a red base, MLBB's team colours. There are no Moonton heroes, logo, wordmark, UI or map art. The owner was not asked about using heroes or the logo, and the picture uses neither.
- **Draft chosen:** "Draft 2, towers (Recommended)", from `tests/draft-round-sheet.png`.
- **Final approval: given.** On 19 November 2026 the owner was shown `checks/thumb-preview.png` and asked "Do you approve the final game thumbnail?". They replied: "Approve it". The picture may now be used.

## How it was made

1. **Background (generated): Krea → Google Nano Banana Pro** (`google/nano-banana-pro`), `aspect_ratio: "16:9"`, `resolution: "4K"`. It returned a 5504 × 3072 JPEG, job `b7cd39c3-a506-46d9-bd3c-edfc87e77b59`. No seed is exposed. The negative terms were appended to the prompt as "Strictly avoid: …". The prompt:

   > Cinematic low three-quarter view across an original fantasy battleground at dusk, seen from just above the middle lane: far on the left, a blue team base with a tall glowing blue crystal tower; far on the right, a red team base with a tall glowing red crystal tower, the two towers facing each other across the field; three stone lanes lead between them through dark jungle, and a river glowing jade-green runs across the middle ground. The centre of the frame, between the two towers, is calm open dusk sky and soft dark space with nothing in it, reserved for an emblem that will be added later. Lighting: deep green-black shadows (#06110D), jade-green (#5BE3A0) glow on the river and runes, warm gold sunset light on the stone and tower edges. Rich, painterly, very high detail, premium game key-art quality, 16:9. Strictly avoid: characters, heroes, creatures, people, text, letters, numbers, logos, wordmarks, user interface, health bars, minimap, icons, emblems, badges, violet, purple, magenta, pink; do not copy the Mobile Legends Land of Dawn map or any real game's map or art.

2. **Rune removal (edit): Krea → Ideogram 4.5 Precise** (`ideogram/ideogram-4.5-precise`), `quality: "high"`, with a mask.
   - **Why:** at 200%, the glowing runes carved at the base of the blue tower read like letters ("K", "R").
   - **Input:** the background scaled with Lanczos3 to 2752 × 1536 (q 0.95 JPEG), plus a rectangular mask over the rune band only (x 0–640, y 510–700 at that size).
   - **Prompt:** "In the masked area only, remove every glowing rune symbol and glyph carved into the stones and the ground at the base of the blue crystal tower. Replace them with plain weathered grey stone lit by the same soft blue glow, no symbols, no letters, no markings of any kind. Keep the stones' shapes, lighting, colours and painterly style exactly as they are."
   - **Jobs:** `4a4b3695-d24a-4fac-9b1c-e3cf75e69662` succeeded. The first attempt at full 5504 px resolution, `77ebb219-e4a2-4d26-be1c-7b49fe5d7e95`, failed with a provider timeout; Krea does not charge failed jobs.
   - **Result:** the stones keep their shape and light, with no glyphs.

3. **Emblem (licensed, composited, not generated or redrawn).** The asset-1 master `01-rank-emblems/masters/rank-09-mythical-glory-1024.png` (SHA-256 `8a660dceb31b09a36dca2f51cfb38ae4b7da406a3dfcd8b77119be89b42a026c`) was scaled as a whole with Lanczos3 in linear light, to 906 px (×0.885).
   - It is centred at (960, 540) on the 1920 × 1080 frame, and the emblem is 619 × 713 px (66% of the frame height).
   - Mythical Glory was chosen over Mythic because it has no violet gems and matches the warm-gold light.

4. **Local compositing** in headless Chromium, through Playwright from the repo's `frontend/node_modules`. Nothing was downloaded.
   - **Crop:** the edited background was cropped to exactly 16:9, rectangle (10, 0, 2731, 1536) at 2752 × 1536. That equals (20, 0, 5462, 3072) on the original 5504 × 3072 generation. It was then scaled with Lanczos3 (linear light) to 1920 × 1080.
   - **Behind the emblem:**
     - a soft `#06110D` radial darkening (radius 600 px, 75% at the centre), so the emblem stays readable at 64 px;
     - a faint warm-gold radial screen glow (radius 430 px, 32%), so it sits in the scene.
   - **Emblem:** drawn 1:1 on top.

5. **Master.** `masters/mlbb-thumb-master.png`: 1920 × 1080, RGB 8-bit, no alpha, `sRGB` chunk.

6. **Web files.** All from the master, scaled with Lanczos3 (linear light) to 320 × 180 and 160 × 90, with no sharpening.
   - **AVIF:** libavif 1.4.2 (aom), `-y 444 -d 8 -s 1`. The 320 file uses `-q 85`; the 160 file uses `-q 90`.
   - **WebP:** Chromium's encoder, lossy. The 320 file uses quality 0.90; the 160 file uses 0.95.

**Other drafts and backgrounds.** Draft 1 and Draft 3 (aerial three-lane map, on GPT Image 2.6 Flare, job `518b2c36-5e81-4a94-a782-14d9edf87ac6`) are kept in `tests/`. A Nano Banana Pro aerial background (`640b00a4-3ac4-406b-b20a-b7b76aa94cdd`) arrived after the draft round and was not used.

**Commercial use.** The Krea Terms of Use (krea.ai/terms-of-use, read 19 November 2026) allow commercialising generated content "subject to … your specific subscription tier". **The owner still has to confirm on krea.ai/pricing that the Individual Pro plan covers it**, as for assets 2, 7 and 8.

**Inputs.** No game art, screenshots or third-party images went to the generator: the battleground is text-to-image. The only non-generated content is the owner-licensed emblem, composited locally.

## Files

- `masters/mlbb-thumb-master.png`
- `web/mlbb-thumb-160x90.avif`, `web/mlbb-thumb-160x90.webp`, `web/mlbb-thumb-320x180.avif`, `web/mlbb-thumb-320x180.webp`
- `checks/thumb-preview.png`:
  - the 320 file at 160 × 90, 114 × 64 and 80 × 45 beside "Mobile Legends: Bang Bang" in white on `#06110D`;
  - the centre-square crop at 64 × 64 for the header Games menu.
- `tests/`: three drafts at 320 × 180 and `draft-round-sheet.png`

## Self-check results

1. **Names and sizes: PASS.** All five files have the exact names. The web files are exactly 160 × 90 and 320 × 180. The master is 1920 × 1080, exactly 16:9, which meets "at least 1920 × 1080".
2. **No alpha: PASS.**
   - The master PNG is colour type 2, and `sips` reports `hasAlpha: no`.
   - The AVIF files report "Alpha: Absent".
   - The WebP files are VP8X with only the ICC flag (`0x20`).
3. **sRGB: PASS.** The master is tagged sRGB IEC61966-2.1, the AVIF files are CICP 1/13/6, and the WebP files carry an sRGB ICC profile.
4. **File sizes: PASS.**

   | File | Bytes | Target |
   |---|---|---|
   | `mlbb-thumb-160x90.avif` | 8,227 | ≤ ~10 KB |
   | `mlbb-thumb-160x90.webp` | 8,304 | ≤ ~10 KB |
   | `mlbb-thumb-320x180.avif` | 19,625 | ≤ ~20 KB |
   | `mlbb-thumb-320x180.webp` | 19,516 | ≤ ~20 KB |

5. **Same crop: PASS.** All four web files are whole-frame downscales of the master.
6. **No wordmark, logo, badge, caption or lettering: PASS.** Checked at 200%. The rune glyphs that looked like letters were removed (step 2). The red base carries only plain diamond shapes. The emblem is Moonton's licensed rank art, which the owner cleared, and has no lettering.
7. **Legibility: PASS.** On `thumb-preview.png`:
   - the emblem with the blue tower on the left and the red tower on the right reads at 160 × 90 and 114 × 64;
   - the emblem is still clear at 80 × 45;
   - in the 64 × 64 Games-menu centre crop, the Mythical Glory emblem fills about two-thirds of the height and is clearly readable.
8. **Colour and content: PASS, adapted.** The spec's "nothing altered apart from cropping" was written for supplied key art; this picture is generated, so the edits are recorded above instead.
   - The hue check on the master found 0% violet or magenta.
   - Red appears only as the red team's base, which the owner direction asked for.
   - There are no characters, faces, hands, creatures, UI, minimap or logo.

## Superseded, 8 December 2026 (card #476)

The owner replaced this picture: "i want replaced both" (8 December 2026, relayed by the coordinator session; it supersedes the 19 November approval above). The shipped thumbnails (`frontend/public/artwork/game-thumbs/mlbb-thumb-*`) and hub banners (`frontend/app/catalog/banners/mlbb-banner-*`) are now cut from the official Moonton Miya wallpaper `docs/brand/playora/game-art/mobile-legends/miya-wallpaper-1920x1080.jpg`, recorded in `docs/redesign/ASSETS.md` and `docs/redesign/design/assets/game-art-manifest.json`.

The crops, grade (O7) and encoder settings are in `docs/brand/playora/game-art/mobile-legends/HANDOVER.md`.

The generated master and drafts in this folder stay unchanged as history and are no longer shipped.
